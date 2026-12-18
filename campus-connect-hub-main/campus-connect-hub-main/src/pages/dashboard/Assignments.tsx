import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Plus, Calendar, Upload, CheckCircle2, Clock, AlertCircle, FileText } from 'lucide-react';
import { format, isPast, isToday } from 'date-fns';
import { toast } from 'sonner';
import { getTable } from '@/lib/api';

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  due_date: string;
  max_marks: number;
  file_url: string | null;
  created_at: string;
  subject: { name: string; code: string };
  submission?: { submitted_at: string; marks: number | null };
  submissions?: Array<{
    id: string;
    student_id: string;
    student_name: string;
    file_url: string;
    submitted_at: string;
    marks: number | null;
  }>;
}

interface Student {
  id: string;
  full_name: string;
  student_id: string;
}

const Assignments = () => {
  const { user, role } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [submissionsDialogOpen, setSubmissionsDialogOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [gradingSubmission, setGradingSubmission] = useState<{ id: string; marks: string } | null>(null);
  const [newAssignment, setNewAssignment] = useState({
    title: '',
    description: '',
    subject_id: '',
    due_date: '',
    max_marks: '100',
    file_url: '',
    file: null as File | null,
  });

  useEffect(() => {
    fetchData();
  }, [role]);

  // Load students when dialog opens
  useEffect(() => {
    if (dialogOpen) {
      loadStudents();
    }
  }, [dialogOpen]);

  const fetchData = async () => {
    let assignmentsQuery = supabase
      .from('assignments')
      .select('*, subject:subjects(name, code)')
      .order('due_date', { ascending: true });

    let subjectsQuery = supabase.from('subjects').select('*');

    // Filter assignments based on role
    if (role === 'teacher') {
      // Get subjects taught by this teacher
      const { data: teacherSubjects } = await supabase
        .from('teacher_classes')
        .select('subject_id')
        .eq('teacher_id', user?.id);

      if (teacherSubjects && teacherSubjects.length > 0) {
        const subjectIds = teacherSubjects.map(tc => tc.subject_id);
        assignmentsQuery = assignmentsQuery.in('subject_id', subjectIds);
        subjectsQuery = subjectsQuery.in('id', subjectIds);
      } else {
        // No subjects taught, show empty
        setAssignments([]);
        setSubjects([]);
        setLoading(false);
        return;
      }
    } else if (role === 'admin') {
      // Admins can see all assignments and subjects
      // subjectsQuery remains as is (all subjects)
    } else if (role === 'student') {
      // Get subjects enrolled by this student
      const { data: studentSubjects } = await supabase
        .from('student_classes')
        .select('subject_id')
        .eq('student_id', user?.id);

      if (studentSubjects && studentSubjects.length > 0) {
        const subjectIds = studentSubjects.map(sc => sc.subject_id);
        assignmentsQuery = assignmentsQuery.in('subject_id', subjectIds);
      } else {
        // No subjects enrolled, show empty
        setAssignments([]);
        setSubjects([]);
        setLoading(false);
        return;
      }
    }

    const [assignmentsRes, subjectsRes] = await Promise.all([
      assignmentsQuery,
      subjectsQuery,
    ]);

    if (!assignmentsRes.error && assignmentsRes.data) {
      if (role === 'student') {
        // Fetch submissions for student
        const assignmentIds = assignmentsRes.data.map(a => a.id);
        const { data: submissions } = await supabase
          .from('assignment_submissions')
          .select('assignment_id, submitted_at, marks')
          .eq('student_id', user?.id)
          .in('assignment_id', assignmentIds);

        const assignmentsWithSubmissions = assignmentsRes.data.map(assignment => ({
          ...assignment,
          submission: submissions?.find(s => s.assignment_id === assignment.id),
        }));
        setAssignments(assignmentsWithSubmissions as unknown as Assignment[]);
      } else if (role === 'teacher') {
        // Fetch all submissions for teacher's assignments
        const assignmentIds = assignmentsRes.data.map(a => a.id);
        const { data: allSubmissions } = await supabase
          .from('assignment_submissions')
          .select(`
            id,
            assignment_id,
            student_id,
            file_url,
            submitted_at,
            marks,
            profiles!inner(email, full_name)
          `)
          .in('assignment_id', assignmentIds);

        const assignmentsWithSubmissions = assignmentsRes.data.map(assignment => {
          const assignmentSubmissions = allSubmissions?.filter(s => s.assignment_id === assignment.id) || [];
          const submissionsWithNames = assignmentSubmissions.map(sub => ({
            id: sub.id,
            student_id: sub.student_id,
            student_name: sub.profiles?.full_name || sub.profiles?.email || 'Unknown Student',
            file_url: sub.file_url,
            submitted_at: sub.submitted_at,
            marks: sub.marks,
          }));

          return {
            ...assignment,
            submissions: submissionsWithNames,
          };
        });
        setAssignments(assignmentsWithSubmissions as unknown as Assignment[]);
      } else {
        setAssignments(assignmentsRes.data as unknown as Assignment[]);
      }
    }
    if (!subjectsRes.error && subjectsRes.data) {
      setSubjects(subjectsRes.data);
    }
    setLoading(false);
  };

  // Lazy load students only when dialog opens
  const loadStudents = async () => {
    if (students.length > 0) return; // Already loaded

    setLoadingStudents(true);
    try {
      if (role === 'admin') {
        // Admins can see all students
        const { data: studentsData, error } = await getTable('profiles', { role: 'student' });

        if (error) throw new Error(error.message || 'Failed to load students');
        if (studentsData) setStudents(studentsData);
      } else if (role === 'teacher') {
        // Teachers can only see students from their assigned classes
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
            // Get unique department, year, section combinations
            const deptYearSections = classesData.map((cls: any) => ({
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

  const createAssignment = async () => {
    if (!newAssignment.title || !newAssignment.subject_id || !newAssignment.due_date) {
      toast.error('Please fill all required fields');
      return;
    }

    const { error } = await supabase.from('assignments').insert({
      title: newAssignment.title,
      description: newAssignment.description || null,
      subject_id: newAssignment.subject_id,
      due_date: new Date(newAssignment.due_date).toISOString(),
      max_marks: parseFloat(newAssignment.max_marks),
      file_url: newAssignment.file_url || null,
      created_by: user?.id,
    });

    if (error) {
      toast.error('Failed to create assignment');
    } else {
      toast.success('Assignment created successfully');
      setDialogOpen(false);
      setNewAssignment({
        title: '',
        description: '',
        subject_id: '',
        due_date: '',
        max_marks: '100',
        file_url: '',
        file: null,
      });
      fetchData();
    }
  };

  const submitAssignment = async () => {
    if (!selectedAssignment || !submissionUrl) {
      toast.error('Please provide submission URL');
      return;
    }

    const { error } = await supabase.from('assignment_submissions').insert({
      assignment_id: selectedAssignment.id,
      student_id: user?.id,
      file_url: submissionUrl,
    });

    if (error) {
      if (error.code === '23505') {
        toast.error('You have already submitted this assignment');
      } else {
        toast.error('Failed to submit assignment');
      }
    } else {
      toast.success('Assignment submitted successfully');
      setSubmitDialogOpen(false);
      setSubmissionUrl('');
      setSelectedAssignment(null);
      fetchData();
    }
  };

  const gradeSubmission = async () => {
    if (!gradingSubmission) return;

    const marks = parseFloat(gradingSubmission.marks);
    if (isNaN(marks) || marks < 0) {
      toast.error('Please enter valid marks');
      return;
    }

    const { error } = await supabase
      .from('assignment_submissions')
      .update({
        marks: marks,
        graded_by: user?.id,
      })
      .eq('id', gradingSubmission.id);

    if (error) {
      toast.error('Failed to grade submission');
    } else {
      toast.success('Submission graded successfully');
      setGradingSubmission(null);
      fetchData();
    }
  };

  const viewSubmissions = (assignment: Assignment) => {
    setSelectedAssignment(assignment);
    setSubmissionsDialogOpen(true);
  };

  const getStatusBadge = (assignment: Assignment) => {
    if (assignment.submission) {
      if (assignment.submission.marks !== null) {
        return { label: 'Graded', class: 'bg-success/10 text-success' };
      }
      return { label: 'Submitted', class: 'bg-primary/10 text-primary' };
    }
    const dueDate = new Date(assignment.due_date);
    if (isPast(dueDate) && !isToday(dueDate)) {
      return { label: 'Overdue', class: 'bg-destructive/10 text-destructive' };
    }
    if (isToday(dueDate)) {
      return { label: 'Due Today', class: 'bg-warning/10 text-warning' };
    }
    return { label: 'Pending', class: 'bg-muted text-muted-foreground' };
  };

  const getStatusIcon = (assignment: Assignment) => {
    if (assignment.submission) {
      return <CheckCircle2 className="w-5 h-5 text-success" />;
    }
    const dueDate = new Date(assignment.due_date);
    if (isPast(dueDate) && !isToday(dueDate)) {
      return <AlertCircle className="w-5 h-5 text-destructive" />;
    }
    return <Clock className="w-5 h-5 text-warning" />;
  };

  const canCreate = role === 'teacher' || role === 'admin';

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Assignments</h1>
          <p className="text-muted-foreground">
            {role === 'student' ? 'View and submit assignments' : 'Manage assignments'}
          </p>
        </div>
        {canCreate && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Create Assignment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Assignment</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Title</label>
                  <Input
                    value={newAssignment.title}
                    onChange={(e) => setNewAssignment(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Assignment title"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Description</label>
                  <Textarea
                    value={newAssignment.description}
                    onChange={(e) => setNewAssignment(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Assignment description"
                    rows={3}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Subject</label>
                  <Select
                    value={newAssignment.subject_id}
                    onValueChange={(value) => setNewAssignment(prev => ({ ...prev, subject_id: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects.map((subject) => (
                        <SelectItem key={subject.id} value={subject.id}>
                          {subject.name} ({subject.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground">Due Date</label>
                    <Input
                      type="datetime-local"
                      value={newAssignment.due_date}
                      onChange={(e) => setNewAssignment(prev => ({ ...prev, due_date: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Max Marks</label>
                    <Input
                      type="number"
                      value={newAssignment.max_marks}
                      onChange={(e) => setNewAssignment(prev => ({ ...prev, max_marks: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Attachment URL (optional)</label>
                  <Input
                    value={newAssignment.file_url}
                    onChange={(e) => setNewAssignment(prev => ({ ...prev, file_url: e.target.value }))}
                    placeholder="https://example.com/assignment.pdf"
                  />
                </div>
                <Button onClick={createAssignment} className="w-full">
                  Create Assignment
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Assignments List */}
      {assignments.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="p-8 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No assignments found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {assignments.map((assignment) => {
            const status = getStatusBadge(assignment);
            return (
              <Card key={assignment.id} className="shadow-card hover:shadow-elevated transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      {getStatusIcon(assignment)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <div>
                          <h3 className="font-semibold text-lg text-foreground">{assignment.title}</h3>
                          <Badge variant="outline" className="mt-1">
                            {assignment.subject.name}
                          </Badge>
                        </div>
                        <Badge className={status.class}>{status.label}</Badge>
                      </div>
                      {assignment.description && (
                        <p className="text-muted-foreground mb-3">{assignment.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>Due: {format(new Date(assignment.due_date), 'MMM d, yyyy h:mm a')}</span>
                        </div>
                        <span>Max Marks: {assignment.max_marks}</span>
                        {assignment.submission?.marks !== null && assignment.submission?.marks !== undefined && (
                          <span className="text-success font-medium">
                            Score: {assignment.submission.marks}/{assignment.max_marks}
                          </span>
                        )}
                      </div>
                    </div>
                    {role === 'student' && !assignment.submission && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedAssignment(assignment);
                          setSubmitDialogOpen(true);
                        }}
                      >
                        <Upload className="w-4 h-4 mr-1" />
                        Submit
                      </Button>
                    )}
                    {role === 'teacher' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => viewSubmissions(assignment)}
                      >
                        View Submissions ({assignment.submissions?.length || 0})
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Submit Dialog */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Assignment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Submitting: <span className="font-medium text-foreground">{selectedAssignment?.title}</span>
            </p>
            <div>
              <label className="text-sm font-medium text-foreground">Submission URL</label>
              <Input
                value={submissionUrl}
                onChange={(e) => setSubmissionUrl(e.target.value)}
                placeholder="https://drive.google.com/file/..."
              />
              <p className="text-xs text-muted-foreground mt-1">
                Upload your file to Google Drive or another cloud service and paste the link here
              </p>
            </div>
            <Button onClick={submitAssignment} className="w-full">
              Submit Assignment
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Submissions Dialog */}
      <Dialog open={submissionsDialogOpen} onOpenChange={setSubmissionsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assignment Submissions</DialogTitle>
            <p className="text-sm text-muted-foreground">
              {selectedAssignment?.title} - {selectedAssignment?.subject.name}
            </p>
          </DialogHeader>
          <div className="space-y-4">
            {selectedAssignment?.submissions && selectedAssignment.submissions.length > 0 ? (
              <div className="space-y-3">
                {selectedAssignment.submissions.map((submission) => (
                  <div key={submission.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium text-foreground">{submission.student_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Submitted: {format(new Date(submission.submitted_at), 'MMM d, yyyy h:mm a')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {submission.marks !== null ? (
                          <Badge className="bg-success/10 text-success">
                            {submission.marks}/{selectedAssignment.max_marks}
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              placeholder="Marks"
                              className="w-20"
                              value={gradingSubmission?.id === submission.id ? gradingSubmission.marks : ''}
                              onChange={(e) => setGradingSubmission({ id: submission.id, marks: e.target.value })}
                            />
                            <Button
                              size="sm"
                              onClick={gradeSubmission}
                              disabled={!gradingSubmission || gradingSubmission.id !== submission.id}
                            >
                              Grade
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                    {submission.file_url && (
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-muted-foreground" />
                        <a
                          href={submission.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline text-sm"
                        >
                          View Submission
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-4">No submissions yet</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default Assignments;
