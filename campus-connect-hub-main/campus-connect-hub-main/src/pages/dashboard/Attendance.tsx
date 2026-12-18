import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Calendar, CheckCircle2, XCircle, Clock, AlertCircle, Users } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getCurrentDateIST, getISTDateOnlyString } from '@/lib/utils';
import { getTable, postTable } from '@/lib/api';

interface Subject {
  id: string;
  name: string;
  code: string;
  department: string;
  year: string;
}

interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
  subject?: { name: string; code: string };
  student_id?: string;
  subject_id?: string;
  marked_by?: string;
}

interface Student {
  id: string;
  full_name: string;
  student_id: string;
  email: string;
}

interface TeacherAssignment {
  id: string;
  teacher_email: string;
  class_name: string;
  subject_name: string;
  subject_code: string;
  class_id?: string;
  subject_id?: string;
}

interface TimetableEntry {
  id: string;
  class_id: number;
  subject_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room?: string;
  class_name: string;
  subject_name: string;
  teacher_name?: string;
}

interface StudentAttendance {
  student_id: string;
  full_name: string;
  student_id_display: string;
  total_classes: number;
  present_classes: number;
  attendance_percentage: number;
}

interface AdminAttendanceReport {
  id: string;
  date: string;
  status: string;
  studentName: string;
  studentId: string;
  subjectName: string;
  subjectCode: string;
}

