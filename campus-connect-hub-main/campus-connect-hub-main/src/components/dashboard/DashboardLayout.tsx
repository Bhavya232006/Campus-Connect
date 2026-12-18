import { ReactNode, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  GraduationCap,
  LayoutDashboard,
  User,
  Bell,
  Calendar,
  FileText,
  BarChart3,
  MessageSquare,
  Settings,
  LogOut,
  Menu,
  X,
  CalendarCheck,
  Award,
  CreditCard,
  BookOpen,
  HelpCircle,
  Package,
  Video,
  Users,
} from 'lucide-react';

interface DashboardLayoutProps {
  children: ReactNode;
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  const { profile, role, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // Role-specific navigation items
  const getNavItems = () => {
    const commonItems = [
      { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
      { icon: User, label: 'Profile', path: '/dashboard/profile' },
      { icon: Bell, label: 'Announcements', path: '/dashboard/announcements' },
      { icon: Calendar, label: 'Timetable', path: '/dashboard/timetable' },
    ];

    const roleItems: Record<string, typeof commonItems> = {
      student: [
        ...commonItems,
        { icon: CalendarCheck, label: 'Attendance', path: '/dashboard/attendance' },
        { icon: FileText, label: 'Notes & Materials', path: '/dashboard/notes' },
        { icon: BarChart3, label: 'Results', path: '/dashboard/results' },
        { icon: BookOpen, label: 'Assignments', path: '/dashboard/assignments' },
        { icon: BookOpen, label: 'Library', path: '/dashboard/library' },
        { icon: Award, label: 'Achievements', path: '/dashboard/achievements' },
        { icon: CreditCard, label: 'Fee Payment', path: '/dashboard/student-fees' },
        { icon: MessageSquare, label: 'Messages', path: '/dashboard/messages' },
        { icon: HelpCircle, label: 'Support', path: '/dashboard/support' },
        { icon: Package, label: 'Lost & Found', path: '/dashboard/lost-found' },
        { icon: Video, label: 'Online Classes', path: '/dashboard/classes' },
        // Add Events accessible to students
        { icon: Award, label: 'Events', path: '/dashboard/events' },
      ],
      teacher: [
        ...commonItems,
        { icon: CalendarCheck, label: 'Attendance', path: '/dashboard/attendance' },
        { icon: FileText, label: 'Upload Notes', path: '/dashboard/notes' },
        { icon: BarChart3, label: 'Manage Results', path: '/dashboard/results' },
        { icon: BookOpen, label: 'Assignments', path: '/dashboard/assignments' },
        { icon: BookOpen, label: 'Library', path: '/dashboard/library' },
        { icon: Users, label: 'Students', path: '/dashboard/students' },
        { icon: Users, label: 'User Management', path: '/dashboard/users' },
        { icon: MessageSquare, label: 'Messages', path: '/dashboard/messages' },
        { icon: HelpCircle, label: 'Leave Application', path: '/dashboard/leave' },
        { icon: Video, label: 'Online Classes', path: '/dashboard/classes' },
        // Add Events for teachers
        { icon: Award, label: 'Events', path: '/dashboard/events' },
      ],
      admin: [
        ...commonItems,
        { icon: Users, label: 'User Management', path: '/dashboard/users' },
        { icon: BookOpen, label: 'Classes & Subjects', path: '/dashboard/classes-subjects' },
        { icon: CalendarCheck, label: 'Attendance Reports', path: '/dashboard/attendance' },
        { icon: BarChart3, label: 'Analytics', path: '/dashboard/analytics' },
        { icon: CreditCard, label: 'Finance', path: '/dashboard/finance' },
        { icon: Award, label: 'Events', path: '/dashboard/events' },
        { icon: BookOpen, label: 'Library', path: '/dashboard/library' },
        { icon: HelpCircle, label: 'Grievances', path: '/dashboard/grievances' },
        { icon: Package, label: 'Lost & Found', path: '/dashboard/lost-found' },
        { icon: Settings, label: 'Settings', path: '/dashboard/settings' },
      ],
      parent: [
        ...commonItems,
        { icon: CalendarCheck, label: 'Attendance', path: '/dashboard/attendance' },
        { icon: BarChart3, label: 'Performance', path: '/dashboard/performance' },
        { icon: CreditCard, label: 'Fee Payment', path: '/dashboard/fees' },
        { icon: MessageSquare, label: 'Messages', path: '/dashboard/messages' },
        { icon: HelpCircle, label: 'Support', path: '/dashboard/support' },
      ],
    };

    return roleItems[role || 'student'] || commonItems;
  };

  const navItems = getNavItems();

  const getRoleLabel = () => {
    const labels: Record<string, string> = {
      student: 'Student Portal',
      teacher: 'Teacher Portal',
      admin: 'Admin Portal',
      parent: 'Parent Portal',
    };
    return labels[role || 'student'] || 'Dashboard';
  };

  const getRoleColor = () => {
    const colors: Record<string, string> = {
      student: 'bg-primary',
      teacher: 'bg-accent',
      admin: 'bg-warning',
      parent: 'bg-success',
    };
    return colors[role || 'student'] || 'bg-primary';
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-card border-b border-border z-50 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-display font-bold text-lg">Campus Connect</span>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-lg hover:bg-secondary"
        >
          {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-64 bg-card border-r border-border z-40 transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center gap-2 px-4 border-b border-border">
          <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <span className="font-display font-bold text-lg block leading-tight">Campus Connect</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${getRoleColor()} text-primary-foreground`}>
              {getRoleLabel()}
            </span>
          </div>
        </div>

        {/* User info */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                <User className="w-5 h-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground truncate">{profile?.full_name || 'User'}</p>
              <p className="text-sm text-muted-foreground truncate">{profile?.email}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-200px)]">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sign out */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border bg-card">
          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-destructive"
            onClick={handleSignOut}
          >
            <LogOut className="w-5 h-5 mr-3" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-foreground/20 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="lg:ml-64 pt-16 lg:pt-0 min-h-screen">
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;
