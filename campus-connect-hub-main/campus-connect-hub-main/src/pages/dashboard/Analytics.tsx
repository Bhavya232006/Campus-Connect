import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { getTable } from '@/lib/api';
import { getCurrentDateIST } from '@/lib/utils';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';
import { Users, BookOpen, Calendar, TrendingUp, Award, Clock, UserCheck, FileText, Target, CheckCircle, PlayCircle, AlertTriangle } from 'lucide-react';

interface AnalyticsData {
  userDistribution: { name: string; value: number; color: string }[];
  attendanceTrends: { date: string; present: number; absent: number; late: number }[];
  departmentStats: { department: string; students: number; teachers: number; subjects: number }[];
  monthlyActivity: { month: string; users: number; events: number; materials: number; notes: number }[];
  subjectPerformance: { subject: string; averageAttendance: number; assignments: number }[];
  activeEvents: { completed: number; ongoing: number; upcoming: number };
  pendingAssignments: number;
  attendancePercentage: number;
  totalNotes: number;
}

const Analytics = () => {
  const { user, role, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData>({
    userDistribution: [],
    attendanceTrends: [],
    departmentStats: [],
    monthlyActivity: [],
    subjectPerformance: [],
    activeEvents: { completed: 0, ongoing: 0, upcoming: 0 },
    pendingAssignments: 0,
    attendancePercentage: 0,
    totalNotes: 0
  });

  const loadAnalytics = useCallback(async () => {
    try {
      // Fetch all necessary data
      const [
        profilesRes,
        attendanceRes,
        classesRes,
        subjectsRes,
        teacherClassesRes,
        eventsRes,
        materialsRes,
        notesRes,
        assignmentsRes
      ] = await Promise.all([
        getTable('profiles'),
        getTable('attendance'),
        getTable('classes'),
        getTable('subjects'),
        getTable('teacher_classes'),
        getTable('events'),
        getTable('study_materials'),
        getTable('notes'),
        getTable('assignments')
      ]);

      const profiles = profilesRes.data || [];
      const attendance = attendanceRes.data || [];
      const classes = classesRes.data || [];
      const subjects = subjectsRes.data || [];
      const teacherClasses = teacherClassesRes.data || [];
      const events = eventsRes.data || [];
      const materials = materialsRes.data || [];
      const notes = notesRes.data || [];
      const assignments = assignmentsRes.data || [];

      // Filter data based on user role
      let filteredProfiles = profiles;
      let filteredAttendance = attendance;
      let filteredClasses = classes;
      let filteredSubjects = subjects;
      let filteredTeacherClasses = teacherClasses;
      let filteredEvents = events;
      let filteredMaterials = materials;
      let filteredNotes = notes;
      let filteredAssignments = assignments;

      if (role === 'student' && profile) {
        // Students see their own data and class data
        filteredAttendance = attendance.filter((a: any) => a.student_id === profile.id);
        filteredClasses = classes.filter((c: any) => c.id === profile.class_id);
        filteredSubjects = subjects.filter((s: any) =>
          classes.find((c: any) => c.id === profile.class_id)?.subject_ids?.includes(s.id)
        );
        filteredEvents = events.filter((e: any) => e.target_audience?.includes('student') || !e.target_audience);
        filteredMaterials = materials.filter((m: any) =>
          classes.find((c: any) => c.id === profile.class_id)?.subject_ids?.includes(m.subject_id)
        );
        filteredAssignments = assignments.filter((a: any) =>
          classes.find((c: any) => c.id === profile.class_id)?.subject_ids?.includes(a.subject_id)
        );
      } else if (role === 'teacher' && profile) {
        // Teachers see their assigned classes and subjects
        const teacherClassIds = teacherClasses.filter((tc: any) => tc.teacher_id === profile.id).map(tc => tc.class_id);
        filteredClasses = classes.filter((c: any) => teacherClassIds.includes(c.id));
        filteredSubjects = subjects.filter((s: any) =>
          teacherClasses.find((tc: any) => tc.teacher_id === profile.id)?.subject_id === s.id
        );
        filteredAttendance = attendance.filter((a: any) => teacherClassIds.includes(a.class_id));
        filteredEvents = events.filter((e: any) => e.created_by === profile.id || e.target_audience?.includes('teacher') || !e.target_audience);
        filteredMaterials = materials.filter((m: any) => m.uploaded_by === profile.id);
        filteredNotes = notes.filter((n: any) => n.created_by === profile.id);
        filteredAssignments = assignments.filter((a: any) => a.created_by === profile.id);
      } else if (role === 'parent' && profile) {
        // Parents see their children's data
        const childrenProfiles = profiles.filter((p: any) => p.parent_id === profile.id);
        const childrenIds = childrenProfiles.map(c => c.id);
        filteredAttendance = attendance.filter((a: any) => childrenIds.includes(a.student_id));
        filteredClasses = classes.filter((c: any) => childrenProfiles.some(cp => cp.class_id === c.id));
        filteredEvents = events.filter((e: any) => e.target_audience?.includes('parent') || !e.target_audience);
        filteredMaterials = materials.filter((m: any) =>
          childrenProfiles.some(cp => classes.find((c: any) => c.id === cp.class_id)?.subject_ids?.includes(m.subject_id))
        );
        filteredAssignments = assignments.filter((a: any) =>
          childrenProfiles.some(cp => classes.find((c: any) => c.id === cp.class_id)?.subject_ids?.includes(a.subject_id))
        );
      }
      // Admin sees all data (no filtering)

      // User Distribution by Role with different colors
      const roleCounts = filteredProfiles.reduce((acc: any, profile: any) => {
        const userRole = profile.role || 'student';
        acc[userRole] = (acc[userRole] || 0) + 1;
        return acc;
      }, {});

      const userDistribution = [
        { name: 'Students', value: roleCounts.student || 0, color: '#3b82f6' }, // Blue for students
        { name: 'Teachers', value: roleCounts.teacher || 0, color: '#10b981' }, // Green for teachers
        { name: 'Parents', value: roleCounts.parent || 0, color: '#f59e0b' }, // Yellow for parents
        { name: 'Admins', value: roleCounts.admin || 0, color: '#ef4444' } // Red for admins
      ];

      // Active Events calculation
      const now = new Date();
      const activeEvents = {
        completed: filteredEvents.filter((e: any) => new Date(e.end_date) < now).length,
        ongoing: filteredEvents.filter((e: any) => new Date(e.start_date) <= now && new Date(e.end_date) >= now).length,
        upcoming: filteredEvents.filter((e: any) => new Date(e.start_date) > now).length
      };

      // Pending Assignments
      const pendingAssignments = role === 'student' && profile
        ? filteredAssignments.filter((a: any) => {
            const submissions = a.submissions || [];
            return !submissions.some((s: any) => s.student_id === profile.id);
          }).length
        : role === 'teacher' && profile
        ? filteredAssignments.filter((a: any) => new Date(a.due_date) > now).length
        : filteredAssignments.length;

      // Attendance Percentage
      const attendancePercentage = filteredAttendance.length > 0
        ? Math.round((filteredAttendance.filter((a: any) => a.status === 'present').length / filteredAttendance.length) * 100)
        : 0;

      // Attendance Trends (last 7 days)
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        return date.toISOString().split('T')[0];
      }).reverse();

      const attendanceTrends = last7Days.map(date => {
        const dayAttendance = filteredAttendance.filter((a: any) => a.date === date);
        const present = dayAttendance.filter((a: any) => a.status === 'present').length;
        const absent = dayAttendance.filter((a: any) => a.status === 'absent').length;
        const late = dayAttendance.filter((a: any) => a.status === 'late').length;
        return { date: date.split('-')[2], present, absent, late };
      });

      // Department Statistics (only for admin and teachers)
      const departmentStats = role === 'admin' || role === 'teacher' ? filteredClasses.reduce((acc: any[], cls: any) => {
        const existing = acc.find(d => d.department === cls.department);
        if (existing) {
          existing.students += cls.students?.length || 0;
          existing.teachers += filteredTeacherClasses.filter((tc: any) =>
            classes.find((c: any) => c.id === tc.class_id)?.department === cls.department
          ).length;
        } else {
          acc.push({
            department: cls.department,
            students: cls.students?.length || 0,
            teachers: filteredTeacherClasses.filter((tc: any) =>
              classes.find((c: any) => c.id === tc.class_id)?.department === cls.department
            ).length,
            subjects: subjects.filter((s: any) => s.department === cls.department).length
          });
        }
        return acc;
      }, []) : [];

      // Monthly Activity (real data based on events and materials)
      const currentMonth = getCurrentDateIST().getUTCMonth();
      const currentYear = getCurrentDateIST().getUTCFullYear();

      const monthlyActivity = Array.from({ length: 6 }, (_, i) => {
        const date = new Date(currentYear, currentMonth - i, 1);
        const monthName = date.toLocaleString('default', { month: 'short' });
        const year = date.getFullYear();

        const monthEvents = filteredEvents.filter(event => {
          const eventDate = new Date(event.start_date);
          return eventDate.getMonth() === date.getMonth() && eventDate.getFullYear() === year;
        }).length;

        const monthMaterials = filteredMaterials.filter(material => {
          const materialDate = new Date(material.created_at || material.upload_date);
          return materialDate.getMonth() === date.getMonth() && materialDate.getFullYear() === year;
        }).length;

        const monthNotes = role === 'admin' ? filteredNotes.filter(note => {
          const noteDate = new Date(note.created_at);
          return noteDate.getMonth() === date.getMonth() && noteDate.getFullYear() === year;
        }).length : 0;

        // Calculate active users for the month (users who had activity)
        const activeUserIds = new Set([
          ...filteredEvents.filter(event => {
            const eventDate = new Date(event.start_date);
            return eventDate.getMonth() === date.getMonth() && eventDate.getFullYear() === year;
          }).map(e => e.created_by),
          ...filteredMaterials.filter(material => {
            const materialDate = new Date(material.created_at || material.upload_date);
            return materialDate.getMonth() === date.getMonth() && materialDate.getFullYear() === year;
          }).map(m => m.uploaded_by),
          ...filteredAttendance.filter(att => {
            const attDate = new Date(att.date);
            return attDate.getMonth() === date.getMonth() && attDate.getFullYear() === year;
          }).map(a => a.student_id)
        ].filter(Boolean));

        return {
          month: monthName,
          users: activeUserIds.size,
          events: monthEvents,
          materials: monthMaterials,
          notes: monthNotes
        };
      }).reverse();

      // Subject Performance with real assignment data
      const subjectPerformance = filteredSubjects.slice(0, 6).map((subject: any) => {
        const subjectAttendance = filteredAttendance.filter((a: any) => a.subject_id === subject.id);
        const averageAttendance = subjectAttendance.length > 0
          ? Math.round((subjectAttendance.filter((a: any) => a.status === 'present').length / subjectAttendance.length) * 100)
          : 0;
        const subjectAssignments = filteredAssignments.filter((a: any) => a.subject_id === subject.id).length;
        return {
          subject: subject.name.length > 15 ? subject.name.substring(0, 15) + '...' : subject.name,
          averageAttendance,
          assignments: subjectAssignments
        };
      });

      setAnalyticsData({
        userDistribution,
        attendanceTrends,
        departmentStats,
        monthlyActivity,
        subjectPerformance,
        activeEvents,
        pendingAssignments,
        attendancePercentage,
        totalNotes: filteredNotes.length
      });

    } catch (error: any) {
      console.error('Error loading analytics:', error);
      toast.error('Failed to load analytics data');
    }
  }, [role, profile]);

  useEffect(() => {
    loadAnalytics();
    setLoading(false);

    // Real-time updates every 30 seconds
    const interval = setInterval(() => {
      loadAnalytics();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadAnalytics]);

  // Role-specific metrics and charts
  const getRoleSpecificContent = () => {
    switch (role) {
      case 'admin':
        return {
          title: 'Admin Analytics Dashboard',
          metrics: [
            { label: 'Total Users', value: analyticsData.userDistribution.reduce((sum, item) => sum + item.value, 0), icon: Users, color: 'blue' },
            { label: 'Active Events', value: `${analyticsData.activeEvents.ongoing} Ongoing, ${analyticsData.activeEvents.upcoming} Upcoming`, icon: Calendar, color: 'green' },
            { label: 'Total Notes', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.notes || 0, icon: FileText, color: 'purple' },
            { label: 'Overall Attendance', value: `${analyticsData.attendancePercentage}%`, icon: Award, color: 'orange' }
          ],
          charts: ['userDistribution', 'attendanceTrends', 'departmentStats', 'monthlyActivity'],
          showSubjectPerformance: true,
          showActiveEvents: true
        };

      case 'teacher':
        return {
          title: 'Teacher Analytics Dashboard',
          metrics: [
            { label: 'My Classes', value: analyticsData.departmentStats.length, icon: BookOpen, color: 'blue' },
            { label: 'My Events', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.events || 0, icon: Calendar, color: 'green' },
            { label: 'Materials Uploaded', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.materials || 0, icon: FileText, color: 'purple' },
            { label: 'Pending Assignments', value: analyticsData.pendingAssignments, icon: AlertTriangle, color: 'orange' }
          ],
          charts: ['attendanceTrends', 'departmentStats', 'monthlyActivity'],
          showSubjectPerformance: true,
          showActiveEvents: false
        };

      case 'student':
        return {
          title: 'Student Analytics Dashboard',
          metrics: [
            { label: 'My Attendance', value: `${analyticsData.attendancePercentage}%`, icon: UserCheck, color: 'blue' },
            { label: 'Class Events', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.events || 0, icon: Calendar, color: 'green' },
            { label: 'Study Materials', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.materials || 0, icon: BookOpen, color: 'purple' },
            { label: 'Pending Assignments', value: analyticsData.pendingAssignments, icon: AlertTriangle, color: 'orange' }
          ],
          charts: ['attendanceTrends', 'monthlyActivity'],
          showSubjectPerformance: true,
          showActiveEvents: false
        };

      case 'parent':
        return {
          title: 'Parent Analytics Dashboard',
          metrics: [
            { label: 'Children', value: analyticsData.userDistribution.find(u => u.name === 'Students')?.value || 0, icon: Users, color: 'blue' },
            { label: 'Children\'s Events', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.events || 0, icon: Calendar, color: 'green' },
            { label: 'Children\'s Attendance', value: `${analyticsData.attendancePercentage}%`, icon: Award, color: 'orange' },
            { label: 'Active Children', value: analyticsData.monthlyActivity[analyticsData.monthlyActivity.length - 1]?.users || 0, icon: UserCheck, color: 'purple' }
          ],
          charts: ['attendanceTrends', 'monthlyActivity'],
          showSubjectPerformance: false,
          showActiveEvents: false
        };

      default:
        return {
          title: 'Analytics Dashboard',
          metrics: [],
          charts: [],
          showSubjectPerformance: false,
          showActiveEvents: false
        };
    }
  };

  const roleContent = getRoleSpecificContent();

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">{roleContent.title}</h1>
            <p className="text-muted-foreground">Real-time insights and performance metrics</p>
          </div>
          <Badge variant="secondary" className="px-3 py-1">
            <Clock className="w-4 h-4 mr-1" />
            Live Data
          </Badge>
        </div>

        {/* Key Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roleContent.metrics.map((metric, index) => {
            const IconComponent = metric.icon;
            const colorClasses = {
              blue: 'border-l-blue-500 text-blue-500',
              green: 'border-l-green-500 text-green-500',
              purple: 'border-l-purple-500 text-purple-500',
              orange: 'border-l-orange-500 text-orange-500'
            };
            return (
              <Card key={index} className={`shadow-card border-l-4 ${colorClasses[metric.color as keyof typeof colorClasses]}`}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-muted-foreground text-sm">{metric.label}</p>
                      <p className="text-2xl font-bold">{loading ? '…' : metric.value}</p>
                    </div>
                    <IconComponent className={`w-8 h-8 ${colorClasses[metric.color as keyof typeof colorClasses].split(' ')[1]}`} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* User Distribution Pie Chart - Admin Only */}
          {roleContent.charts.includes('userDistribution') && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  User Distribution by Role
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-64 flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={analyticsData.userDistribution}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {analyticsData.userDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          )}

          {/* Attendance Trends Line Chart */}
          {roleContent.charts.includes('attendanceTrends') && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Attendance Trends (Last 7 Days)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-64 flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={analyticsData.attendanceTrends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="present" stroke="#22c55e" strokeWidth={2} name="Present" />
                      <Line type="monotone" dataKey="absent" stroke="#ef4444" strokeWidth={2} name="Absent" />
                      <Line type="monotone" dataKey="late" stroke="#f59e0b" strokeWidth={2} name="Late" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          )}

          {/* Department Statistics Bar Chart - Admin and Teacher Only */}
          {roleContent.charts.includes('departmentStats') && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5" />
                  {role === 'teacher' ? 'My Classes Overview' : 'Department Overview'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-64 flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={analyticsData.departmentStats}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="department" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="students" fill="#3b82f6" name="Students" />
                      <Bar dataKey="teachers" fill="#10b981" name="Teachers" />
                      <Bar dataKey="subjects" fill="#f59e0b" name="Subjects" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          )}

          {/* Monthly Activity Area Chart */}
          {roleContent.charts.includes('monthlyActivity') && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Monthly Activity Trends
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-64 flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={analyticsData.monthlyActivity}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Area type="monotone" dataKey="users" stackId="1" stroke="#3b82f6" fill="#3b82f6" name="Active Users" />
                      <Area type="monotone" dataKey="events" stackId="1" stroke="#10b981" fill="#10b981" name="Events" />
                      {role !== 'admin' && <Area type="monotone" dataKey="materials" stackId="1" stroke="#f59e0b" fill="#f59e0b" name="Materials" />}
                      {role === 'admin' && <Area type="monotone" dataKey="notes" stackId="1" stroke="#8b5cf6" fill="#8b5cf6" name="Notes" />}
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Subject Performance Table - Not for Parents */}
        {roleContent.showSubjectPerformance && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5" />
                {role === 'student' ? 'My Subject Performance' : role === 'teacher' ? 'My Subjects Performance' : 'Subject Performance Overview'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-32 flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">Subject</th>
                        <th className="text-center p-2">Avg Attendance</th>
                        <th className="text-center p-2">Assignments</th>
                        <th className="text-center p-2">Performance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analyticsData.subjectPerformance.map((subject, index) => (
                        <tr key={index} className="border-b hover:bg-secondary/50">
                          <td className="p-2 font-medium">{subject.subject}</td>
                          <td className="p-2 text-center">{subject.averageAttendance}%</td>
                          <td className="p-2 text-center">{subject.assignments}</td>
                          <td className="p-2 text-center">
                            <Badge
                              variant={subject.averageAttendance >= 80 ? "default" : subject.averageAttendance >= 60 ? "secondary" : "destructive"}
                            >
                              {subject.averageAttendance >= 80 ? "Excellent" : subject.averageAttendance >= 60 ? "Good" : "Needs Attention"}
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
        )}
      </div>
    </DashboardLayout>
  );
};

export default Analytics;