const Attendance = () => {
  const { user, role } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState(getISTDateOnlyString());
  const maxDate = getISTDateOnlyString();
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceMarks, setAttendanceMarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [teacherEmail, setTeacherEmail] = useState('');
  const [selectedClassForTeacher, setSelectedClassForTeacher] = useState('');
  const [selectedSubjectForTeacher, setSelectedSubjectForTeacher] = useState('');
  const [classes, setClasses] = useState<{ id: string; name: string; department: string; year: string }[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<TeacherAssignment[]>([]);
  const [teachers, setTeachers] = useState<{ email: string }[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<StudentAttendance[]>([]);
  const [adminAttendanceReports, setAdminAttendanceReports] = useState<AdminAttendanceReport[]>([]);

  useEffect(() => {
    const init = async () => {
      try {
        // Load subjects for all roles
        const { data: subjData, error: subjError } = await getTable('subjects');
        if (subjError) throw new Error(subjError.message || 'Failed to load subjects');
        const subjectRows = (subjData || []).map((s: any) => ({
          ...s,
          id: String(s.id),
        })) as Subject[];
        setSubjects(subjectRows);

        // Load classes (for admin assignment UI and teacher attendance marking)
        let classRows: { id: string; name: string; department: string; year: string }[] = [];
        if (role === 'admin' || role === 'teacher') {
          const { data: classData, error: classError } = await getTable('classes');
          if (classError) throw new Error(classError.message || 'Failed to load classes');
          classRows = (classData || []).map((c: any) => ({
            ...c,
            id: String(c.id),
          }));
          setClasses(classRows);
        }

        // Load classes for admin assignment UI
        if (role === 'admin') {
          // Load teachers for assignment dropdown
          const [{ data: usersData, error: usersError }, { data: assignData, error: assignError }] = await Promise.all([
            getTable('users'),
            getTable('teacher_classes')
          ]);

          if (usersError) throw new Error(usersError.message || 'Failed to load users');
          if (assignError) throw new Error(assignError.message || 'Failed to load assignments');

          const teacherUsers = (usersData || []).filter((u: any) => u.role === 'teacher');
          setTeachers(teacherUsers.map((t: any) => ({ email: t.email })));

          const classMap = new Map<string, string>();
          classRows.forEach((c) => classMap.set(String(c.id), c.name));
          const subjectMap = new Map<string, string>();
          subjectRows.forEach((s) => subjectMap.set(String(s.id), s.name));

          setTeacherAssignments(
            (assignData || []).map((a: any) => ({
              id: String(a.id),
              teacher_email: a.teacher_email,
              class_name: classMap.get(String(a.class_id)) || 'Unknown',
              subject_name: subjectMap.get(String(a.subject_id)) || 'Unknown',
              subject_code: subjectRows.find((s) => String(s.id) === String(a.subject_id))?.code || 'Unknown',
              class_id: String(a.class_id),
              subject_id: String(a.subject_id),
            })),
          );

          const [{ data: attendanceData, error: attendanceError }, { data: profilesData, error: profilesError }] =
            await Promise.all([
              getTable('attendance'),
              getTable('profiles'),
            ]);

          if (attendanceError) throw new Error(attendanceError.message || 'Failed to load attendance reports');
          if (profilesError) throw new Error(profilesError.message || 'Failed to load student profiles');

          const profileMap = new Map<string, Student>();
          (profilesData || []).forEach((p: any) => profileMap.set(String(p.id), p as Student));

          setAdminAttendanceReports(
            (attendanceData || [])
              .map((record: any) => {
                const student = profileMap.get(String(record.student_id));
                const subject = subjectRows.find((s) => String(s.id) === String(record.subject_id));

                return {
                  id: String(record.id),
                  date: String(record.date),
                  status: String(record.status || 'unknown'),
                  studentName: student?.full_name || student?.email || 'Unknown Student',
                  studentId: student?.student_id || String(record.student_id || 'No ID'),
                  subjectName: subject?.name || 'Unknown Subject',
                  subjectCode: subject?.code || 'N/A',
                };
              })
              .sort((a, b) => b.date.localeCompare(a.date)),
          );
        }

        // Load teacher's assignments for teacher role
        if (role === 'teacher' && user?.email) {
          const [{ data: assignData, error: assignError }, { data: classData, error: classError }] = await Promise.all([
            getTable('teacher_classes', { teacher_email: user.email }),
            getTable('classes')
          ]);

          if (assignError) throw new Error(assignError.message || 'Failed to load teacher assignments');
          if (classError) throw new Error(classError.message || 'Failed to load classes');

          const classMap = new Map<string, string>();
          (classData || []).forEach((c: any) => classMap.set(String(c.id), c.name));
          const subjectMap = new Map<string, string>();
          subjectRows.forEach((s) => subjectMap.set(String(s.id), s.name));

          setTeacherAssignments(
            (assignData || []).map((a: any) => ({
              id: String(a.id),
              teacher_email: a.teacher_email,
              class_name: classMap.get(String(a.class_id)) || 'Unknown',
              subject_name: subjectMap.get(String(a.subject_id)) || 'Unknown',
              subject_code: subjectRows.find((s) => String(s.id) === String(a.subject_id))?.code || 'Unknown',
              class_id: String(a.class_id),
              subject_id: String(a.subject_id),
            })),
          );
        }

        // Student attendance history
        if (role === 'student' && user?.email) {
          const { data: attData, error: attError } = await getTable('attendance', { student_email: user.email });
          if (!attError && attData) setAttendance(attData as any);
        }
      } catch (err) {
        console.error('Error loading attendance data', err);
        toast.error('Failed to load attendance data');
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [role, user]);

  // Load students when teacher selects a class
  useEffect(() => {
    const loadStudents = async () => {
      if (role === 'teacher' && selectedClassForTeacher) {
        try {
          // Get student-class relationships
          const { data: studentClassesData, error: scError } = await getTable('student_classes', {
            class_id: selectedClassForTeacher
          });

          if (scError) {
            console.error('Error loading student classes:', scError);
            return;
          }

          if (studentClassesData && Array.isArray(studentClassesData) && studentClassesData.length > 0) {
            const studentIds = studentClassesData.map((sc: any) => sc.student_id);

            // Get student profiles
            const studentsData = await fetchProfilesByIds(studentIds);
            setStudents(studentsData);
          } else {
            setStudents([]);
          }
        } catch (err) {
          console.error('Error loading students:', err);
          toast.error('Failed to load students');
        }
      }
    };

    loadStudents();
  }, [role, selectedClassForTeacher]);

  // Load teacher's timetable
  useEffect(() => {
    const loadTimetable = async () => {
      if (role === 'teacher' && user?.id) {
        try {
          const response = await fetch(`/api/timetable/teacher/${user.id}`);
          if (response.ok) {
            const timetableData = await response.json();
            setTimetable(timetableData as TimetableEntry[]);
          }
        } catch (err) {
          console.error('Error loading timetable:', err);
        }
      }
    };

    loadTimetable();
  }, [role, user]);

  const fetchProfilesByIds = async (studentIds: string[]) => {
    if (!studentIds || studentIds.length === 0) return [];
    const { data: profilesData, error: profilesError } = await getTable('profiles');
    if (profilesError) {
      throw new Error(profilesError.message || 'Failed to load student profiles');
    }
    return (profilesData || []).filter((p: any) => studentIds.includes(String(p.id))) as Student[];
  };

  const markAttendance = async () => {
    if (!selectedClassForTeacher || !selectedSubjectForTeacher || !user?.email) {
      toast.error('Please select a class and subject first.');
      return;
    }

    const today = getISTDateOnlyString();
    if (selectedDate > today) {
      toast.error('Cannot mark attendance for a future date.');
      return;
    }

    if (Object.keys(attendanceMarks).length === 0) {
      toast.error('No attendance marks to save.');
      return;
    }

    try {
      setLoading(true);

      // Get students for the selected class
      const { data: studentClassesData, error: scError } = await getTable('student_classes', {
        class_id: selectedClassForTeacher
      });

      if (scError || !studentClassesData) {
        throw new Error('Failed to load students for the class');
      }

      const studentIds = (studentClassesData as any[]).map(sc => sc.student_id);

      // Get student profiles
      const students = await fetchProfilesByIds(studentIds);
      if (students.length === 0) {
        throw new Error('Failed to load student profiles');
      }

      // Save attendance for each student
      const attendancePromises = students.map(async (student) => {
        const status = attendanceMarks[student.id] || 'absent';
        return postTable('attendance', {
          student_id: student.id,
          subject_id: selectedSubjectForTeacher,
          date: selectedDate,
          status: status,
          marked_by: user?.id
        });
      });

      const results = await Promise.all(attendancePromises);

      // Check for errors
      const errors = results.filter(result => result.error);
      if (errors.length > 0) {
        throw new Error(`Failed to save attendance for ${errors.length} students`);
      }

      toast.success(`Attendance marked successfully for ${students.length} students!`);

      // Clear attendance marks
      setAttendanceMarks({});

      // Refresh attendance data
      const { data: attData } = await getTable('attendance', {
        subject_id: selectedSubjectForTeacher,
        date: selectedDate
      });
      if (attData) {
        // Update local attendance state if needed
        setAttendance(attData as any);
      }

    } catch (error: any) {
      console.error('Error marking attendance:', error);
      toast.error(error.message || 'Failed to mark attendance');
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'present':
        return <CheckCircle2 className="w-5 h-5 text-success" />;
      case 'absent':
        return <XCircle className="w-5 h-5 text-destructive" />;
      case 'late':
        return <Clock className="w-5 h-5 text-warning" />;
      default:
        return <AlertCircle className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      present: 'bg-success/10 text-success',
      absent: 'bg-destructive/10 text-destructive',
      late: 'bg-warning/10 text-warning',
      excused: 'bg-muted text-muted-foreground',
    };
    return variants[status] || 'bg-muted text-muted-foreground';
  };

  const formatAttendanceDate = (date: string) => {
    const parsedDate = new Date(date);
    return Number.isNaN(parsedDate.getTime()) ? date : format(parsedDate, 'MMM d, yyyy');
  };

  const calculateStats = () => {
    const total = attendance.length;
    const present = attendance.filter(a => a.status === 'present').length;
    const absent = attendance.filter(a => a.status === 'absent').length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
    return { total, present, absent, percentage };
  };

  const calculateStudentAttendance = async (classId: string, subjectId: string) => {
    try {
      // Get all students in the class
      const { data: studentClassesData, error: scError } = await getTable('student_classes', {
        class_id: classId
      });

      if (scError || !studentClassesData) {
        setStudentAttendance([]);
        return;
      }

      const studentIds = (studentClassesData as any[]).map(sc => sc.student_id);

      // Get student profiles
      const students = await fetchProfilesByIds(studentIds);

      if (!students || students.length === 0) {
        setStudentAttendance([]);
        return;
      }

      // Calculate attendance for each student - only include students with actual attendance records
      const attendancePromises = students.map(async (student) => {
        const { data: studentAttendanceData, error: attError } = await getTable('attendance', {
          student_id: student.id,
          subject_id: subjectId
        });

        if (attError || !studentAttendanceData || (studentAttendanceData as any[]).length === 0) {
          // Skip students with no attendance data - don't create fake data
          return null;
        }

        const attendanceRecords = studentAttendanceData as AttendanceRecord[];
        const totalClasses = attendanceRecords.length;
        const presentClasses = attendanceRecords.filter(record => record.status === 'present').length;
        const percentage = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 100) : 0;

        return {
          student_id: student.id,
          full_name: student.full_name || 'Unknown Student',
          student_id_display: student.student_id || 'No ID',
          total_classes: totalClasses,
          present_classes: presentClasses,
          attendance_percentage: percentage
        };
      });

      const attendanceResults = await Promise.all(attendancePromises);
      // Filter out null values (students with no attendance data)
      const validResults = attendanceResults.filter(result => result !== null) as StudentAttendance[];
      setStudentAttendance(validResults);
    } catch (err) {
      console.error('Error calculating student attendance:', err);
      setStudentAttendance([]);
    }
  };

  const stats = calculateStats();

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  // Student View
  if (role === 'student' || role === 'parent') {
    return (
      <DashboardLayout>
        <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Attendance</h1>
          <p className="text-muted-foreground">View your attendance records</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{stats.total}</p>
                  <p className="text-sm text-muted-foreground">Total Classes</p>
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
                  <p className="text-2xl font-bold text-foreground">{stats.present}</p>
                  <p className="text-sm text-muted-foreground">Present</p>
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
                  <p className="text-2xl font-bold text-foreground">{stats.absent}</p>
                  <p className="text-sm text-muted-foreground">Absent</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  stats.percentage >= 75 ? 'bg-success/10' : 'bg-warning/10'
                }`}>
                  <span className={`text-lg font-bold ${
                    stats.percentage >= 75 ? 'text-success' : 'text-warning'
                  }`}>%</span>
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{stats.percentage}%</p>
                  <p className="text-sm text-muted-foreground">Attendance</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Attendance Records */}
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Attendance History</CardTitle>
          </CardHeader>
          <CardContent>
            {attendance.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No attendance records found</p>
            ) : (
              <div className="space-y-3">
                {attendance.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-secondary/50"
                  >
                    <div className="flex items-center gap-4">
                      {getStatusIcon(record.status)}
                      <div>
                        <p className="font-medium text-foreground">
                          {record.subject?.name || 'Unknown Subject'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(record.date), 'MMMM d, yyyy')}
                        </p>
                      </div>
                    </div>
                    <Badge className={getStatusBadge(record.status)}>
                      {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        </div>
      </DashboardLayout>
    );
  }

  // Teacher/Admin View
  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {role === 'admin' ? 'Teacher Subject Allocation & Attendance Reports' : 'Attendance'}
          </h1>
          <p className="text-muted-foreground">
            {role === 'admin'
              ? 'Allocate subjects and classes to teachers using their email IDs, and view attendance reports.'
              : 'Mark or review attendance'}
          </p>
        </div>

        {role === 'teacher' && (
          <>
            {/* Teacher Attendance Marking */}
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Class-wise Attendance</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">
                      Select Class
                    </label>
                    <Select
                      value={selectedClassForTeacher}
                      onValueChange={(value) => {
                        setSelectedClassForTeacher(value);
                        setSelectedSubjectForTeacher(''); // Reset subject when class changes
                        setStudents([]); // Clear students when class changes
                        setStudentAttendance([]); // Clear attendance data
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from(new Set(teacherAssignments.map(a => a.class_id)))
                          .filter((classId): classId is string => Boolean(classId))
                          .map(classId => {
                            const assignment = teacherAssignments.find(a => a.class_id === classId);
                            return assignment ? (
                              <SelectItem key={classId} value={classId}>
                                {assignment.class_name}
                              </SelectItem>
                            ) : null;
                          })
                          .filter(Boolean)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">
                      Select Subject
                    </label>
                    <Select
                      value={selectedSubjectForTeacher}
                      onValueChange={(value) => {
                        setSelectedSubjectForTeacher(value);
                        if (selectedClassForTeacher) {
                          calculateStudentAttendance(selectedClassForTeacher, value);
                        }
                      }}
                      disabled={!selectedClassForTeacher}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {teacherAssignments
                          .filter(assignment => assignment.class_id === selectedClassForTeacher)
                          .filter((assignment) => Boolean(assignment.subject_id))
                          .map((assignment) => (
                            <SelectItem key={assignment.subject_id} value={String(assignment.subject_id)}>
                              {assignment.subject_name} ({assignment.subject_code})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">
                      Date
                    </label>
                    <input
                      type="date"
                      value={selectedDate}
                      max={maxDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      onClick={markAttendance}
                      disabled={loading || !selectedClassForTeacher || !selectedSubjectForTeacher || selectedDate > maxDate}
                      className="w-full"
                    >
                      {loading ? 'Saving...' : 'Save Attendance'}
                    </Button>
                  </div>
                </div>

                {students.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-foreground">Students in Class</h3>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          try {
                            // Re-fetch students for real-time data
                            const { data: studentClassesData, error: scError } = await getTable('student_classes', {
                              class_id: selectedClassForTeacher
                            });

                            if (scError) {
                              console.error('Error loading student classes:', scError);
                              return;
                            }

                            if (studentClassesData && Array.isArray(studentClassesData) && studentClassesData.length > 0) {
                              const studentIds = studentClassesData.map((sc: any) => sc.student_id);

                              // Get student profiles
                              const studentsData = await fetchProfilesByIds(studentIds);
                              setStudents(studentsData);

                              // Re-calculate attendance data
                              if (selectedSubjectForTeacher) {
                                calculateStudentAttendance(selectedClassForTeacher, selectedSubjectForTeacher);
                              }
                            } else {
                              setStudents([]);
                              setStudentAttendance([]);
                            }
                          } catch (err) {
                            console.error('Error refreshing students:', err);
                            toast.error('Failed to refresh students');
                          }
                        }}
                      >
                        Refresh Students
                      </Button>
                    </div>
                    <div className="grid gap-3">
                      {students.map((student) => {
                        const attendanceData = studentAttendance.find(sa => sa.student_id === student.id);
                        return (
                          <div
                            key={student.id}
                            className="flex items-center justify-between p-4 rounded-lg bg-secondary/50"
                          >
                            <div className="flex items-center gap-4">
                              <div>
                                <p className="font-medium text-foreground">
{student.full_name || student.email || 'Unknown Student'}
                                </p>
                                <p className="text-sm text-muted-foreground">
ID: {student.student_id || 'No ID'} | {student.email || 'No Email'}
                                </p>
                                {attendanceData && (
                                  <p className="text-xs text-muted-foreground">
                                    Attendance: {attendanceData.present_classes}/{attendanceData.total_classes} ({attendanceData.attendance_percentage}%)
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant={attendanceMarks[student.id] === 'present' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setAttendanceMarks(prev => ({ ...prev, [student.id]: 'present' }))}
                              >
                                Present
                              </Button>
                              <Button
                                variant={attendanceMarks[student.id] === 'absent' ? 'destructive' : 'outline'}
                                size="sm"
                                onClick={() => setAttendanceMarks(prev => ({ ...prev, [student.id]: 'absent' }))}
                              >
                                Absent
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {students.length === 0 && selectedClassForTeacher && (
                  <p className="text-muted-foreground text-center py-8">No students found for this class</p>
                )}
              </CardContent>
            </Card>

            {/* Attendance Overview for Teacher */}
            {selectedClassForTeacher && selectedSubjectForTeacher && (
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle>Class Attendance Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-foreground">{students.length}</p>
                      <p className="text-sm text-muted-foreground">Total Students</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-success">
                        {Object.values(attendanceMarks).filter(status => status === 'present').length}
                      </p>
                      <p className="text-sm text-muted-foreground">Present Today</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-destructive">
                        {Object.values(attendanceMarks).filter(status => status === 'absent').length}
                      </p>
                      <p className="text-sm text-muted-foreground">Absent Today</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-primary">
                        {students.length > 0
                          ? Math.round((Object.values(attendanceMarks).filter(status => status === 'present').length / students.length) * 100)
                          : 0}%
                      </p>
                      <p className="text-sm text-muted-foreground">Today's Attendance</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {role === 'admin' && (
          <>
            {/* Allocation Form */}
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Allocate Subject to Teacher</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">
                      Teacher
                    </label>
                    <select
                      value={teacherEmail}
                      onChange={(e) => setTeacherEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground"
                    >
                      <option value="">Select teacher</option>
                      {teachers.map((t) => (
                        <option key={t.email} value={String(t.email)}>
                          {t.email}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">
                      Class
                    </label>
                    <select
                      value={selectedClassForTeacher}
                      onChange={(e) => {
                        setSelectedClassForTeacher(e.target.value);
                        setSelectedSubjectForTeacher('');
                      }}
                      className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground"
                    >
                      <option value="">Select class</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={String(cls.id)}>
                          {cls.name} - {cls.department} ({cls.year})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-2 block">
                      Subject
                    </label>
                    <select
                      value={selectedSubjectForTeacher}
                      onChange={(e) => setSelectedSubjectForTeacher(e.target.value)}
                      className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground"
                      disabled={!selectedClassForTeacher}
                    >
                      <option value="">Select subject</option>
                      {subjects
                        .filter((s) => {
                          const selectedClass = classes.find((c) => c.id === selectedClassForTeacher);
                          return selectedClass && s.department === selectedClass.department && s.year === selectedClass.year;
                        })
                        .map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.name} ({s.code})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    onClick={async () => {
                      if (!teacherEmail || !selectedSubjectForTeacher || !selectedClassForTeacher) {
                        toast.error('Please fill teacher email, subject and class.');
                        return;
                      }
                      try {
                        const { error } = await postTable('teacher_classes', {
                          teacher_email: teacherEmail.toLowerCase().trim(),
                          subject_id: selectedSubjectForTeacher,
                          class_id: selectedClassForTeacher,
                        });
                        if (error) {
                          const msg = error.message?.toLowerCase?.() ?? '';
                          if (msg.includes('duplicate') || msg.includes('unique')) {
                            toast.error(
                              'This teacher is already allocated to this subject and class.',
                            );
                          } else {
                            throw new Error(error.message || 'Failed to allocate subject.');
                          }
                          return;
                        }
                        toast.success('Subject allocated to teacher successfully.');
                        setTeacherEmail('');
                        setSelectedClassForTeacher('');
                        setSelectedSubjectForTeacher('');
                        // reload assignments
                        const { data: assignData } = await getTable('teacher_classes');
                        const classMap = new Map<string, string>();
                        classes.forEach((c) => classMap.set(String(c.id), c.name));
                        const subjectMap = new Map<string, string>();
                        subjects.forEach((s) => subjectMap.set(String(s.id), s.name));
                        setTeacherAssignments(
                          (assignData || []).map((a: any) => ({
                            id: String(a.id),
                            teacher_email: a.teacher_email,
                            class_name: classMap.get(String(a.class_id)) || 'Unknown',
                            subject_name: subjectMap.get(String(a.subject_id)) || 'Unknown',
                            subject_code: subjects.find((s: any) => String(s.id) === String(a.subject_id))?.code || 'Unknown',
                          })),
                        );
                      } catch (err) {
                        console.error('Error allocating subject', err);
                        toast.error('Failed to allocate subject to teacher.');
                      }
                    }}
                  >
                    Allocate
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Attendance reports */}
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Attendance Reports</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : adminAttendanceReports.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    No attendance records found.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-muted-foreground">
                          <th className="py-3 pr-4 font-medium">Date</th>
                          <th className="py-3 pr-4 font-medium">Student</th>
                          <th className="py-3 pr-4 font-medium">Subject</th>
                          <th className="py-3 pr-4 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminAttendanceReports.map((record) => (
                          <tr key={record.id} className="border-b border-border/60">
                            <td className="py-3 pr-4 text-foreground">
                              {formatAttendanceDate(record.date)}
                            </td>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-foreground">{record.studentName}</p>
                              <p className="text-xs text-muted-foreground">{record.studentId}</p>
                            </td>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-foreground">{record.subjectName}</p>
                              <p className="text-xs text-muted-foreground">{record.subjectCode}</p>
                            </td>
                            <td className="py-3 pr-4">
                              <Badge className={getStatusBadge(record.status)}>
                                {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Existing allocations */}
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Current Teacher Allocations</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {teacherAssignments.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    No teacher allocations yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {teacherAssignments.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-secondary/50"
                      >
                        <div>
                          <p className="font-medium text-foreground">{a.subject_name}</p>
                          <p className="text-sm text-muted-foreground">{a.class_name}</p>
                        </div>
                        <Badge>{a.teacher_email}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Attendance;
