-- Create allowed_emails table for admin-controlled registration
CREATE TABLE public.allowed_emails (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role app_role NOT NULL,
  allowed_by UUID REFERENCES auth.users(id),
  linked_student_id UUID REFERENCES auth.users(id), -- For parents, links to their child
  is_used BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;

-- Only admins and teachers can view allowed emails
CREATE POLICY "Admins can manage allowed emails"
ON public.allowed_emails
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can view and add parent emails"
ON public.allowed_emails
FOR ALL
USING (has_role(auth.uid(), 'teacher'::app_role) AND role = 'parent'::app_role);

-- Create teacher_classes junction table to connect teachers to classes
CREATE TABLE public.teacher_classes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(teacher_id, class_id, subject_id)
);

ALTER TABLE public.teacher_classes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage teacher classes"
ON public.teacher_classes
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can view their classes"
ON public.teacher_classes
FOR SELECT
USING (teacher_id = auth.uid());

CREATE POLICY "Everyone can view teacher class assignments"
ON public.teacher_classes
FOR SELECT
USING (true);

-- Add student_id column to profiles to store unique student identifier for parent linking
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS student_code TEXT UNIQUE;

-- Create function to generate unique student code
CREATE OR REPLACE FUNCTION public.generate_student_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    new_code := 'STU' || LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
    SELECT EXISTS(SELECT 1 FROM profiles WHERE student_code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$;

-- Update handle_new_user to check allowed_emails and generate student code
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  allowed_record RECORD;
  new_student_code TEXT;
  parent_student_id UUID;
BEGIN
  -- Check if email is in allowed_emails
  SELECT * INTO allowed_record FROM public.allowed_emails 
  WHERE email = NEW.email AND is_used = false;
  
  -- If not an allowed email and not the first user (admin setup), reject
  IF allowed_record IS NULL THEN
    -- Check if this is the first user (allow first admin)
    IF EXISTS(SELECT 1 FROM auth.users WHERE id != NEW.id) THEN
      RAISE EXCEPTION 'Email not authorized for registration';
    END IF;
  END IF;
  
  -- Generate student code for students
  IF COALESCE((NEW.raw_user_meta_data->>'role')::app_role, allowed_record.role, 'student') = 'student' THEN
    new_student_code := public.generate_student_code();
  END IF;
  
  -- Get parent_of from metadata if parent is linking via student code
  IF (NEW.raw_user_meta_data->>'role')::app_role = 'parent' THEN
    SELECT id INTO parent_student_id FROM public.profiles 
    WHERE student_code = NEW.raw_user_meta_data->>'student_code';
  END IF;
  
  INSERT INTO public.profiles (id, email, full_name, avatar_url, student_code, parent_of)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url',
    new_student_code,
    parent_student_id
  );
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (
    NEW.id,
    COALESCE((NEW.raw_user_meta_data->>'role')::app_role, allowed_record.role, 'student')
  );
  
  -- Mark email as used
  IF allowed_record IS NOT NULL THEN
    UPDATE public.allowed_emails SET is_used = true, updated_at = now() WHERE id = allowed_record.id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Update timestamp trigger for allowed_emails
CREATE TRIGGER update_allowed_emails_updated_at
BEFORE UPDATE ON public.allowed_emails
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Update assignments to filter by class instead of globally visible
DROP POLICY IF EXISTS "Everyone can view assignments" ON public.assignments;

CREATE POLICY "Students can view assignments for their class"
ON public.assignments
FOR SELECT
USING (
  has_role(auth.uid(), 'student'::app_role) AND 
  subject_id IN (
    SELECT tc.subject_id FROM teacher_classes tc
    INNER JOIN student_classes sc ON sc.class_id = tc.class_id
    WHERE sc.student_id = auth.uid()
  )
);

CREATE POLICY "Parents can view child assignments"
ON public.assignments
FOR SELECT
USING (
  has_role(auth.uid(), 'parent'::app_role) AND 
  subject_id IN (
    SELECT tc.subject_id FROM teacher_classes tc
    INNER JOIN student_classes sc ON sc.class_id = tc.class_id
    INNER JOIN profiles p ON p.parent_of = sc.student_id
    WHERE p.id = auth.uid()
  )
);

CREATE POLICY "Teachers can view their assignments"
ON public.assignments
FOR SELECT
USING (
  has_role(auth.uid(), 'teacher'::app_role) AND created_by = auth.uid()
);

-- Update grades policies similarly
DROP POLICY IF EXISTS "Students can view own grades" ON public.grades;
DROP POLICY IF EXISTS "Parents can view child grades" ON public.grades;

CREATE POLICY "Students can view own grades"
ON public.grades
FOR SELECT
USING (student_id = auth.uid());

CREATE POLICY "Parents can view child grades"
ON public.grades
FOR SELECT
USING (
  has_role(auth.uid(), 'parent'::app_role) AND 
  student_id IN (SELECT parent_of FROM profiles WHERE id = auth.uid())
);