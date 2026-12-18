import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getTable } from '@/lib/api';
import {
  CalendarCheck,
  FileText,
  BarChart3,
  Bell,
  BookOpen,
  Clock,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { getTodayDayOfWeekIST, getCurrentTimeIST, getISTDateString } from '@/lib/utils';

const StudentDashboard = () => {
  const { profile, user } = useAuth();

  // Fetch attendance stats
  const { data: attendanceData, isLoading: attendanceLoading } = useQuery({
    queryKey: ['student-attendance', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attendance')
        .select('status')
        .eq('student_id', user?.id);
      
      if (error) throw error;
      
      const total = data?.length || 0;
      const present = data?.filter(a => a.status === 'present').length || 0;
      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
      
      return { total, present, percentage };
    },
    enabled: !!user?.id,
  });

  // Fetch grades
  const { data: gradesData, isLoading: gradesLoading } = useQuery({
    queryKey: ['student-grades', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('grades')
        .select('marks_obtained, max_marks')
        .eq('student_id', user?.id);
      
      if (error) throw error;
      
      const totalMarks = data?.reduce((acc, g) => acc + g.marks_obtained, 0) || 0;
      const maxMarks = data?.reduce((acc, g) => acc + g.max_marks, 0) || 0;
      const percentage = maxMarks > 0 ? Math.round((totalMarks / maxMarks) * 100) : 0;
      
      let grade = 'N/A';
      if (percentage >= 90) grade = 'A+';
      else if (percentage >= 80) grade = 'A';
      else if (percentage >= 70) grade = 'B+';
      else if (percentage >= 60) grade = 'B';
      else if (percentage >= 50) grade = 'C';
      else if (percentage > 0) grade = 'D';
      
      return { percentage, grade, count: data?.length || 0 };
    },
    enabled: !!user?.id,
  });

  // Fetch pending assignments
  const { data: assignmentsData, isLoading: assignmentsLoading } = useQuery({
    queryKey: ['student-assignments', user?.id],
    queryFn: async () => {
      const { data: submissions } = await supabase
        .from('assignment_submissions')
        .select('assignment_id')
        .eq('student_id', user?.id);
      
      const submittedIds = submissions?.map(s => s.assignment_id) || [];
      
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select('id, title, due_date, subject_id')
        .gte('due_date', getISTDateString())
        .order('due_date', { ascending: true })
        .limit(5);
      
      if (error) throw error;
      
      const pending = assignments?.filter(a => !submittedIds.includes(a.id)) || [];
      return pending;
    },
    enabled: !!user?.id,
  });

  // Fetch announcements
  const { data: announcementsData, isLoading: announcementsLoading } = useQuery({
    queryKey: ['student-announcements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('announcements')
        .select('id, title, type, created_at')
        .contains('target_roles', ['student'])
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch today's timetable using server API which applies the same
  // student/teacher filtering used by the Timetable page.
  const { data: timetableData, isLoading: timetableLoading } = useQuery({
    queryKey: ['student-timetable', user?.email],
    queryFn: async () => {
      if (!user?.email) return [];
      const dayOfWeek = getTodayDayOfWeekIST();

      const { data, error } = await getTable('timetable/my-schedule', { email: user.email, role: String(user.role || 'student') });
      if (error) throw new Error(error.message || 'Failed to load timetable');
      const entries = (data || []).filter((e: any) => Number(e.day_of_week) === dayOfWeek);
      return entries;
    },
    enabled: !!user?.email,
  });

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = getCurrentTimeIST();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Welcome header */}
      <div className="bg-card rounded-2xl p-6 border border-border">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">
          Welcome back, {profile?.full_name?.split(' ')[0] || 'Student'}! 👋
        </h1>
        <p className="text-muted-foreground">
          Here's what's happening with your academics today.
        </p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-success/10 text-success flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
          {attendanceLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {attendanceData?.percentage || 0}%
            </p>
          )}
          <p className="text-sm text-muted-foreground">Attendance</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>
          {gradesLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {gradesData?.grade || 'N/A'}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Overall Grade</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-warning/10 text-warning flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          {assignmentsLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {assignmentsData?.length || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Pending Tasks</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
          </div>
          {announcementsLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {announcementsData?.length || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Announcements</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Today's classes */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Today's Classes</h2>
            <Clock className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {timetableLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))
            ) : timetableData && timetableData.length > 0 ? (
              timetableData.map((cls: any, index: number) => (
                <div
                  key={index}
                  className="flex items-center gap-4 p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center text-primary-foreground font-semibold text-sm">
                    {formatTime(cls.start_time).split(' ')[0]}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{cls.subject_name || cls.subjects?.name || 'Unknown Subject'}</p>
                    <p className="text-sm text-muted-foreground">
                      {(cls.room || cls.room_number) || 'TBD'} • {formatTime(cls.start_time)} - {formatTime(cls.end_time)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No classes scheduled for today</p>
            )}
          </div>
        </div>

        {/* Announcements */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Announcements</h2>
            <Bell className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {announcementsLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))
            ) : announcementsData && announcementsData.length > 0 ? (
              announcementsData.map((announcement: any) => (
                <div
                  key={announcement.id}
                  className="p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-foreground">{announcement.title}</p>
                      <p className="text-sm text-muted-foreground">{getTimeAgo(announcement.created_at)}</p>
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        announcement.type === 'exam'
                          ? 'bg-destructive/10 text-destructive'
                          : announcement.type === 'event'
                          ? 'bg-primary/10 text-primary'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {announcement.type}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No announcements</p>
            )}
          </div>
        </div>
      </div>

      {/* Pending assignments */}
      <div className="bg-card rounded-2xl p-6 border border-border">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-foreground">Pending Assignments</h2>
          <FileText className="w-5 h-5 text-muted-foreground" />
        </div>
        {assignmentsLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : assignmentsData && assignmentsData.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Assignment</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Due Date</th>
                </tr>
              </thead>
              <tbody>
                {assignmentsData.map((assignment: any) => (
                  <tr key={assignment.id} className="border-b border-border last:border-0">
                    <td className="py-3 px-4 font-medium text-foreground">{assignment.title}</td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {format(new Date(assignment.due_date), 'MMM d, yyyy')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground text-center py-4">No pending assignments</p>
        )}
      </div>
    </div>
  );
};

export default StudentDashboard;
