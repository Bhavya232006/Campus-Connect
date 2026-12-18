import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Bell, Plus, Calendar, User, AlertTriangle, Megaphone, PartyPopper, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getTable, postTable } from '@/lib/api';

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: string;
  target_roles: string[];
  posted_by: string;
  created_at: string;
  poster?: { full_name: string };
}

const Announcements = () => {
  const { user, role } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    content: '',
    type: 'general',
    target_roles: ['student', 'teacher', 'parent'],
  });

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      // Load announcements
      const { data, error } = await getTable('announcements');
      if (error) {
        throw new Error(error.message || 'Failed to load announcements');
      }
      const anns = (data || []) as any[];

      // Load profiles to resolve poster full names (posted_by -> profiles.id)
      const { data: profilesData, error: profilesError } = await getTable('profiles');
      if (profilesError) {
        throw new Error(profilesError.message || 'Failed to load profiles');
      }
      const nameById = new Map<number, string>();
      (profilesData || []).forEach((p: any) => {
        if (p.id != null) {
          nameById.set(Number(p.id), p.full_name || '');
        }
      });

      const mapped: Announcement[] = anns
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .map((a) => ({
          id: String(a.id),
          title: a.title,
          content: a.content,
          type: a.announcement_type ?? a.type,
          target_roles: a.target_roles ? String(a.target_roles).split(',') : [],
          posted_by: String(a.posted_by ?? ''),
          created_at: a.created_at,
          poster: { full_name: nameById.get(Number(a.posted_by)) || 'Unknown' },
        }));

      setAnnouncements(mapped);
    } catch (err) {
      console.error('Error fetching announcements', err);
      toast.error('Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const createAnnouncement = async () => {
    if (!newAnnouncement.title || !newAnnouncement.content) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      const payload = {
        title: newAnnouncement.title,
        content: newAnnouncement.content,
        announcement_type: newAnnouncement.type,
        target_roles: newAnnouncement.target_roles.join(','),
        posted_by: profileIdFromUser(user),
      };

      const { error } = await postTable('announcements', payload);
      if (error) {
        throw new Error(error.message || 'Failed to create announcement');
      }

      toast.success('Announcement created successfully');
      setDialogOpen(false);
      setNewAnnouncement({
        title: '',
        content: '',
        type: 'general',
        target_roles: ['student', 'teacher', 'parent'],
      });
      fetchAnnouncements();
    } catch (err) {
      console.error('Error creating announcement', err);
      toast.error('Failed to create announcement');
    }
  };

  // Helper to derive a numeric profile id; for now we use 1 for the
  // current user profile if not available, to avoid breaking creation.
  const profileIdFromUser = (currentUser: any) => {
    // In a fuller integration we'd map email -> profile.id via backend.
    // For now, announcements will still show even if posted_by is 1.
    return 1;
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'urgent':
        return <AlertTriangle className="w-5 h-5 text-destructive" />;
      case 'exam':
        return <BookOpen className="w-5 h-5 text-warning" />;
      case 'event':
        return <PartyPopper className="w-5 h-5 text-accent" />;
      case 'holiday':
        return <Calendar className="w-5 h-5 text-success" />;
      default:
        return <Megaphone className="w-5 h-5 text-primary" />;
    }
  };

  const getTypeBadge = (type: string) => {
    const styles: Record<string, string> = {
      urgent: 'bg-destructive/10 text-destructive',
      exam: 'bg-warning/10 text-warning',
      event: 'bg-accent/10 text-accent',
      holiday: 'bg-success/10 text-success',
      general: 'bg-primary/10 text-primary',
    };
    return styles[type] || styles.general;
  };

  const filteredAnnouncements = filterType === 'all' 
    ? announcements 
    : announcements.filter(a => a.type === filterType);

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
          <h1 className="text-2xl font-bold text-foreground">Announcements</h1>
          <p className="text-muted-foreground">Stay updated with campus news</p>
        </div>
        {canCreate && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                New Announcement
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Announcement</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Title</label>
                  <Input
                    value={newAnnouncement.title}
                    onChange={(e) => setNewAnnouncement(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Announcement title"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Content</label>
                  <Textarea
                    value={newAnnouncement.content}
                    onChange={(e) => setNewAnnouncement(prev => ({ ...prev, content: e.target.value }))}
                    placeholder="Announcement content"
                    rows={4}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Type</label>
                  <Select
                    value={newAnnouncement.type}
                    onValueChange={(value) => setNewAnnouncement(prev => ({ ...prev, type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General</SelectItem>
                      <SelectItem value="exam">Exam</SelectItem>
                      <SelectItem value="event">Event</SelectItem>
                      <SelectItem value="holiday">Holiday</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={createAnnouncement} className="w-full">
                  Create Announcement
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {['all', 'general', 'exam', 'event', 'holiday', 'urgent'].map((type) => (
          <Button
            key={type}
            size="sm"
            variant={filterType === type ? 'default' : 'outline'}
            onClick={() => setFilterType(type)}
          >
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </Button>
        ))}
      </div>

      {/* Announcements List */}
      <div className="space-y-4">
        {filteredAnnouncements.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="p-8 text-center">
              <Bell className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No announcements found</p>
            </CardContent>
          </Card>
        ) : (
          filteredAnnouncements.map((announcement) => (
            <Card key={announcement.id} className="shadow-card hover:shadow-elevated transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                    {getTypeIcon(announcement.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="font-semibold text-lg text-foreground">{announcement.title}</h3>
                      <Badge className={getTypeBadge(announcement.type)}>
                        {announcement.type.charAt(0).toUpperCase() + announcement.type.slice(1)}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground mb-4 whitespace-pre-wrap">{announcement.content}</p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <User className="w-4 h-4" />
                        <span>{announcement.poster?.full_name || 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        <span>{format(new Date(announcement.created_at), 'MMM d, yyyy h:mm a')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
      </div>
    </DashboardLayout>
  );
};

export default Announcements;
