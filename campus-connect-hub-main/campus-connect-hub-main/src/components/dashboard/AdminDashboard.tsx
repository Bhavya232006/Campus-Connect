import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getTable } from '@/lib/api';
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Bell,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigate } from 'react-router-dom';
import { getCurrentTimeIST } from '@/lib/utils';

const AdminDashboard = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();

  // Fetch user counts by role
  const { data: userCounts, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-user-counts'],
    queryFn: async () => {
      const { data, error } = await getTable('users');

      if (error) throw new Error(error.message);

      const counts = {
        student: 0,
        teacher: 0,
        admin: 0,
        parent: 0,
        total: data?.length || 0,
      };

      data?.forEach((row: any) => {
        if (row.role in counts) {
          counts[row.role as keyof typeof counts]++;
        }
      });

      return counts;
    },
  });

  // Fetch fee collection stats
  const { data: feeStats, isLoading: feesLoading } = useQuery({
    queryKey: ['admin-fee-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fees')
        .select('amount, paid_amount, status');
      
      if (error) throw error;
      
      const totalDue = data?.reduce((acc, f) => acc + Number(f.amount), 0) || 0;
      const totalPaid = data?.reduce((acc, f) => acc + Number(f.paid_amount), 0) || 0;
      const pendingCount = data?.filter(f => f.status === 'pending').length || 0;
      
      return { totalDue, totalPaid, pendingCount };
    },
  });

  // Fetch recent announcements
  const { data: recentAnnouncements, isLoading: announcementsLoading } = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: async () => {
      const { data, error } = await getTable('announcements', { _sort: 'created_at', _order: 'desc', _limit: 5 });

      if (error) throw new Error(error.message);
      return data || [];
    },
  });

  // Fetch class stats
  const { data: classStats, isLoading: classesLoading } = useQuery({
    queryKey: ['admin-class-stats'],
    queryFn: async () => {
      const { data: classes, error } = await getTable('classes');

      if (error) throw new Error(error.message);

      const departments = [...new Set(classes?.map((c: any) => c.department) || [])];

      return {
        totalClasses: classes?.length || 0,
        departments: departments.length,
      };
    },
  });

  // Fetch pending allowed emails
  const { data: pendingEmails, isLoading: emailsLoading } = useQuery({
    queryKey: ['admin-pending-emails'],
    queryFn: async () => {
      const { data, error } = await getTable('allowed_emails', { is_used: false, _sort: 'created_at', _order: 'desc', _limit: 5 });

      if (error) throw new Error(error.message);
      return data || [];
    },
  });

  const formatCurrency = (amount: number) => {
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)}L`;
    } else if (amount >= 1000) {
      return `₹${(amount / 1000).toFixed(1)}K`;
    }
    return `₹${amount}`;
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
              Admin Dashboard 🎓
            </h1>
            <p className="text-muted-foreground">
              Welcome back, {profile?.full_name || 'Admin'}. Here's your campus overview.
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="default" onClick={() => navigate('/dashboard/users')}>
              Manage Users
            </Button>
            <Button variant="outline" onClick={() => navigate('/dashboard/announcements')}>
              Post Announcement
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
          {usersLoading ? (
            <Skeleton className="h-8 w-20 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {userCounts?.student || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Total Students</p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border hover:shadow-card transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
          {usersLoading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="font-display text-2xl font-bold text-foreground">
              {userCounts?.teacher || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Teachers</p>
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
              {classStats?.totalClasses || 0}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Total Classes</p>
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
              {formatCurrency(feeStats?.totalPaid || 0)}
            </p>
          )}
          <p className="text-sm text-muted-foreground">Fee Collected</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Pending Registrations */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Pending Registrations</h2>
            <UserPlus className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {emailsLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))
            ) : pendingEmails && pendingEmails.length > 0 ? (
              pendingEmails.map((email: any) => (
                <div
                  key={email.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div>
                    <p className="font-medium text-foreground">{email.email}</p>
                    <p className="text-xs text-muted-foreground">{getTimeAgo(email.created_at)}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full capitalize ${
                    email.role === 'admin' ? 'bg-destructive/10 text-destructive' :
                    email.role === 'teacher' ? 'bg-primary/10 text-primary' :
                    email.role === 'student' ? 'bg-success/10 text-success' :
                    'bg-accent/10 text-accent'
                  }`}>
                    {email.role}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No pending registrations</p>
            )}
          </div>
          <Button variant="ghost" className="w-full mt-4" onClick={() => navigate('/dashboard/users')}>
            Manage Allowed Emails
          </Button>
        </div>

        {/* Recent Announcements */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Recent Announcements</h2>
            <Bell className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {announcementsLoading ? (
              Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))
            ) : recentAnnouncements && recentAnnouncements.length > 0 ? (
              recentAnnouncements.map((announcement: any) => (
                <div
                  key={announcement.id}
                  className="p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-foreground">{announcement.title}</p>
                      <p className="text-sm text-muted-foreground">
                        By {announcement.profiles?.full_name || 'Unknown'} • {getTimeAgo(announcement.created_at)}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      announcement.type === 'urgent' ? 'bg-destructive/10 text-destructive' :
                      announcement.type === 'event' ? 'bg-primary/10 text-primary' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      {announcement.type}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-center py-4">No announcements yet</p>
            )}
          </div>
          <Button variant="ghost" className="w-full mt-4" onClick={() => navigate('/dashboard/announcements')}>
            View All Announcements
          </Button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-card rounded-2xl p-6 border border-border">
        <h2 className="font-display text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: UserPlus, label: 'Add Users', color: 'bg-primary/10 text-primary', path: '/dashboard/users' },
            { icon: BookOpen, label: 'Classes & Subjects', color: 'bg-accent/10 text-accent', path: '/dashboard/classes-subjects' },
            { icon: CreditCard, label: 'Finance Management', color: 'bg-success/10 text-success', path: '/dashboard/finance' },
            { icon: Bell, label: 'Announcements', color: 'bg-warning/10 text-warning', path: '/dashboard/announcements' },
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

export default AdminDashboard;
