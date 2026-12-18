import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, BookOpen, Users, TrendingUp, Award, Target, CheckCircle2, XCircle } from 'lucide-react';
import { getTable, postTable, putTable, deleteTable } from '@/lib/api';

interface Grade {
  id: number;
  student_id: string;
  subject_id: string;
  exam_type: string;
  exam_name: string;
  marks_obtained: number;
  max_marks: number;
  graded_by: string;
  created_at: string;
  student_name?: string;
  subject_name?: string;
}

interface Student {
  id: number;
  full_name: string;
  student_id: string;
  department?: string;
}

interface Subject {
  id: number;
  name: string;
  code: string;
}

interface Department {
  id: string;
  name: string;
}

const Results: React.FC = () => {
  const { user, role, profile } = useAuth();
  const isAdmin = role === 'admin';
  const isTeacher = role === 'teacher';
  const [grades, setGrades] = useState<Grade[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newGrade, setNewGrade] = useState({
    student_id: '',
    subject_id: '',
    department_id: '',
    exam_type: 'quiz',
    exam_name: '',
    marks_obtained: '',
    max_marks: '100',
  });

  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
  const [editForm, setEditForm] = useState({
    student_id: '',
    subject_id: '',
    department_id: '',
    exam_type: 'quiz',
    exam_name: '',
    marks_obtained: '',
    max_marks: '100',
  });

  useEffect(() => {
    fetchData();
    fetchSubjects();
    if (role === 'admin') {
      fetchDepartments();
    }
  }, []);

  // Load students when dialog opens
  useEffect(() => {
    if (addDialogOpen || editDialogOpen) {
      loadStudents();
    }
  }, [addDialogOpen, editDialogOpen]);

  // Debug dialog state
  useEffect(() => {
    console.log('Add dialog open state changed:', addDialogOpen);
  }, [addDialogOpen]);

  const fetchData = async () => {
    setLoading(true);
    try {
      let gradesData;

      if (role === 'student') {
        // Students can only see their own grades
        const { data: studentGrades, error: gradesError } = await getTable('grades', { student_id: profile?.id });

        if (gradesError) throw new Error(gradesError.message || 'Failed to load grades');

        gradesData = studentGrades;
      } else if (role === 'teacher') {
        // Teachers can only see grades for their subjects
        const { data: teacherSubjects, error: subjError } = await getTable('subjects', { teacher_id: user?.id });

        if (subjError) throw new Error(subjError.message || 'Failed to load teacher subjects');

        if (teacherSubjects && teacherSubjects.length > 0) {
          const subjectIds = teacherSubjects.map((s: any) => s.id);
          const { data: grades, error: gradesError } = await getTable('grades', { subject_id: subjectIds.join(',') });

          if (gradesError) throw new Error(gradesError.message || 'Failed to load grades');

          gradesData = grades;
        } else {
          setGrades([]);
          setLoading(false);
          return;
        }
      } else {
        const { data: grades, error: gradesError } = await getTable('grades');

        if (gradesError) throw new Error(gradesError.message || 'Failed to load grades');

        gradesData = grades;
      }

      // Get student and subject names
      const studentIds = [...new Set(gradesData?.map((g: any) => g.student_id) || [])];
      const subjectIds = [...new Set(gradesData?.map((g: any) => g.subject_id) || [])];

      const [studentsData, subjectsData] = await Promise.all([
        studentIds.length > 0 ? getTable('profiles', { id: studentIds.join(',') }) : { data: [] },
        subjectIds.length > 0 ? getTable('subjects', { id: subjectIds.join(',') }) : { data: [] }
      ]);

      const studentMap = new Map((studentsData.data || []).map((s: any) => [s.id, s.full_name]));
      const subjectMap = new Map((subjectsData.data || []).map((s: any) => [s.id, s.name]));

      const formattedGrades = (gradesData || []).map((grade: any) => ({
        ...grade,
        student_name: studentMap.get(grade.student_id) || 'Unknown',
        subject_name: subjectMap.get(grade.subject_id) || 'Unknown',
      }));

      setGrades(formattedGrades);
    } catch (error: any) {
      console.error('Error fetching grades:', error);
      toast.error(error.message || 'Failed to load grades');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubjects = async () => {
    try {
      const params: any = {};
      if (role === 'teacher') {
        params.teacher_id = user?.id;
      }

      const { data: subjectsData, error } = await getTable('subjects', params);

      if (error) throw new Error(error.message || 'Failed to load subjects');
      setSubjects(subjectsData || []);
    } catch (error: any) {
      console.error('Error fetching subjects:', error);
      toast.error(error.message || 'Failed to load subjects');
    }
  };

  const fetchDepartments = async () => {
    try {
      const { data: departmentsData, error } = await getTable('departments');

      if (error) throw new Error(error.message || 'Failed to load departments');
      setDepartments(departmentsData || []);
    } catch (error: any) {
      console.error('Error fetching departments:', error);
      toast.error(error.message || 'Failed to load departments');
    }
  };

  // Lazy load students only when dialog opens
  const loadStudents = async (departmentId?: string) => {
    setLoadingStudents(true);
    try {
      if (role === 'admin') {
        // Admins can see all students, optionally filtered by department
        const params: any = { role: 'student' };
        if (departmentId) {
          params.department = departmentId;
        }

        const { data: studentsData, error } = await getTable('profiles', params);

        if (error) throw new Error(error.message || 'Failed to load students');
        if (studentsData) setStudents(studentsData);
      } else if (role === 'teacher') {
        // Teachers can only see students from their assigned classes, optionally filtered by department
        console.log('Loading students for teacher:', user?.email);

        const { data: teacherClasses, error: tcError } = await getTable('teacher_classes', { teacher_email: user?.email });

        if (tcError) {
          console.error('Failed to load teacher classes:', tcError);
          throw new Error(tcError.message || 'Failed to load teacher classes');
        }

        console.log('Teacher classes:', teacherClasses);

        if (teacherClasses && teacherClasses.length > 0) {
          const classIds = teacherClasses.map((tc: any) => tc.class_id);
          console.log('Class IDs:', classIds);

          // Get class details to filter by department, year, section
          const { data: classesData, error: classesError } = await getTable('classes', { id: classIds.join(',') });

          if (classesError) {
            console.error('Failed to load class details:', classesError);
            throw new Error(classesError.message || 'Failed to load class details');
          }

          console.log('Classes data:', classesData);

          if (classesData && classesData.length > 0) {
            // Filter classes by department if specified
            let filteredClasses = classesData;
            if (departmentId) {
              filteredClasses = classesData.filter((cls: any) => cls.department === departmentId);
            }

            if (filteredClasses.length > 0) {
              // Get unique department, year, section combinations
              const deptYearSections = filteredClasses.map((cls: any) => ({
                department: cls.department,
                year: cls.year,
                section: cls.section
              }));

              // Remove duplicates
              const uniqueFilters = deptYearSections.filter((item, index, self) =>
                index === self.findIndex(t => t.department === item.department && t.year === item.year && t.section === item.section)
              );

              console.log('Unique filters:', uniqueFilters);

              // Get all classes that match these department/year/section combinations
              const allMatchingClasses = [];
              for (const filter of uniqueFilters) {
                const { data: matchingClasses, error: mcError } = await getTable('classes', {
                  department: filter.department,
                  year: filter.year,
                  section: filter.section
                });

                if (mcError) {
                  console.error('Failed to load matching classes:', mcError);
                  throw new Error(mcError.message || 'Failed to load matching classes');
                }

                if (matchingClasses) {
                  allMatchingClasses.push(...matchingClasses);
                }
              }

              console.log('All matching classes:', allMatchingClasses);

              const allClassIds = allMatchingClasses.map((cls: any) => cls.id);
              console.log('All class IDs:', allClassIds);

              const { data: studentClasses, error: scError } = await getTable('student_classes', { class_id: allClassIds.join(',') });

              if (scError) {
                console.error('Failed to load student classes:', scError);
                throw new Error(scError.message || 'Failed to load student classes');
              }

              console.log('Student classes:', studentClasses);

              if (studentClasses && studentClasses.length > 0) {
                const studentIds = studentClasses.map((sc: any) => sc.student_id);
                console.log('Student IDs:', studentIds);

                const { data: studentsData, error: studentsError } = await getTable('profiles', { id: studentIds.join(',') });

                if (studentsError) {
                  console.error('Failed to load student profiles:', studentsError);
                  throw new Error(studentsError.message || 'Failed to load student profiles');
                }

                console.log('Students data:', studentsData);

                if (studentsData) setStudents(studentsData);
              } else {
                console.log('No student classes found');
                setStudents([]);
              }
            } else {
              console.log('No classes found for selected department');
              setStudents([]);
            }
          } else {
            console.log('No classes found for teacher');
            setStudents([]);
          }
        } else {
          console.log('No teacher classes found');
          setStudents([]);
        }
      }
    } catch (error: any) {
      console.error('Error loading students:', error);
      toast.error(error.message || 'Failed to load students');
    } finally {
      setLoadingStudents(false);
    }
  };

  const addGrade = async () => {
    if (!newGrade.student_id || !newGrade.subject_id || !newGrade.exam_name || !newGrade.marks_obtained || (isAdmin && !newGrade.department_id)) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      const { error } = await postTable('grades', {
        student_id: newGrade.student_id,
        subject_id: newGrade.subject_id,
        exam_type: newGrade.exam_type,
        exam_name: newGrade.exam_name,
        marks_obtained: parseFloat(newGrade.marks_obtained),
        max_marks: parseFloat(newGrade.max_marks),
        graded_by: user?.id,
      });

      if (error) throw new Error(error.message || 'Failed to add grade');

      toast.success('Grade added successfully');
      setAddDialogOpen(false);
      setNewGrade({
        student_id: '',
        subject_id: '',
        department_id: '',
        exam_type: 'quiz',
        exam_name: '',
        marks_obtained: '',
        max_marks: '100',
      });
      fetchData();
    } catch (error: any) {
      console.error('Error adding grade:', error);
      toast.error(error.message || 'Failed to add grade');
    }
  };

  const deleteGrade = async (id: number) => {
    if (!confirm('Are you sure you want to delete this grade?')) return;

    try {
      const { error } = await deleteTable('grades', id.toString());

      if (error) throw new Error(error.message || 'Failed to delete grade');

      toast.success('Grade deleted successfully');
      fetchData();
    } catch (error: any) {
      console.error('Error deleting grade:', error);
      toast.error(error.message || 'Failed to delete grade');
    }
  };

  const openEdit = (grade: Grade) => {
    setEditingGrade(grade);
    setEditForm({
      student_id: grade.student_id.toString(),
      subject_id: grade.subject_id.toString(),
      department_id: '',
      exam_type: grade.exam_type,
      exam_name: grade.exam_name,
      marks_obtained: grade.marks_obtained.toString(),
      max_marks: grade.max_marks.toString(),
    });
    setEditDialogOpen(true);
  };

  const saveEdit = async () => {
    if (!editingGrade) return;

    try {
      const { error } = await putTable('grades', editingGrade.id.toString(), {
        student_id: editForm.student_id,
        subject_id: editForm.subject_id,
        exam_type: editForm.exam_type,
        exam_name: editForm.exam_name,
        marks_obtained: parseFloat(editForm.marks_obtained),
        max_marks: parseFloat(editForm.max_marks),
        graded_by: user?.id,
      });

      if (error) throw new Error(error.message || 'Failed to update grade');

      toast.success('Grade updated successfully');
      setEditDialogOpen(false);
      setEditingGrade(null);
      fetchData();
    } catch (error: any) {
      console.error('Error updating grade:', error);
      toast.error(error.message || 'Failed to update grade');
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Results Management</h1>
          <p className="text-muted-foreground">Manage student grades and results</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{grades.length}</p>
                  <p className="text-sm text-muted-foreground">Total Grades</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    {grades.filter(g => (g.marks_obtained / g.max_marks) * 100 >= 40).length}
                  </p>
                  <p className="text-sm text-muted-foreground">Passed</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                  <XCircle className="w-5 h-5 text-destructive" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    {grades.filter(g => (g.marks_obtained / g.max_marks) * 100 < 40).length}
                  </p>
                  <p className="text-sm text-muted-foreground">Failed</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                  <Target className="w-5 h-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    {grades.length > 0 ? Math.round(grades.reduce((acc, grade) => acc + (grade.marks_obtained / grade.max_marks), 0) / grades.length * 100) : 0}%
                  </p>
                  <p className="text-sm text-muted-foreground">Avg Score</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Edit Grade</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit_student" className="text-right">
                  Student
                </Label>
                <Select
                  value={editForm.student_id}
                  onValueChange={(value) => setEditForm({ ...editForm, student_id: value })}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((student) => (
                      <SelectItem key={student.id} value={student.id.toString()}>
                        {student.full_name} ({student.student_id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit_subject" className="text-right">
                  Subject
                </Label>
                <Select
                  value={editForm.subject_id}
                  onValueChange={(value) => setEditForm({ ...editForm, subject_id: value })}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id.toString()}>
                        {subject.name} ({subject.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit_exam_type" className="text-right">
                  Exam Type
                </Label>
                <Select
                  value={editForm.exam_type}
                  onValueChange={(value) => setEditForm({ ...editForm, exam_type: value })}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="midterm">Midterm</SelectItem>
                    <SelectItem value="final">Final</SelectItem>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit_exam_name" className="text-right">
                  Exam Name
                </Label>
                <Input
                  id="edit_exam_name"
                  value={editForm.exam_name}
                  onChange={(e) => setEditForm({ ...editForm, exam_name: e.target.value })}
                  className="col-span-3"
                  placeholder="e.g., Quiz 1, Midterm Exam"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit_marks_obtained" className="text-right">
                  Marks Obtained
                </Label>
                <Input
                  id="edit_marks_obtained"
                  type="number"
                  value={editForm.marks_obtained}
                  onChange={(e) => setEditForm({ ...editForm, marks_obtained: e.target.value })}
                  className="col-span-3"
                  placeholder="e.g., 85"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit_max_marks" className="text-right">
                  Max Marks
                </Label>
                <Input
                  id="edit_max_marks"
                  type="number"
                  value={editForm.max_marks}
                  onChange={(e) => setEditForm({ ...editForm, max_marks: e.target.value })}
                  className="col-span-3"
                  placeholder="e.g., 100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={saveEdit}>Save Changes</Button>
            </div>
          </DialogContent>
        </Dialog>

        {(role === 'teacher' || role === 'admin') && (
          <Button
            type="button"
            onClick={(e) => { console.log('Add Grade button clicked', { role, userId: user?.id }); e.preventDefault(); e.stopPropagation(); setAddDialogOpen(true); }}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Grade
          </Button>
        )}

        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add New Grade</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              {isAdmin && (
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="department" className="text-right">
                    Department
                  </Label>
                  <Select
                    value={newGrade.department_id}
                    onValueChange={(value) => {
                      setNewGrade({ ...newGrade, department_id: value, student_id: '' });
                      loadStudents(value);
                    }}
                  >
                    <SelectTrigger className="col-span-3">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((department) => (
                        <SelectItem key={department.id} value={department.id}>
                          {department.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="student" className="text-right">
                  Student
                </Label>
                <Select
                  value={newGrade.student_id}
                  onValueChange={(value) => setNewGrade({ ...newGrade, student_id: value })}
                  disabled={isAdmin ? !newGrade.department_id : loadingStudents}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder={isAdmin ? 'Select student' : 'Select student assigned to you'} />
                  </SelectTrigger>
                  <SelectContent>
                    {loadingStudents ? (
                      <SelectItem value="__loading_students" disabled>
                        Loading students...
                      </SelectItem>
                    ) : students.length === 0 ? (
                      <SelectItem value="__no_students" disabled>
                        {isAdmin ? 'No students found for selected department' : 'No students assigned to you'}
                      </SelectItem>
                    ) : (
                      students.map((student) => (
                        <SelectItem key={student.id} value={student.id.toString()}>
                          {student.full_name} ({student.student_id})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="subject" className="text-right">
                  Subject
                </Label>
                <Select
                  value={newGrade.subject_id}
                  onValueChange={(value) => setNewGrade({ ...newGrade, subject_id: value })}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id.toString()}>
                        {subject.name} ({subject.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="exam_type" className="text-right">
                  Exam Type
                </Label>
                <Select
                  value={newGrade.exam_type}
                  onValueChange={(value) => setNewGrade({ ...newGrade, exam_type: value })}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="midterm">Midterm</SelectItem>
                    <SelectItem value="final">Final</SelectItem>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="exam_name" className="text-right">
                  Exam Name
                </Label>
                <Input
                  id="exam_name"
                  value={newGrade.exam_name}
                  onChange={(e) => setNewGrade({ ...newGrade, exam_name: e.target.value })}
                  className="col-span-3"
                  placeholder="e.g., Quiz 1, Midterm Exam"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="marks_obtained" className="text-right">
                  Marks Obtained
                </Label>
                <Input
                  id="marks_obtained"
                  type="number"
                  value={newGrade.marks_obtained}
                  onChange={(e) => setNewGrade({ ...newGrade, marks_obtained: e.target.value })}
                  className="col-span-3"
                  placeholder="e.g., 85"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="max_marks" className="text-right">
                  Max Marks
                </Label>
                <Input
                  id="max_marks"
                  type="number"
                  value={newGrade.max_marks}
                  onChange={(e) => setNewGrade({ ...newGrade, max_marks: e.target.value })}
                  className="col-span-3"
                  placeholder="e.g., 100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={addGrade}>Add Grade</Button>
            </div>
          </DialogContent>
        </Dialog>

        <Card>
        <CardHeader>
          <CardTitle>Grades</CardTitle>
        </CardHeader>
        <CardContent>
          {grades.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No grades found. Add your first grade using the button above.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Exam Type</TableHead>
                  <TableHead>Exam Name</TableHead>
                  <TableHead>Marks</TableHead>
                  <TableHead>Percentage</TableHead>
                  {(role === 'teacher' || role === 'admin') && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {grades.map((grade) => (
                  <TableRow key={grade.id}>
                    <TableCell>{grade.student_name}</TableCell>
                    <TableCell>{grade.subject_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{grade.exam_type}</Badge>
                    </TableCell>
                    <TableCell>{grade.exam_name}</TableCell>
                    <TableCell>
                      {grade.marks_obtained}/{grade.max_marks}
                    </TableCell>
                    <TableCell>
                      {((grade.marks_obtained / grade.max_marks) * 100).toFixed(1)}%
                    </TableCell>
                    {(role === 'teacher' || role === 'admin') && (
                      <TableCell>
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={() => openEdit(grade)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => deleteGrade(grade.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      </div>
    </DashboardLayout>
  );
};

export default Results;
