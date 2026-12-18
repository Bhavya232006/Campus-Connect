import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { Plus, Users, BookOpen, Trash2 } from 'lucide-react';
import { getTable, postTable, deleteTable, putTable } from '@/lib/api';

interface Class {
  id: string;
  name: string;
  department: string;
  year: string;
  section: string | null;
}

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface Student {
  id: string;
  full_name: string;
  email: string;
  student_code: string | null;
  year?: string;
}

interface TeacherClassAssignment {
  id: string;
  class_id: string;
  subject_id: string;
  class_name: string;
  subject_name: string;
}

interface StudentClassAssignment {
  id: string;
  student_id: string;
  class_id: string;
  student_name: string;
  class_name: string;
}

const TeacherStudentManagement = () => {
  const { role, user } = useAuth();
  const [classes, setClasses] = useState<Class[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [teacherAssignments, setTeacherAssignments] = useState<TeacherClassAssignment[]>([]);
  const [studentAssignments, setStudentAssignments] = useState<StudentClassAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isAssignStudentOpen, setIsAssignStudentOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedYearForStudent, setSelectedYearForStudent] = useState('');
  const [selectedSectionForStudent, setSelectedSectionForStudent] = useState('');
  const [isAssignTeacherOpen, setIsAssignTeacherOpen] = useState(false);
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState('');
  const [selectedSubjectForTeacher, setSelectedSubjectForTeacher] = useState('');
  const [selectedClassForTeacher, setSelectedClassForTeacher] = useState('');
  const [selectedYearForTeacher, setSelectedYearForTeacher] = useState('');
  const [selectedSectionForTeacher, setSelectedSectionForTeacher] = useState('');
  const [teachers, setTeachers] = useState<{ email: string }[]>([]);
  const [newClass, setNewClass] = useState({ name: '', department: '', year: '', section: '' });
  const [newSubject, setNewSubject] = useState({ name: '', code: '', department: '', year: '' });

  const fetchData = async () => {
    try {
      // Fetch classes
      const { data: classesData, error: classesError } = await getTable('classes');
      if (classesError) throw new Error(classesError.message || 'Failed to load classes');
      setClasses((classesData || []) as Class[]);

      // Fetch subjects
      const { data: subjectsData, error: subjectsError } = await getTable('subjects');
      if (subjectsError) throw new Error(subjectsError.message || 'Failed to load subjects');
      setSubjects((subjectsData || []) as Subject[]);

      // Fetch users and profiles, then derive students (role === 'student')
      const [{ data: profilesData, error: profilesError }, { data: usersData, error: usersError }] =
        await Promise.all([getTable('profiles'), getTable('users')]);
      if (profilesError) throw new Error(profilesError.message || 'Failed to load profiles');
      if (usersError) throw new Error(usersError.message || 'Failed to load users');

      const roleByEmail = new Map<string, string>();
      (usersData || []).forEach((u: any) => {
        if (u.email && u.role) {
          roleByEmail.set(String(u.email), String(u.role));
        }
      });

      const studentProfiles: Student[] = (profilesData || [])
        .filter((p: any) => roleByEmail.get(String(p.email)) === 'student')
        .map((p: any) => ({
          id: String(p.id),
          full_name: p.full_name ?? p.fullName,
          email: p.email,
          student_code: p.student_code ?? null,
          year: p.year ?? '',
        }));
      setStudents(studentProfiles);

      // Teachers (for admin subject assignment)
      const teacherUsers = (usersData || []).filter((u: any) => u.role === 'teacher');
      setTeachers(teacherUsers.map((t: any) => ({ email: t.email })));

      // Build lookup maps for class/subject names
      const classById = new Map<string, string>();
      (classesData || []).forEach((c: any) => {
        classById.set(String(c.id), c.name);
      });
      const subjectById = new Map<string, string>();
      (subjectsData || []).forEach((s: any) => {
        subjectById.set(String(s.id), s.name);
      });

      // Fetch teacher class assignments (for current teacher or all for admin)
      if ((role === 'teacher' || role === 'admin') && user) {
        const { data: teacherAssignData, error: teacherAssignError } = await getTable('teacher_classes', role === 'teacher' ? { teacher_email: user.email } : undefined);
        if (teacherAssignError) {
          throw new Error(teacherAssignError.message || 'Failed to load teacher assignments');
        }

        setTeacherAssignments(
          (teacherAssignData || []).map((a: any) => ({
            id: String(a.id),
            class_id: String(a.class_id),
            subject_id: String(a.subject_id),
            class_name: classById.get(String(a.class_id)) || 'Unknown',
            subject_name: subjectById.get(String(a.subject_id)) || 'Unknown',
          })),
        );

        // Prepare unique year and section lists for admin selects
        const uniqueYears = Array.from(new Set((classesData || []).map((c: any) => String(c.year)))).sort();
        const uniqueSections = Array.from(new Set((classesData || []).map((c: any) => (c.section ?? '').toString()).filter(Boolean))).sort();
        const uniqueDepartments = Array.from(new Set((classesData || []).map((c: any) => String(c.department)))).sort();
        if (uniqueYears.length > 0 && !selectedYearForTeacher) setSelectedYearForTeacher(uniqueYears[0]);
        if (uniqueSections.length > 0 && !selectedSectionForTeacher) setSelectedSectionForTeacher(uniqueSections[0]);
        if (uniqueDepartments.length > 0 && !filterDepartment) setFilterDepartment(uniqueDepartments[0]);
        if (uniqueYears.length > 0 && !filterYear) setFilterYear(uniqueYears[0]);
        if (uniqueSections.length > 0 && !filterSection) setFilterSection(uniqueSections[0]);
      }

      // Fetch student class assignments
      const { data: studentAssignData, error: studentAssignError } = await getTable('student_classes');
      if (studentAssignError) {
        throw new Error(studentAssignError.message || 'Failed to load student assignments');
      }

      const profileNameById = new Map<string, string>();
      (profilesData || []).forEach((p: any) => {
        profileNameById.set(String(p.id), p.full_name ?? p.fullName ?? 'Unknown');
      });

      setStudentAssignments(
        (studentAssignData || []).map((a: any) => ({
          id: String(a.id),
          student_id: String(a.student_id),
          class_id: String(a.class_id),
          student_name: profileNameById.get(String(a.student_id)) || 'Unknown',
          class_name: classById.get(String(a.class_id)) || 'Unknown',
        })),
      );
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load class and student data.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [role, user]);

  useEffect(() => {
    if (selectedStudent) {
      const stu = students.find(s => s.id === selectedStudent);
      if (stu && stu.year) setSelectedYearForStudent(stu.year);
    }
  }, [selectedStudent]);

  const assignStudentToClass = async () => {
    if (!selectedClass || !selectedStudent) {
      toast({
        title: 'Error',
        description: 'Please select both a student and a class.',
        variant: 'destructive',
      });
      return;
    }

    try {
      // Update student's profile year if selected
      if (selectedYearForStudent) {
        await putTable('profiles', selectedStudent, { year: selectedYearForStudent });
      }
      const { error } = await postTable('student_classes', {
        student_id: selectedStudent,
        class_id: selectedClass,
      });

      if (error) {
        const msg = error.message?.toLowerCase?.() ?? '';
        if (msg.includes('duplicate') || msg.includes('unique')) {
          toast({
            title: 'Already Assigned',
            description: 'This student is already assigned to this class.',
            variant: 'destructive',
          });
        } else {
          throw new Error(error.message || 'Failed to assign student.');
        }
        return;
      }

      toast({
        title: 'Student Assigned',
        description: 'Student has been assigned to the class.',
      });

      setIsAssignStudentOpen(false);
      setSelectedClass('');
      setSelectedStudent('');
      setSelectedYearForStudent('');
      setSelectedSectionForStudent('');
      fetchData();
    } catch (error) {
      console.error('Error assigning student:', error);
      toast({
        title: 'Error',
        description: 'Failed to assign student.',
        variant: 'destructive',
      });
    }
  };

  const removeStudentFromClass = async (assignmentId: string) => {
    try {
      const { error } = await deleteTable('student_classes', assignmentId);

      if (error) throw new Error(error.message || 'Failed to remove assignment');

      toast({
        title: 'Removed',
        description: 'Student removed from class.',
      });

      fetchData();
    } catch (error) {
      console.error('Error removing assignment:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove student from class.',
        variant: 'destructive',
      });
    }
  };

  const assignTeacherToSubject = async () => {
    if (!selectedTeacherEmail || !selectedSubjectForTeacher || !selectedClassForTeacher || !selectedYearForTeacher || !selectedSectionForTeacher) {
      toast({
        title: 'Error',
        description: 'Please select a teacher, subject, and class.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const { error } = await postTable('teacher_classes', {
        teacher_email: selectedTeacherEmail,
        subject_id: selectedSubjectForTeacher,
        class_id: selectedClassForTeacher,
      });

      if (error) {
        const msg = error.message?.toLowerCase?.() ?? '';
        if (msg.includes('duplicate') || msg.includes('unique')) {
          toast({
            title: 'Already Assigned',
            description: 'This teacher is already assigned to this subject and class.',
            variant: 'destructive',
          });
        } else {
          throw new Error(error.message || 'Failed to assign teacher to subject.');
        }
        return;
      }

      toast({
        title: 'Assignment Created',
        description: 'Teacher has been assigned to the subject.',
      });

      setIsAssignTeacherOpen(false);
      setSelectedTeacherEmail('');
      setSelectedSubjectForTeacher('');
      setSelectedClassForTeacher('');
      fetchData();
    } catch (error) {
      console.error('Error assigning teacher:', error);
      toast({
        title: 'Error',
        description: 'Failed to assign teacher.',
        variant: 'destructive',
      });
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
          <h1 className="text-3xl font-bold tracking-tight">Class & Student Management</h1>
          <p className="text-muted-foreground">
            Manage class assignments and student enrollments
          </p>
        </div>

        {/* Teacher's Classes (for teachers) */}
        {role === 'teacher' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                My Assigned Classes
              </CardTitle>
              <CardDescription>
                Classes and subjects you are teaching
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : teacherAssignments.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No classes assigned yet. Contact administrator.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {teacherAssignments.map((assignment) => (
                    <Card key={assignment.id} className="bg-muted/50">
                      <CardContent className="pt-6">
                        <h3 className="font-semibold">{assignment.class_name}</h3>
                        <p className="text-sm text-muted-foreground">{assignment.subject_name}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Admin: Assign subjects/classes to teachers */}
        {role === 'admin' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                Teacher Subject Assignments
              </CardTitle>
              <CardDescription>
                Assign subjects and classes to teachers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Dialog open={isAssignTeacherOpen} onOpenChange={setIsAssignTeacherOpen}>
                <DialogTrigger asChild>
                  <Button className="mb-4">
                    <Plus className="w-4 h-4 mr-2" />
                    Assign Subject to Teacher
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Assign Subject to Teacher</DialogTitle>
                    <DialogDescription>
                      Select a teacher, subject, and class.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Teacher</label>
                      <Select value={selectedTeacherEmail} onValueChange={setSelectedTeacherEmail}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a teacher" />
                        </SelectTrigger>
                        <SelectContent>
                          {teachers.map((t) => (
                            <SelectItem key={t.email} value={t.email}>
                              {t.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Subject</label>
                      <Select value={selectedSubjectForTeacher} onValueChange={setSelectedSubjectForTeacher}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a subject" />
                        </SelectTrigger>
                        <SelectContent>
                          {subjects.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name} ({s.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Year</label>
                        <Select value={selectedYearForTeacher} onValueChange={setSelectedYearForTeacher}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select year" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from(new Set(classes.map(c => String(c.year)))).map((y) => (
                              <SelectItem key={y} value={y}>{y}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Section</label>
                        <Select value={selectedSectionForTeacher} onValueChange={setSelectedSectionForTeacher}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select section" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from(new Set(classes.map(c => (c.section ?? '').toString()).filter(Boolean))).map((s) => (
                              <SelectItem key={s} value={s}>{s.length > 1 ? s.charAt(0).toUpperCase() : s.toUpperCase()}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2 mt-2">
                      <label className="text-sm font-medium">Class</label>
                      <Select value={selectedClassForTeacher} onValueChange={setSelectedClassForTeacher}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a class" />
                        </SelectTrigger>
                        <SelectContent>
                          {classes
                            .filter(cls => {
                              if (selectedYearForTeacher && String(cls.year) !== String(selectedYearForTeacher)) return false;
                              if (selectedSectionForTeacher && String((cls.section ?? '').toString()) !== String(selectedSectionForTeacher)) return false;
                              return true;
                            })
                            .map((cls) => (
                              <SelectItem key={cls.id} value={cls.id}>
                                {cls.name} - {cls.department} ({cls.year}) {cls.section ? `• ${String(cls.section).charAt(0).toUpperCase()}` : ''}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={assignTeacherToSubject} className="w-full">
                      Assign
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              {teacherAssignments.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">
                  No teacher subject assignments yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Subject</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teacherAssignments.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>{a.class_name}</TableCell>
                        <TableCell>{a.subject_name}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Admin: Manage Classes & Subjects */}
        {role === 'admin' && (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Class management */}
            <Card>
              <CardHeader>
                <CardTitle>Manage Classes</CardTitle>
                <CardDescription>Add new classes / sections used across the portal.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Class name (e.g., B.Tech CSE)"
                    value={newClass.name}
                    onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
                  />
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Department"
                    value={newClass.department}
                    onChange={(e) => setNewClass({ ...newClass, department: e.target.value })}
                  />
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Year / Batch (e.g., 3rd Year)"
                    value={newClass.year}
                    onChange={(e) => setNewClass({ ...newClass, year: e.target.value })}
                  />
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Section (optional)"
                    value={newClass.section}
                    onChange={(e) => setNewClass({ ...newClass, section: e.target.value })}
                  />
                  <Button
                    onClick={async () => {
                      if (!newClass.name || !newClass.department || !newClass.year) {
                        toast({
                          title: 'Missing fields',
                          description: 'Please fill class name, department and year.',
                          variant: 'destructive',
                        });
                        return;
                      }
                      try {
                        const { error } = await postTable('classes', {
                          name: newClass.name,
                          department: newClass.department,
                          year: newClass.year,
                          section: newClass.section || null,
                        });
                          if (error) throw new Error(error.message || 'Failed to create class');
                        toast({ title: 'Class created', description: 'New class has been added.' });
                        setNewClass({ name: '', department: '', year: '', section: '' });
                        fetchData();
                      } catch (err) {
                        console.error('Error creating class', err);
                        toast({
                          title: 'Error',
                          description: 'Failed to create class.',
                          variant: 'destructive',
                        });
                      }
                    }}
                  >
                    Add Class
                  </Button>
                </div>

                <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                  {classes.map((cls) => (
                    <div
                      key={cls.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-secondary/50"
                    >
                      <div>
                        <p className="font-medium text-foreground">{cls.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {cls.department} • {cls.year}
                          {cls.section ? ` • ${String(cls.section).charAt(0).toUpperCase()}` : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Subject management */}
            <Card>
              <CardHeader>
                <CardTitle>Manage Subjects</CardTitle>
                <CardDescription>Add subjects and link them to classes/years.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Subject name (e.g., Data Structures)"
                    value={newSubject.name}
                    onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                  />
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Subject code (e.g., CS201)"
                    value={newSubject.code}
                    onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
                  />
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Department"
                    value={newSubject.department}
                    onChange={(e) => setNewSubject({ ...newSubject, department: e.target.value })}
                  />
                  <input
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                    placeholder="Year (e.g., 3rd Year)"
                    value={newSubject.year}
                    onChange={(e) => setNewSubject({ ...newSubject, year: e.target.value })}
                  />
                  <Button
                    onClick={async () => {
                      if (!newSubject.name || !newSubject.code || !newSubject.department || !newSubject.year) {
                        toast({
                          title: 'Missing fields',
                          description: 'Please fill name, code, department and year.',
                          variant: 'destructive',
                        });
                        return;
                      }
                      try {
                        const { error } = await postTable('subjects', {
                          name: newSubject.name,
                          code: newSubject.code,
                          department: newSubject.department,
                          year: newSubject.year,
                        });
                        if (error) throw new Error(error.message || 'Failed to create subject');
                        toast({
                          title: 'Subject created',
                          description: 'New subject has been added.',
                        });
                        setNewSubject({ name: '', code: '', department: '', year: '' });
                        fetchData();
                      } catch (err) {
                        console.error('Error creating subject', err);
                        toast({
                          title: 'Error',
                          description: 'Failed to create subject.',
                          variant: 'destructive',
                        });
                      }
                    }}
                  >
                    Add Subject
                  </Button>
                </div>

                <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                  {subjects.map((subj) => (
                    <div
                      key={subj.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-secondary/50"
                    >
                      <div>
                        <p className="font-medium text-foreground">{subj.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {subj.code} • {subj.id && ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Student Assignments */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Student Class Assignments
                </CardTitle>
                <CardDescription>
                  Manage which students are enrolled in which classes. Students can be assigned to multiple classes.
                </CardDescription>
              </div>
              <Dialog open={isAssignStudentOpen} onOpenChange={setIsAssignStudentOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Assign Student to Class
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Assign Student to Class</DialogTitle>
                    <DialogDescription>
                      Select a student and a class to enroll them. Students can be enrolled in multiple classes.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Student</label>
                      <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a student" />
                        </SelectTrigger>
                        <SelectContent>
                          {students.map((student) => (
                            <SelectItem key={student.id} value={student.id}>
                              {student.full_name} ({student.student_code || student.email})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Year</label>
                        <Select value={selectedYearForStudent} onValueChange={setSelectedYearForStudent}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select year" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from(new Set(classes.map(c => String(c.year)))).map(y => (
                              <SelectItem key={y} value={y}>{y}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Section</label>
                        <Select value={selectedSectionForStudent} onValueChange={setSelectedSectionForStudent}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select section" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from(new Set(classes.map(c => (c.section ?? '').toString()).filter(Boolean))).map(s => (
                              <SelectItem key={s} value={s}>{s.length > 1 ? s.charAt(0).toUpperCase() : s.toUpperCase()}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Class</label>
                      <Select value={selectedClass} onValueChange={setSelectedClass}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a class" />
                        </SelectTrigger>
                        <SelectContent>
                          {classes
                            .filter(cls => {
                              if (selectedYearForStudent && String(cls.year) !== String(selectedYearForStudent)) return false;
                              if (selectedSectionForStudent && String((cls.section ?? '').toString()) !== String(selectedSectionForStudent)) return false;
                              return true;
                            })
                            .map((cls) => (
                              <SelectItem key={cls.id} value={cls.id}>
                                {cls.name} - {cls.department} ({cls.year}) {cls.section ? `• ${String(cls.section).charAt(0).toUpperCase()}` : ''}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={assignStudentToClass} className="w-full">
                      Assign Student to Class
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
              {/* Filters: department / year / section */}
              <div className="flex gap-3 mb-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium">Department</label>
                  <Select value={filterDepartment} onValueChange={setFilterDepartment}>
                    <SelectTrigger>
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from(new Set(classes.map(c => String(c.department)))).map(dep => (
                        <SelectItem key={dep} value={dep}>{dep}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium">Year</label>
                  <Select value={filterYear} onValueChange={setFilterYear}>
                    <SelectTrigger>
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from(new Set(classes.map(c => String(c.year)))).map(y => (
                        <SelectItem key={y} value={y}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium">Section</label>
                  <Select value={filterSection} onValueChange={setFilterSection}>
                    <SelectTrigger>
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from(new Set(classes.map(c => (c.section ?? '').toString()).filter(Boolean))).map(s => (
                        <SelectItem key={s} value={s}>{s.length > 1 ? s.charAt(0).toUpperCase() : s.toUpperCase()}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button variant="ghost" onClick={() => { setFilterDepartment(''); setFilterYear(''); setFilterSection(''); }}>Clear</Button>
                </div>
              </div>

              {loading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : (
              <div className="space-y-4">
                  {/* Group assignments by student */}
                  {(() => {
                    const classById = new Map<string, Class>();
                    classes.forEach(c => classById.set(String(c.id), c));
                    const grouped: Record<string, StudentClassAssignment[]> = studentAssignments.reduce((acc: Record<string, StudentClassAssignment[]>, assignment) => {
                      if (!acc[assignment.student_id]) acc[assignment.student_id] = [];
                      acc[assignment.student_id].push(assignment);
                      return acc;
                    }, {} as Record<string, StudentClassAssignment[]>);

                    const entries = Object.entries(grouped).filter(([studentId, assignments]) => {
                      // If no filters selected, include all
                      if (!filterDepartment && !filterYear && !filterSection) return true;
                      // If any assignment matches the filters, include student
                      const anyMatch = assignments.some(a => {
                        const cls = classById.get(String(a.class_id));
                        if (!cls) return false;
                        if (filterDepartment && String(cls.department) !== String(filterDepartment)) return false;
                        if (filterYear && String(cls.year) !== String(filterYear)) return false;
                        if (filterSection) {
                          const sec = (cls.section ?? '').toString();
                          const normalized = sec.length > 1 ? sec.charAt(0).toUpperCase() : sec.toUpperCase();
                          if (normalized !== String(filterSection)) return false;
                        }
                        return true;
                      });

                      if (anyMatch) return true;

                      // If student has no assignments, fallback to profile.year match
                      const studentProfile = students.find(s => s.id === studentId);
                      if (!assignments || assignments.length === 0) {
                        if (filterYear && studentProfile?.year && String(studentProfile.year) === String(filterYear)) return true;
                      }
                      return false;
                    });

                    return entries.map(([studentId, assignments]) => {
                      const student = assignments[0];
                      return (
                        <div key={studentId} className="border rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="font-semibold text-foreground">{student.student_name}</h3>
                            <Badge variant="outline">{assignments.length} class{assignments.length > 1 ? 'es' : ''}</Badge>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {assignments.map((assignment) => (
                              <div key={assignment.id} className="flex items-center gap-2 bg-secondary/50 rounded-md px-3 py-1">
                                <Badge variant="secondary">{assignment.class_name}</Badge>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeStudentFromClass(assignment.id)}
                                  className="h-6 w-6 p-0 hover:bg-destructive/20"
                                >
                                  <Trash2 className="w-3 h-3 text-destructive" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    });
                  })()}
                {studentAssignments.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">
                    No student assignments yet.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default TeacherStudentManagement;
