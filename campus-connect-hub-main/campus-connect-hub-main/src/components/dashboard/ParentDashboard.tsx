import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  CalendarCheck,
  BarChart3,
  CreditCard,
  Bell,
  MessageSquare,
  FileText,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigate } from 'react-router-dom';
import { getCurrentTimeIST } from '@/lib/utils';

const ParentDashboard = () => {
  const { profile, user } = useAuth();
  const navigate = useNavigate();

  // Fetch linked child info
  const { data: childInfo, isLoading: childLoading } = useQuery({
    queryKey: ['parent-child', profile?.parent_of],
    queryFn: async () => {
      if (!profile?.parent_of) return null;
      
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, department, year, student_code, student_id')
        .eq('id', profile.parent_of)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.parent_of,
  });

  // Fetch child's attendance
  const { data: attendanceData, isLoading: attendanceLoading } = useQuery({
    queryKey: ['parent-child-attendance', profile?.parent_of],
    queryFn: async () => {
      if (!profile?.parent_of) return null;
      
      const { data, error } = await supabase
        .from('attendance')
        .select('status, date')
        .eq('student_id', profile.parent_of);
      
      if (error) throw error;
      
      const total = data?.length || 0;
      const present = data?.filter(a => a.status === 'present').length || 0;
      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
      
      return { total, present, percentage };
    },
    enabled: !!profile?.parent_of,
  });

  // Fetch child's grades
  const { data: gradesData, isLoading: gradesLoading } = useQuery({
    queryKey: ['parent-child-grades', profile?.parent_of],
    queryFn: async () => {
      if (!profile?.parent_of) return null;
      
      const { data, error } = await supabase
        .from('grades')
        .select(`
          id,
          marks_obtained,
          max_marks,
          exam_name,
          exam_type,
          created_at,
          subjects (name)
        `)
        .eq('student_id', profile.parent_of)
        .order('created_at', { ascending: false })
        .limit(5);
      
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
      
      return { grades: data || [], overallGrade: grade, percentage };
    },
    enabled: !!profile?.parent_of,
  });

  // Fetch child's fees
  const { data: feesData, isLoading: feesLoading } = useQuery({
    queryKey: ['parent-child-fees', profile?.parent_of],
    queryFn: async () => {
      if (!profile?.parent_of) return null;
      
      const { data, error } = await supabase
        .from('fees')
        .select('amount, paid_amount, status, due_date, fee_type')
        .eq('student_id', profile.parent_of)
        .order('due_date', { ascending: true });
      
      if (error) throw error;
      
      const totalDue = data?.reduce((acc, f) => acc + (Number(f.amount) - Number(f.paid_amount)), 0) || 0;
      const pendingFees = data?.filter(f => f.status === 'pending') || [];
      
      return { totalDue, pendingFees, allFees: data || [] };
    },
    enabled: !!profile?.parent_of,
  });

  // Fetch announcements for parents
  const { data: announcementsData, isLoading: announcementsLoading } = useQuery({
    queryKey: ['parent-announcements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('announcements')
        .select('id, title, type, created_at')
        .contains('target_roles', ['parent'])
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return data || [];
    },
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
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

  if (!profile?.parent_of) {
    return (
      <div className="p-6">
        <div className="bg-card rounded-2xl p-8 border border-border text-center">
          <h1 className="font-display text-2xl font-bold text-foreground mb-4">
            Welcome to Parent Portal
          </h1>
          <p className="text-muted-foreground mb-4">
            Your account is not linked to any student yet. Please contact the administrator.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Welcome header */}
      <div className="bg-card rounded-2xl p-6 border border-border">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">
              Parent Portal 👨‍👩‍👧
            </h1>
            <p className="text-muted-foreground">
              Welcome, {profile?.full_name || 'Parent'}. Track your child's academic journey.
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="default" onClick={() => navigate('/dashboard/fees')}>
              Pay Fees
            </Button>
            <Button variant="outline" onClick={() => navigate('/dashboard/results')}>
              View Results
            </Button>
          </div>
        </div>
      </div>

      {/* Child Info Card */}
      {childLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : childInfo ? (
        <div className="bg-gradient-to-r from-primary/10 to-accent/10 rounded-2xl p-6 border border-primary/20">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full gradient-primary flex items-center justify-center text-primary-foreground font-bold text-xl">
              {childInfo.full_name?.charAt(0) || 'S'}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">{childInfo.full_name}</h2>
              <p className="text-muted-foreground">
                {childInfo.year || 'N/A'} • {childInfo.department || 'N/A'}
              </p>
              <p className="text-sm text-muted-foreground">
                Student Code: {childInfo.student_code || 'N/A'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-warning/10 rounded-2xl p-6 border border-warning/20 text-center">
          <p className="text-warning">Unable to load child information</p>
        </div>
      )}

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
              {gradesData?.overallGrade || 'N/A'}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Overall Grade</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          {gradesLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {gradesData?.grades?.length || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Exams Taken</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-warning/10 text-warning flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
          {feesLoading ? (
            <Skeleton className="h-8 w-20 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {formatCurrency(feesData?.totalDue || 0)}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Fee Due</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Grades */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Recent Grades</h2>
            <FileText className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {gradesLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))
            ) : gradesData?.grades && gradesData.grades.length > 0 ? (
              gradesData.grades.map((grade: any) => (
                <div
                  key={grade.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div>
                    <p className="font-medium text-foreground">{grade.subjects?.name || 'Unknown Subject'}</p>
                    <p className="text-sm text-muted-foreground">{grade.exam_name} • {getTimeAgo(grade.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-foreground">{grade.marks_obtained}/{grade.max_marks}</p>
                    <span className="text-sm px-2 py-0.5 rounded-full bg-success/10 text-success">
                      {Math.round((grade.marks_obtained / grade.max_marks) * 100)}%
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No grades available</p>
            )}
          </div>
          <Button variant="ghost" className="w-full mt-4" onClick={() => navigate('/dashboard/results')}>
            View All Results
          </Button>
        </div>

        {/* Announcements */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Important Updates</h2>
            <Bell className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {announcementsLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))
            ) : announcementsData && announcementsData.length > 0 ? (
              announcementsData.map((announcement: any) => (
                <div
                  key={announcement.id}
                  className="p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      announcement.type === 'urgent' ? 'bg-destructive/10 text-destructive' :
                      announcement.type === 'event' ? 'bg-primary/10 text-primary' :
                      'bg-warning/10 text-warning'
                    }`}>
                      {announcement.type}
                    </span>
                    <span className="text-xs text-muted-foreground">{getTimeAgo(announcement.created_at)}</span>
                  </div>
                  <p className="font-medium text-foreground">{announcement.title}</p>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No announcements</p>
            )}
          </div>
          <Button variant="ghost" className="w-full mt-4" onClick={() => navigate('/dashboard/announcements')}>
            View All Announcements
          </Button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: MessageSquare, label: 'Message Teacher', color: 'bg-primary/10 text-primary', path: '/dashboard' },
          { icon: CreditCard, label: 'Pay Fees', color: 'bg-success/10 text-success', path: '/dashboard/fees' },
          { icon: Clock, label: 'View Timetable', color: 'bg-accent/10 text-accent', path: '/dashboard/timetable' },
          { icon: Bell, label: 'Announcements', color: 'bg-warning/10 text-warning', path: '/dashboard/announcements' },
        ].map((action) => (
          <button
            key={action.label}
            onClick={() => navigate(action.path)}
            className="flex flex-col items-center gap-3 p-4 rounded-xl bg-card border border-border hover:shadow-card transition-all"
          >
            <div className={`w-12 h-12 rounded-xl ${action.color} flex items-center justify-center`}>
              <action.icon className="w-6 h-6" />
            </div>
            <span className="text-sm font-medium text-foreground">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default ParentDashboard;
