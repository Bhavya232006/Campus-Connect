import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getTable } from '@/lib/api';
import {
  Users,
  CalendarCheck,
  FileText,
  Clock,
  BookOpen,
  Bell,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigate } from 'react-router-dom';
import { getTodayDayOfWeekIST, getCurrentTimeIST } from '@/lib/utils';

const TeacherDashboard = () => {
  const { profile, user } = useAuth();
  const navigate = useNavigate();

  // Fetch teacher's classes and students count
  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ['teacher-classes', user?.id],
    queryFn: async () => {
      const { data: teacherClasses, error } = await supabase
        .from('teacher_classes')
        .select('class_id, subject_id')
        .eq('teacher_id', user?.id);
      
      if (error) throw error;
      
      const classIds = [...new Set(teacherClasses?.map(tc => tc.class_id) || [])];
      
      // Get student count for those classes
      const { data: studentClasses } = await supabase
        .from('student_classes')
        .select('student_id')
        .in('class_id', classIds.length > 0 ? classIds : ['none']);
      
      const uniqueStudents = new Set(studentClasses?.map(sc => sc.student_id) || []);
      
      return {
        classCount: classIds.length,
        studentCount: uniqueStudents.size,
        subjectCount: teacherClasses?.length || 0,
      };
    },
    enabled: !!user?.id,
  });

  // Fetch pending submissions to grade
  const { data: submissionsData, isLoading: submissionsLoading } = useQuery({
    queryKey: ['teacher-submissions', user?.id],
    queryFn: async () => {
      const { data: submissions, error } = await supabase
        .from('assignment_submissions')
        .select(`
          id,
          submitted_at,
          marks,
          assignment_id,
          student_id,
          assignments (title),
          profiles!assignment_submissions_student_id_fkey (full_name)
        `)
        .is('marks', null)
        .order('submitted_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return submissions || [];
    },
    enabled: !!user?.id,
  });

  // Fetch today's timetable
  const { data: timetableData, isLoading: timetableLoading } = useQuery({
    queryKey: ['teacher-timetable', user?.email],
    queryFn: async () => {
      const dayOfWeek = getTodayDayOfWeekIST();
      if (!user?.email) return [];

      const { data, error } = await getTable('timetable/my-schedule', {
        email: user.email,
        role: 'teacher',
      });
      if (error) throw new Error(error.message || 'Failed to fetch timetable');
      const entries = (data || []) as any[];
      return entries
        .filter((entry) => Number(entry.day_of_week) === dayOfWeek)
        .map((entry) => ({
          id: entry.id,
          start_time: entry.start_time,
          end_time: entry.end_time,
          room: entry.room || entry.room_number || 'TBD',
          subject_name: entry.subject_name || entry.subjects?.name || 'Unknown Subject',
          class_name: entry.class_name || entry.classes?.name || 'Unknown Class',
          class_section: entry.class_section || entry.classes?.section || '',
        }));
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
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Welcome header */}
      <div className="bg-card rounded-2xl p-6 border border-border">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">
              Good morning, {profile?.full_name?.split(' ')[0] || 'Teacher'}! 👋
            </h1>
            <p className="text-muted-foreground">
              {timetableData && timetableData.length > 0 
                ? `You have ${timetableData.length} classes scheduled for today.`
                : 'No classes scheduled for today.'}
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="default" onClick={() => navigate('/dashboard/attendance')}>
              Mark Attendance
            </Button>
            <Button variant="outline" onClick={() => navigate('/dashboard/notes')}>
              Upload Notes
            </Button>
          </div>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          {classesLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {classesData?.studentCount || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Total Students</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
          {timetableLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {timetableData?.length || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Classes Today</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-warning/10 text-warning flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          {submissionsLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {submissionsData?.length || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Pending Reviews</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-success/10 text-success flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          {classesLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {classesData?.subjectCount || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Subjects Assigned</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Today's Schedule</h2>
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
                  <div className="w-14 h-14 rounded-xl gradient-accent flex flex-col items-center justify-center text-accent-foreground">
                    <span className="text-xs">{formatTime(cls.start_time).split(' ')[0]}</span>
                    <span className="text-xs">{formatTime(cls.start_time).split(' ')[1]}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{cls.subject_name || 'Unknown Subject'}</p>
                    <p className="text-sm text-muted-foreground">
                      {cls.class_name}{cls.class_section ? ` - ${cls.class_section}` : ''} • {cls.room || 'TBD'}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/attendance')}>
                    <CalendarCheck className="w-4 h-4" />
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No classes scheduled for today</p>
            )}
          </div>
        </div>

        {/* Recent Submissions */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Recent Submissions</h2>
            <FileText className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {submissionsLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))
            ) : submissionsData && submissionsData.length > 0 ? (
              submissionsData.map((submission: any) => (
                <div
                  key={submission.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div>
                    <p className="font-medium text-foreground">{submission.profiles?.full_name || 'Unknown Student'}</p>
                    <p className="text-sm text-muted-foreground">{submission.assignments?.title || 'Unknown Assignment'}</p>
                    <p className="text-xs text-muted-foreground">{getTimeAgo(submission.submitted_at)}</p>
                  </div>
                  <span className="text-sm px-3 py-1 rounded-full bg-warning/10 text-warning">
                    Pending
                  </span>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No pending submissions</p>
            )}
          </div>
          {submissionsData && submissionsData.length > 0 && (
            <Button variant="ghost" className="w-full mt-4" onClick={() => navigate('/dashboard/assignments')}>
              View All Submissions
            </Button>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-card rounded-2xl p-6 border border-border">
        <h2 className="font-display text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: CalendarCheck, label: 'Mark Attendance', color: 'bg-primary/10 text-primary', path: '/dashboard/attendance' },
            { icon: FileText, label: 'Upload Notes', color: 'bg-accent/10 text-accent', path: '/dashboard/notes' },
            { icon: BookOpen, label: 'Create Assignment', color: 'bg-warning/10 text-warning', path: '/dashboard/assignments' },
            { icon: Bell, label: 'Send Notification', color: 'bg-success/10 text-success', path: '/dashboard/announcements' },
          ].map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.path)}
              className="flex flex-col items-center gap-3 p-4 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
            >
              <div className={`w-12 h-12 rounded-xl ${action.color} flex items-center justify-center`}>
                <action.icon className="w-6 h-6" />
              </div>
              <span className="text-sm font-medium text-foreground">{action.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;
