import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { Plus, Upload, Trash2, UserPlus, Users, Mail, CheckCircle, Clock } from 'lucide-react';
import { getTable, postTable, putTable, deleteTable, registerUser } from '@/lib/api';
import { getISTDateString } from '@/lib/utils';

type UserRole = 'student' | 'teacher' | 'admin' | 'parent';

interface ClassItem {
  id: string;
  name: string;
  department: string;
  year: string;
  section: string | null;
}

interface AllowedEmail {
  id: string;
  email: string;
  role: UserRole;
  is_used: boolean;
  created_at: string;
  allowed_by: string | null;
}

interface RegisteredUser {
  id: string;
  email: string;
  full_name: string;
  student_code: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

interface StudentWithClass {
  id: string;
  email: string;
  full_name: string;
  registration_id: string | null;
  year: string | null;
  department: string | null;
  class_id: string;
  class_name: string;
  class_year: string;
  class_section: string | null;
  created_at: string;
  student_class_id?: string;
  is_registered?: boolean;
}

const UserManagement = () => {
  const { role, user } = useAuth();
  const [allowedEmails, setAllowedEmails] = useState<AllowedEmail[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUser[]>([]);
  const [studentsByClass, setStudentsByClass] = useState<StudentWithClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentPassword, setNewStudentPassword] = useState('');
  const [newStudentClassId, setNewStudentClassId] = useState('');
  const [newTeacherEmail, setNewTeacherEmail] = useState('');
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newParentEmail, setNewParentEmail] = useState('');
  const [newParentName, setNewParentName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [addStudentDialogOpen, setAddStudentDialogOpen] = useState(false);
  const [selectedClassForAdd, setSelectedClassForAdd] = useState<string>('');
  const [selectedStudentEmailForAdd, setSelectedStudentEmailForAdd] = useState<string>('');
  const [dialogCreateNewStudent, setDialogCreateNewStudent] = useState(false);
  const [dialogNewStudentEmail, setDialogNewStudentEmail] = useState('');
  const [dialogNewStudentFullName, setDialogNewStudentFullName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchRegisteredUsers = async () => {
    return getTable('users', {
      select: 'id,email,role',
    });
  };

  const fetchStudentsByClass = async (profilesData: any[], classesData: any[]) => {
    try {
      const studentClasses = await getTable('student_classes');
      if (!studentClasses.data) return [];
      
      const studentUsers = await getTable('users', {
        select: 'email,role',
      });
      
      const students = (studentUsers.data || []).filter((u: any) => u.role === 'student');
      
      const studentWithClassList: StudentWithClass[] = (studentClasses.data || [])
        .map((sc: any) => {
          const classInfo = classesData?.find((c: any) => String(c.id) === String(sc.class_id));
          const profile = profilesData?.find((p: any) => String(p.id) === String(sc.student_id));
          const student = students.find((s: any) => s.email === profile?.email);

          // Include the student even if a user record isn't present so admins can
          // create/assign students directly from the UI. Mark registration status.
          if (profile && classInfo) {
            return {
              id: String(profile.id),
              email: profile.email,
              full_name: profile.full_name || profile.fullName || profile.email,
              registration_id: profile.registration_id || null,
              year: profile.year || null,
              department: profile.department || null,
              class_id: String(classInfo.id),
              class_name: classInfo.name,
              class_year: classInfo.year,
              class_section: classInfo.section ? String(classInfo.section).toUpperCase() : null,
              created_at: profile.created_at,
              student_class_id: String(sc.id),
              is_registered: Boolean(student),
            };
          }
          return null;
        })
        .filter((item: StudentWithClass | null) => item !== null) as StudentWithClass[];
      
      return studentWithClassList;
    } catch (error) {
      console.error('Error fetching students by class:', error);
      return [];
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch allowed emails from backend (MySQL) via generic table API
      const { data: emailsData, error: emailsError } = await getTable('allowed_emails');
      if (emailsError) {
        throw new Error(emailsError.message || 'Failed to load allowed emails');
      }

      const sortedEmails = (emailsData || []).sort(
        (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      setAllowedEmails(sortedEmails as AllowedEmail[]);

      const [{ data: profilesData, error: profilesError }, { data: usersData, error: usersError }, { data: classesData, error: classesError }] =
        await Promise.all([getTable('profiles'), fetchRegisteredUsers(), getTable('classes')]);

      if (classesError) {
        console.warn('Classes could not be loaded:', classesError);
      } else {
        setClasses((classesData || []) as ClassItem[]);
      }

      if (profilesError || usersError) {
        console.warn('Registered users could not be loaded:', profilesError || usersError);
        setRegisteredUsers([]);
        return;
      }

      const usersWithRoles: RegisteredUser[] = (usersData || []).map((u: any) => ({
        id: String(u.id),
        email: u.email,
        full_name:
          profilesData?.find((p: any) => p.email === u.email)?.full_name ||
          profilesData?.find((p: any) => p.email === u.email)?.fullName ||
          u.email,
        student_code:
          profilesData?.find((p: any) => p.email === u.email)?.student_code ||
          profilesData?.find((p: any) => p.email === u.email)?.studentId ||
          null,
        role: u.role as UserRole,
        is_active: u.is_active ?? true,
        created_at: u.created_at || getISTDateString(),
      }));

      setRegisteredUsers(usersWithRoles);
      
      // Fetch students by class
      const studentsWithClass = await fetchStudentsByClass(profilesData, classesData);
      setStudentsByClass(studentsWithClass);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load user data.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const addAllowedEmailForRole = async (email: string, fullName: string, role: UserRole) => {
    const normalizedEmail = email.toLowerCase().trim();
    if (!normalizedEmail) {
      toast({
        title: 'Error',
        description: 'Please enter an email address.',
        variant: 'destructive',
      });
      return false;
    }

    try {
      const { data, error } = await postTable('allowed_emails', {
        email: normalizedEmail,
        full_name: fullName.trim() || null,
        role,
        is_used: false,
      });

      if (error) {
        const msg = error.message?.toLowerCase?.() ?? '';
        if (msg.includes('duplicate') || msg.includes('unique')) {
          toast({
            title: 'Email Already Exists',
            description: 'This email is already in the allowed list.',
            variant: 'destructive',
          });
        } else {
          throw new Error(error.message || 'Failed to add email');
        }
        return false;
      }

      toast({
        title: 'Email Added',
        description: `${normalizedEmail} has been added as ${role}.`,
      });

      if (data) {
        setAllowedEmails((prev) => [
          {
            id: String(data.id ?? Date.now()),
            email: normalizedEmail,
            full_name: fullName.trim() || normalizedEmail,
            role,
            is_used: false,
            created_at: data.created_at || getISTDateString(),
            allowed_by: data.allowed_by || null,
          },
          ...prev,
        ]);
      }

      fetchData();
      return true;
    } catch (error) {
      console.error('Error adding email:', error);
      toast({
        title: 'Error',
        description: 'Failed to add email.',
        variant: 'destructive',
      });
      return false;
    }
  };

  const addStudentAllowedEmail = async () => {
    if (!newStudentClassId) {
      toast({
        title: 'Error',
        description: 'Please choose the student class and section.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const email = newStudentEmail.toLowerCase().trim();
      const fullName = newStudentName.trim() || email;
      const classInfo = classes.find((c) => String(c.id) === String(newStudentClassId));

      if (newStudentPassword.trim()) {
        // Create a real student user account so they can login immediately.
        await registerUser({
          email,
          password: newStudentPassword,
          role: 'student',
          profile: {
            full_name: fullName,
            class_id: Number(newStudentClassId),
            year: classInfo?.year || null,
            department: classInfo?.department || null,
          },
        });

        toast({
          title: 'Student Created',
          description: `${email} has been created and assigned to ${classInfo?.name || 'the selected class'}.`,
        });
      } else {
        const allowedAdded = await addAllowedEmailForRole(email, fullName, 'student');
        if (!allowedAdded) return;

        const { data: existingProfiles } = await getTable('profiles', { email });
        let studentProfile: any = existingProfiles?.find((p: any) => p.email === email);

        if (!studentProfile) {
          const { data: createdProfile, error: profileError } = await postTable('profiles', {
            email,
            full_name: fullName,
            year: classInfo?.year || null,
            department: classInfo?.department || null,
          });
          if (profileError) {
            throw new Error(profileError.message || 'Failed to create student profile');
          }
          studentProfile = createdProfile;
        }

        if (studentProfile) {
          const { error: scError } = await postTable('student_classes', {
            student_id: studentProfile.id,
            class_id: Number(newStudentClassId),
          });
          if (scError) {
            const msg = scError.message?.toLowerCase?.() ?? '';
            if (msg.includes('duplicate') || msg.includes('unique')) {
              toast({
                title: 'Assigned Already',
                description: 'This student is already assigned to the selected class.',
                variant: 'destructive',
              });
            } else {
              throw new Error(scError.message || 'Failed to assign student to class');
            }
            return;
          }
        }

        toast({
          title: 'Student Invite Added',
          description: `${email} has been invited and assigned to ${classInfo?.name || 'the selected class'}.`,
        });
      }

      setNewStudentEmail('');
      setNewStudentName('');
      setNewStudentPassword('');
      setNewStudentClassId('');
      fetchData();
    } catch (error: any) {
      console.error('Error adding student invite:', error);
      const message = error?.message || 'Failed to add student invite and assign class.';
      toast({
        title: 'Error',
        description: message,
        variant: 'destructive',
      });
    }
  };

  const addTeacherAllowedEmail = async () => {
    const added = await addAllowedEmailForRole(newTeacherEmail, newTeacherName, 'teacher');
    if (added) {
      setNewTeacherEmail('');
      setNewTeacherName('');
    }
  };

  const addParentAllowedEmail = async () => {
    const added = await addAllowedEmailForRole(newParentEmail, newParentName, 'parent');
    if (added) {
      setNewParentEmail('');
      setNewParentName('');
    }
  };

  const addAdminAllowedEmail = async () => {
    const added = await addAllowedEmailForRole(newAdminEmail, newAdminName, 'admin');
    if (added) {
      setNewAdminEmail('');
      setNewAdminName('');
    }
  };

  const addStudentToClass = async () => {
    if (!selectedClassForAdd.trim() || !selectedStudentEmailForAdd.trim()) {
      toast({
        title: 'Error',
        description: 'Please select both a class and a student email.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const email = selectedStudentEmailForAdd.toLowerCase();
      const [{ data: profilesData }, { data: usersData }, { data: classData }] = await Promise.all([
        getTable('profiles', { email }),
        getTable('users', { select: 'id,email' }),
        getTable('classes', { id: selectedClassForAdd }),
      ]);

      let studentProfile = profilesData?.find((p: any) => p.email === email);
      const studentUser = usersData?.find((u: any) => u.email === email);
      const classInfo = classData?.find((c: any) => String(c.id) === String(selectedClassForAdd));

      if (!studentProfile) {
        const { data: createdProfile, error: profileError } = await postTable('profiles', {
          email,
          full_name: email,
          year: classInfo?.year || null,
          department: classInfo?.department || null,
        });
        if (profileError) {
          throw new Error(profileError.message || 'Failed to create student profile');
        }
        studentProfile = createdProfile;
      }

      const { error } = await postTable('student_classes', {
        student_id: studentProfile.id,
        class_id: Number(selectedClassForAdd),
      });

      // Keep student's profile year/department in sync with the assigned class,
      // so student portal (and timetable filtering) uses the correct class context.
      if (!error && classInfo) {
        try {
          await putTable('profiles', String(studentProfile.id), {
            email,
            fullName: studentProfile.full_name || email,
            phone: (studentProfile as any).phone,
            address: (studentProfile as any).address,
            department: classInfo.department || null,
            year: classInfo.year || null,
            studentId: (studentProfile as any).student_id,
          } as any);
        } catch (e) {
          // Do not break the main assignment flow if profile update fails
          console.warn('Could not sync student profile year/department:', e);
        }
      }

      if (error) {
        const msg = error.message?.toLowerCase?.() ?? '';
        if (msg.includes('duplicate') || msg.includes('unique')) {
          toast({
            title: 'Already Assigned',
            description: 'This student is already assigned to this class.',
            variant: 'destructive',
          });
        } else {
          throw new Error(error.message || 'Failed to add student to class');
        }
        return;
      }

      if (!studentUser) {
        toast({
          title: 'Student Assigned',
          description: 'Student added to the class. They can complete registration with their invite email and password.',
        });
      } else {
        toast({
          title: 'Success',
          description: 'Student added to the class successfully.',
        });
      }

      setAddStudentDialogOpen(false);
      setSelectedClassForAdd('');
      setSelectedStudentEmailForAdd('');
      fetchData();
    } catch (error) {
      console.error('Error adding student to class:', error);
      toast({
        title: 'Error',
        description: 'Failed to add student to class.',
        variant: 'destructive',
      });
    }
  };

  const handleAddStudentDialog = async () => {
    if (!selectedClassForAdd.trim()) {
      toast({ title: 'Error', description: 'Please choose the class.', variant: 'destructive' });
      return;
    }

    try {
      // If creating a new profile from dialog
      if (dialogCreateNewStudent) {
        if (!dialogNewStudentEmail.trim()) {
          toast({ title: 'Error', description: 'Please enter student email.', variant: 'destructive' });
          return;
        }

        // create profile
        const classInfo = classes.find((c) => String(c.id) === String(selectedClassForAdd));
        const { data: createdProfile, error: profileError } = await postTable('profiles', {
          email: dialogNewStudentEmail.toLowerCase().trim(),
          full_name: dialogNewStudentFullName.trim() || null,
          year: classInfo?.year || null,
          department: classInfo?.department || null,
        });

        if (profileError || !createdProfile) {
          throw new Error(profileError?.message || 'Failed to create profile');
        }

        // assign to class
        const { error: scError } = await postTable('student_classes', {
          student_id: createdProfile.id,
          class_id: Number(selectedClassForAdd),
        });

        if (scError) {
          throw new Error(scError.message || 'Failed to assign student to class');
        }

        // Optionally add allowed email so they can register
        await postTable('allowed_emails', {
          email: dialogNewStudentEmail.toLowerCase().trim(),
          full_name: dialogNewStudentFullName.trim() || null,
          role: 'student',
          is_used: false,
        });

        toast({ title: 'Success', description: 'Student created and assigned to class.' });
        setDialogCreateNewStudent(false);
        setDialogNewStudentEmail('');
        setDialogNewStudentFullName('');
        setAddStudentDialogOpen(false);
        setSelectedClassForAdd('');
        fetchData();
        return;
      }

      // Otherwise use existing flow (email selected)
      await addStudentToClass();
      setAddStudentDialogOpen(false);
      setSelectedClassForAdd('');
      setSelectedStudentEmailForAdd('');
      fetchData();
    } catch (error) {
      console.error('Error in add dialog:', error);
      toast({ title: 'Error', description: 'Failed to add student.', variant: 'destructive' });
    }
  };

  const deleteStudentFromClass = async (studentClassId?: string) => {
    if (!studentClassId) {
      toast({ title: 'Error', description: 'Invalid student/class id.', variant: 'destructive' });
      return;
    }

    try {
      const { error } = await deleteTable('student_classes', studentClassId);
      if (error) throw new Error(error.message || 'Failed to remove student from class');

      toast({ title: 'Removed', description: 'Student removed from class.' });
      fetchData();
    } catch (err) {
      console.error('Error removing student from class:', err);
      toast({ title: 'Error', description: 'Failed to remove student.', variant: 'destructive' });
    }
  };

  const deleteAssociatedProfileData = async (email: string) => {
    const { data: profilesData } = await getTable('profiles', { email });
    const profile = profilesData?.[0];
    if (profile) {
      const { data: studentClassesData } = await getTable('student_classes', { student_id: profile.id });
      if (Array.isArray(studentClassesData)) {
        await Promise.all(studentClassesData.map((sc: any) => deleteTable('student_classes', String(sc.id))));
      }
      await deleteTable('profiles', String(profile.id));
    }

    const { data: allowedEmailsData } = await getTable('allowed_emails', { email });
    if (Array.isArray(allowedEmailsData)) {
      await Promise.all(allowedEmailsData.map((ae: any) => deleteTable('allowed_emails', String(ae.id))));
    }
  };

  const deleteRegisteredUser = async (userId: string, email: string) => {
    try {
      await deleteAssociatedProfileData(email);
      const { error } = await deleteTable('users', userId);
      if (error) throw new Error(error.message || 'Failed to delete registered user');

      toast({ title: 'Deleted', description: 'Registered user history removed.' });
      fetchData();
    } catch (err) {
      console.error('Error deleting registered user:', err);
      toast({ title: 'Error', description: 'Failed to remove registered user.', variant: 'destructive' });
    }
  };

  const deleteAllRegisteredHistory = async () => {
    const confirmed = window.confirm('Delete all registered users and associated history? This cannot be undone.');
    if (!confirmed) return;
    try {
      const { data: usersData } = await getTable('users');
      const currentEmail = user?.email || '';
      if (Array.isArray(usersData)) {
        for (const userRow of usersData) {
          if (userRow.email === currentEmail) continue;
          await deleteAssociatedProfileData(userRow.email);
          await deleteTable('users', String(userRow.id));
        }
      }
      toast({ title: 'Cleared', description: 'All registered user history has been deleted.' });
      fetchData();
    } catch (err) {
      console.error('Error clearing registered history:', err);
      toast({ title: 'Error', description: 'Failed to clear registered history.', variant: 'destructive' });
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const addAllowedEmail = async () => {
    if (!newEmail.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter an email address.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const { error } = await postTable('allowed_emails', {
        email: newEmail.toLowerCase().trim(),
        full_name: newFullName.trim() || null,
        role: newRole,
        is_used: false,
      });

      if (error) {
        const msg = error.message?.toLowerCase?.() ?? '';
        if (msg.includes('duplicate') || msg.includes('unique')) {
          toast({
            title: 'Email Already Exists',
            description: 'This email is already in the allowed list.',
            variant: 'destructive',
          });
        } else {
          throw new Error(error.message || 'Failed to add email');
        }
        return;
      }

      toast({
        title: 'Email Added',
        description: `${newEmail} has been added as ${newRole}.`,
      });

      setNewEmail('');
      setNewFullName('');
      setIsAddDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error adding email:', error);
      toast({
        title: 'Error',
        description: 'Failed to add email.',
        variant: 'destructive',
      });
    }
  };


  const handleCSVUpload = async () => {
    if (!csvFile) return;

    try {
      const text = await csvFile.text();
      const lines = text.split('\n').filter(line => line.trim());
      const emails: { email: string; role: UserRole }[] = [];

      for (let i = 1; i < lines.length; i++) { // Skip header row
        const [email, roleStr] = lines[i].split(',').map(s => s.trim().toLowerCase());
        if (email && ['student', 'teacher', 'admin', 'parent'].includes(roleStr)) {
          emails.push({ email, role: roleStr as UserRole });
        }
      }

      if (emails.length === 0) {
        toast({
          title: 'Invalid CSV',
          description: 'No valid emails found. Format: email,role',
          variant: 'destructive',
        });
        return;
      }

      // Insert one-by-one via backend API for compatibility with generic table controller
      let successCount = 0;
      for (const entry of emails) {
        const { error } = await postTable('allowed_emails', {
          email: entry.email,
          role: entry.role,
          is_used: false,
        });
        if (!error) {
          successCount += 1;
        }
      }

      if (successCount === 0) {
        throw new Error('No emails were imported. They may already exist.');
      }

      toast({
        title: 'Emails Imported',
        description: `${successCount} emails have been added.`,
      });

      setCsvFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      fetchData();
    } catch (error) {
      console.error('Error importing CSV:', error);
      toast({
        title: 'Import Error',
        description: 'Failed to import some emails. Check for duplicates.',
        variant: 'destructive',
      });
    }
  };

  const removeAllowedEmail = async (id: string) => {
    try {
      const { error } = await deleteTable('allowed_emails', id);
      if (error) throw new Error(error.message || 'Failed to remove email');

      toast({
        title: 'Email Removed',
        description: 'The email has been removed from the allowed list.',
      });

      fetchData();
    } catch (error) {
      console.error('Error removing email:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove email.',
        variant: 'destructive',
      });
    }
  };

  const getRoleBadgeColor = (userRole: UserRole) => {
    switch (userRole) {
      case 'admin': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'teacher': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'student': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'parent': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  if (role !== 'admin' && role !== 'teacher') {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">You don't have permission to access this page.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          <p className="text-muted-foreground">
            Manage allowed emails and registered users
          </p>
        </div>

        <Tabs defaultValue="allowed" className="space-y-4">
          <TabsList>
            <TabsTrigger value="allowed" className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Allowed Emails
            </TabsTrigger>
            <TabsTrigger value="students-by-class" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Students by Class
            </TabsTrigger>
            <TabsTrigger value="teacher-emails" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Teacher Emails
            </TabsTrigger>
            <TabsTrigger value="parent-emails" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Parent Emails
            </TabsTrigger>
            <TabsTrigger value="admin-emails" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Admin Emails
            </TabsTrigger>
            <TabsTrigger value="registered" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Registered Users
            </TabsTrigger>
          </TabsList>

          <TabsContent value="allowed" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Allowed Emails</CardTitle>
                    <CardDescription>
                      Only these emails can register. {role === 'teacher' && 'Teachers can only add parent emails.'}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 mb-6">
                  <div className="p-4 rounded-lg border border-border bg-background">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold">Add Student</h3>
                        <p className="text-sm text-muted-foreground">Create a student invite and assign class/section.</p>
                      </div>
                      <Badge>Student</Badge>
                    </div>
                    <div className="space-y-3">
                      <Input
                        type="email"
                        placeholder="student@example.com"
                        value={newStudentEmail}
                        onChange={(e) => setNewStudentEmail(e.target.value)}
                      />
                      <Input
                        placeholder="Student full name"
                        value={newStudentName}
                        onChange={(e) => setNewStudentName(e.target.value)}
                      />
                      <Input
                        type="password"
                        placeholder="Password (optional for direct account creation)"
                        value={newStudentPassword}
                        onChange={(e) => setNewStudentPassword(e.target.value)}
                      />
                      <div className="space-y-2">
                        <Label>Class & Section</Label>
                        <Select value={newStudentClassId} onValueChange={setNewStudentClassId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select class" />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map((cls) => (
                              <SelectItem key={cls.id} value={cls.id}>
                                {cls.name} • {cls.department} • {cls.year} {cls.section ? `• ${cls.section.toUpperCase()}` : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Enter a password to create a direct student login account. Leave blank to only create an invite.
                      </div>
                      <Button onClick={addStudentAllowedEmail} className="w-full">
                        <UserPlus className="w-4 h-4 mr-2" />
                        Add Student Invite
                      </Button>
                    </div>
                  </div>

                  {role === 'admin' && (
                    <>
                      <div className="p-4 rounded-lg border border-border bg-background">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h3 className="text-lg font-semibold">Add Teacher</h3>
                            <p className="text-sm text-muted-foreground">Create a teacher invite.</p>
                          </div>
                          <Badge>Teacher</Badge>
                        </div>
                        <div className="space-y-3">
                          <Input
                            type="email"
                            placeholder="teacher@example.com"
                            value={newTeacherEmail}
                            onChange={(e) => setNewTeacherEmail(e.target.value)}
                          />
                          <Input
                            placeholder="Teacher full name"
                            value={newTeacherName}
                            onChange={(e) => setNewTeacherName(e.target.value)}
                          />
                          <Button onClick={addTeacherAllowedEmail} className="w-full">
                            <UserPlus className="w-4 h-4 mr-2" />
                            Add Teacher Invite
                          </Button>
                        </div>
                      </div>

                      <div className="p-4 rounded-lg border border-border bg-background">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h3 className="text-lg font-semibold">Add Parent</h3>
                            <p className="text-sm text-muted-foreground">Create a parent invite.</p>
                          </div>
                          <Badge>Parent</Badge>
                        </div>
                        <div className="space-y-3">
                          <Input
                            type="email"
                            placeholder="parent@example.com"
                            value={newParentEmail}
                            onChange={(e) => setNewParentEmail(e.target.value)}
                          />
                          <Input
                            placeholder="Parent full name"
                            value={newParentName}
                            onChange={(e) => setNewParentName(e.target.value)}
                          />
                          <Button onClick={addParentAllowedEmail} className="w-full">
                            <UserPlus className="w-4 h-4 mr-2" />
                            Add Parent Invite
                          </Button>
                        </div>
                      </div>

                      <div className="p-4 rounded-lg border border-border bg-background">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h3 className="text-lg font-semibold">Add Admin</h3>
                            <p className="text-sm text-muted-foreground">Create an admin invite.</p>
                          </div>
                          <Badge>Admin</Badge>
                        </div>
                        <div className="space-y-3">
                          <Input
                            type="email"
                            placeholder="admin@example.com"
                            value={newAdminEmail}
                            onChange={(e) => setNewAdminEmail(e.target.value)}
                          />
                          <Input
                            placeholder="Admin full name"
                            value={newAdminName}
                            onChange={(e) => setNewAdminName(e.target.value)}
                          />
                          <Button onClick={addAdminAllowedEmail} className="w-full">
                            <UserPlus className="w-4 h-4 mr-2" />
                            Add Admin Invite
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                {/* CSV Upload Section */}
                {role === 'admin' && (
                  <div className="mb-6 p-4 border border-dashed rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="flex-1">
                        <Label>Bulk Import (CSV)</Label>
                        <p className="text-sm text-muted-foreground">
                          Upload a CSV file with columns: email, role
                        </p>
                        <Input
                          ref={fileInputRef}
                          type="file"
                          accept=".csv"
                          className="mt-2"
                          onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                        />
                      </div>
                      <Button
                        variant="outline"
                        onClick={handleCSVUpload}
                        disabled={!csvFile}
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Upload
                      </Button>
                    </div>
                  </div>
                )}

                {loading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Added</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allowedEmails.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-muted-foreground">
                            No allowed emails yet. Add one to get started.
                          </TableCell>
                        </TableRow>
                      ) : (
                        allowedEmails.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.email}</TableCell>
                            <TableCell>
                              <Badge className={getRoleBadgeColor(item.role)}>
                                {item.role}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {item.is_used ? (
                                <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                                  <CheckCircle className="w-3 h-3" />
                                  Registered
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="flex items-center gap-1 w-fit">
                                  <Clock className="w-3 h-3" />
                                  Pending
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {new Date(item.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                title={item.is_used ? 'Revoke access and delete registered user' : 'Remove allowed email'}
                                onClick={() => removeAllowedEmail(item.id)}
                              >
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="teacher-emails" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Teacher Allowed Emails</CardTitle>
                <CardDescription>Only teacher allowed emails are shown here.</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Added</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allowedEmails.filter((item) => item.role === 'teacher').length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground">
                            No teacher allowed emails yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        allowedEmails
                          .filter((item) => item.role === 'teacher')
                          .map((item) => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.email}</TableCell>
                              <TableCell>
                                {item.is_used ? (
                                  <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                                    <CheckCircle className="w-3 h-3" />
                                    Registered
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="flex items-center gap-1 w-fit">
                                    <Clock className="w-3 h-3" />
                                    Pending
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>{new Date(item.created_at).toLocaleDateString()}</TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title={item.is_used ? 'Revoke access and delete registered user' : 'Remove allowed email'}
                                  onClick={() => removeAllowedEmail(item.id)}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="parent-emails" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Parent Allowed Emails</CardTitle>
                <CardDescription>Only parent allowed emails are shown here.</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Added</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allowedEmails.filter((item) => item.role === 'parent').length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground">
                            No parent allowed emails yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        allowedEmails
                          .filter((item) => item.role === 'parent')
                          .map((item) => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.email}</TableCell>
                              <TableCell>
                                {item.is_used ? (
                                  <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                                    <CheckCircle className="w-3 h-3" />
                                    Registered
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="flex items-center gap-1 w-fit">
                                    <Clock className="w-3 h-3" />
                                    Pending
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>{new Date(item.created_at).toLocaleDateString()}</TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title={item.is_used ? 'Revoke access and delete registered user' : 'Remove allowed email'}
                                  onClick={() => removeAllowedEmail(item.id)}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="admin-emails" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Admin Allowed Emails</CardTitle>
                <CardDescription>Only admin allowed emails are shown here.</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Added</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allowedEmails.filter((item) => item.role === 'admin').length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground">
                            No admin allowed emails yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        allowedEmails
                          .filter((item) => item.role === 'admin')
                          .map((item) => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.email}</TableCell>
                              <TableCell>
                                {item.is_used ? (
                                  <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                                    <CheckCircle className="w-3 h-3" />
                                    Registered
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="flex items-center gap-1 w-fit">
                                    <Clock className="w-3 h-3" />
                                    Pending
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>{new Date(item.created_at).toLocaleDateString()}</TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title={item.is_used ? 'Revoke access and delete registered user' : 'Remove allowed email'}
                                  onClick={() => removeAllowedEmail(item.id)}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="students-by-class" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Students by Class & Section</CardTitle>
                <CardDescription>
                  View all registered students organized by department, year, and section
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : studentsByClass.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    No students assigned to any class yet.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {Array.from(
                      new Map(
                        studentsByClass.map((s) => [
                          `${s.class_year}|${s.class_section || 'UNASSIGNED'}|${s.department}`,
                          s,
                        ])
                      ).entries()
                    )
                      .sort()
                      .map(([key, representative]) => {
                        const [year, section, dept] = key.split('|');
                        const studentsInGroup = studentsByClass.filter(
                          (s) =>
                            s.class_year === year &&
                            (s.class_section || 'UNASSIGNED') === section &&
                            s.department === dept
                        );

                        return (
                          <div
                            key={key}
                            className="border border-border rounded-lg overflow-hidden bg-card"
                          >
                            <div className="bg-muted px-4 py-3 border-b border-border">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Badge variant="outline" className="text-base px-3 py-1">
                                    Year {year}
                                  </Badge>
                                  <Badge className="text-base px-3 py-1">
                                    Section {section}
                                  </Badge>
                                  <span className="text-sm text-muted-foreground">
                                    {dept}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-sm font-medium">
                                    {studentsInGroup.length} student{studentsInGroup.length !== 1 ? 's' : ''}
                                  </span>
                                  <Dialog open={addStudentDialogOpen && selectedClassForAdd === studentsInGroup[0]?.class_id}>
                                    <DialogTrigger asChild>
                                      <Button
                                        size="sm"
                                        onClick={() => {
                                          setSelectedClassForAdd(studentsInGroup[0]?.class_id || '');
                                          setAddStudentDialogOpen(true);
                                        }}
                                      >
                                        <UserPlus className="w-4 h-4 mr-1" />
                                        Add Student
                                      </Button>
                                    </DialogTrigger>
                                    <DialogContent>
                                      <DialogHeader>
                                        <DialogTitle>Add Student to Class</DialogTitle>
                                        <DialogDescription>
                                          Add a registered student to this class and section
                                        </DialogDescription>
                                      </DialogHeader>
                                      <div className="space-y-4">
                                        <div className="space-y-2">
                                          <Label>Select Student Email (or create new)</Label>
                                          <Select
                                            value={selectedStudentEmailForAdd}
                                            onValueChange={setSelectedStudentEmailForAdd}
                                          >
                                            <SelectTrigger>
                                              <SelectValue placeholder="Choose a student email" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {allowedEmails
                                                .filter((ae) => ae.role === 'student')
                                                .map((ae) => (
                                                  <SelectItem key={ae.id} value={ae.email}>
                                                    {ae.email}
                                                  </SelectItem>
                                                ))}
                                            </SelectContent>
                                          </Select>

                                          <div className="pt-2">
                                            <label className="inline-flex items-center gap-2">
                                              <input
                                                type="checkbox"
                                                checked={dialogCreateNewStudent}
                                                onChange={(e) => setDialogCreateNewStudent(e.target.checked)}
                                                className="form-checkbox h-4 w-4"
                                              />
                                              <span className="text-sm">Create new student</span>
                                            </label>
                                          </div>

                                          {dialogCreateNewStudent && (
                                            <div className="space-y-2 pt-2">
                                              <Input
                                                type="email"
                                                placeholder="student@example.com"
                                                value={dialogNewStudentEmail}
                                                onChange={(e) => setDialogNewStudentEmail(e.target.value)}
                                              />
                                              <Input
                                                placeholder="Student full name"
                                                value={dialogNewStudentFullName}
                                                onChange={(e) => setDialogNewStudentFullName(e.target.value)}
                                              />
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex gap-2 pt-4">
                                          <Button
                                            className="flex-1"
                                            onClick={() => {
                                              handleAddStudentDialog();
                                            }}
                                          >
                                            Add Student
                                          </Button>
                                          <Button
                                            variant="outline"
                                            className="flex-1"
                                            onClick={() => {
                                              setAddStudentDialogOpen(false);
                                              setSelectedClassForAdd('');
                                              setSelectedStudentEmailForAdd('');
                                              setDialogCreateNewStudent(false);
                                              setDialogNewStudentEmail('');
                                              setDialogNewStudentFullName('');
                                            }}
                                          >
                                            Cancel
                                          </Button>
                                        </div>
                                      </div>
                                    </DialogContent>
                                  </Dialog>
                                </div>
                              </div>
                            </div>
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow className="bg-muted/50">
                                    <TableHead>Full Name</TableHead>
                                    <TableHead>Registration ID</TableHead>
                                    <TableHead>Profile Year</TableHead>
                                    <TableHead>Class</TableHead>
                                    <TableHead>Registered</TableHead>
                                    <TableHead className="w-[120px]">Actions</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {studentsInGroup
                                    .sort((a, b) =>
                                      (a.full_name || '').localeCompare(b.full_name || '')
                                    )
                                    .map((student) => (
                                      <TableRow key={student.id}>
                                        <TableCell className="font-medium">
                                          {student.full_name}
                                        </TableCell>
                                        <TableCell className="text-sm">
                                          {student.registration_id || student.email}
                                        </TableCell>
                                        <TableCell className="text-sm">
                                          {student.year || '-'}
                                        </TableCell>
                                        <TableCell className="text-sm">
                                          {student.class_name}
                                        </TableCell>
                                        <TableCell className="text-sm">
                                          {student.is_registered ? (
                                            <Badge className={getRoleBadgeColor('student')}>Registered</Badge>
                                          ) : (
                                            <Badge variant="outline">Unregistered</Badge>
                                          )}
                                        </TableCell>
                                        <TableCell>
                                          <div className="flex items-center gap-2">
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              title="Remove from class"
                                              onClick={() => deleteStudentFromClass(student.student_class_id)}
                                            >
                                              <Trash2 className="w-4 h-4 text-destructive" />
                                            </Button>
                                          </div>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                </TableBody>
                              </Table>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="registered" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <CardTitle>Registered Users</CardTitle>
                    <CardDescription>
                      All users who have completed registration
                    </CardDescription>
                  </div>
                  {role === 'admin' && (
                    <Button variant="destructive" size="sm" onClick={deleteAllRegisteredHistory}>
                      Clear Registered History
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Student Code</TableHead>
                        <TableHead>Joined</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registeredUsers.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground">
                            No registered users yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        registeredUsers.map((user) => (
                          <TableRow key={user.id}>
                            <TableCell className="font-medium">{user.full_name}</TableCell>
                            <TableCell>{user.email}</TableCell>
                            <TableCell>
                              <Badge className={getRoleBadgeColor(user.role)}>
                                {user.role}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {user.student_code || '-'}
                            </TableCell>
                            <TableCell>
                              {new Date(user.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Delete registered user"
                                onClick={() => deleteRegisteredUser(user.id, user.email)}
                              >
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default UserManagement;
