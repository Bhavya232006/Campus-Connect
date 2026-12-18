import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { getTable, postTable, deleteTable } from '@/lib/api';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Calendar, Plus, MapPin, Clock, PartyPopper, Trophy, BookOpen, Presentation, Wrench, Palmtree, Download, Trash2 } from 'lucide-react';
import { format, isSameDay, isAfter, isBefore } from 'date-fns';
import { toast } from 'sonner';
import AttachmentViewer from '@/components/AttachmentViewer';
import { getCurrentTimeIST } from '@/lib/utils';

interface Event {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  start_date: string;
  end_date: string;
  location: string | null;
  created_at: string;
  created_by: string;
  file_url?: string | null;
  file_type?: string | null;
  file_size?: number | null;
  creator?: { full_name: string };
}

const Events = () => {
  console.log('Events component rendering');
  const { user, role } = useAuth();
  console.log('User:', user, 'Role:', role);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    event_type: 'academic',
    start_date: '',
    end_date: '',
    location: '',
  });

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    // Try Supabase first (fast, client-side)
    const { data, error } = await supabase
      .from('events')
      .select('*, creator:profiles!created_by(full_name)')
      .order('start_date', { ascending: true });

    if (!error && data && (data as any[]).length > 0) {
      setEvents(data as unknown as Event[]);
      setLoading(false);
      return;
    }

    // Fallback: backend table API (in case of RLS/policy differences)
    try {
      const { data: backendEvents, error: backendErr } = await getTable('events');
      if (!backendErr && backendEvents && Array.isArray(backendEvents)) {
        // Map backend objects to Event shape where possible
        const mapped = (backendEvents as any[]).map((e) => ({
          id: e.id,
          title: e.title,
          description: e.description || null,
          event_type: e.event_type,
          start_date: e.start_date,
          end_date: e.end_date,
          location: e.location || null,
          created_at: e.created_at || e.createdAt || '',
          creator: e.created_by ? { full_name: e.created_by_name || String(e.created_by) } : undefined,
          file_url: e.file_url,
        })) as Event[];
        setEvents(mapped);
      } else {
        setEvents([]);
      }
    } catch (e) {
      setEvents([]);
    }
    setLoading(false);
  };

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const formatToMySQL = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const deleteEvent = async (eventId: string) => {
    if (!confirm('Are you sure you want to delete this event?')) return;

    try {
      const { error } = await deleteTable('events', eventId);
      if (error) {
        toast.error(error.message || 'Failed to delete event');
      } else {
        toast.success('Event deleted successfully');
        // Mirror to Supabase to ensure visibility for other portals
        try {
          await supabase.from('events').delete().eq('id', eventId);
        } catch (e) {
          console.warn('Failed to mirror event deletion to Supabase:', e);
        }
        fetchEvents();
      }
    } catch (e) {
      toast.error('Failed to delete event');
    }
  };

  const createEvent = async () => {
    if (isCreating) return;

    if (!newEvent.title || !newEvent.start_date || !newEvent.end_date) {
      toast.error('Please fill all required fields');
      return;
    }

    // client-side validation: ensure start < end
    if (new Date(newEvent.start_date) >= new Date(newEvent.end_date)) {
      toast.error('End date/time must be after start date/time');
      return;
    }

    setIsCreating(true);

    let payload: any = {
      title: newEvent.title,
      description: newEvent.description || null,
      event_type: newEvent.event_type,
      start_date: formatToMySQL(newEvent.start_date),
      end_date: formatToMySQL(newEvent.end_date),
      location: newEvent.location || null,
      created_by: user?.id,
    };

    if (file) {
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append('file', file);
        const token = localStorage.getItem('token');
    const res = await fetch('/uploads', {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: fd,
        });
        if (!res.ok) {
          const txt = await res.text();
          toast.error(`File upload failed: ${txt}`);
          setUploading(false);
          return;
        }
        const up = await res.json();
        payload.file_url = up.file_url;
        payload.file_type = up.file_type;
        payload.file_size = up.file_size;
      } catch (e: any) {
        toast.error(`File upload failed: ${e.message || e}`);
        setUploading(false);
        return;
      } finally {
        setUploading(false);
      }
    }

    try {
      const { error } = await supabase.from('events').insert(payload);

      if (error) {
        toast.error(error.message || 'Failed to create event');
      } else {
        toast.success('Event created successfully');
        // Mirror to backend to ensure visibility for other portals
        try {
          await postTable('events', payload);
        } catch (e) {
          console.warn('Failed to mirror event to backend:', e);
        }
        setDialogOpen(false);
        setFile(null);
        setNewEvent({
          title: '',
          description: '',
          event_type: 'academic',
          start_date: '',
          end_date: '',
          location: '',
        });
        fetchEvents();
      }
    } finally {
      setIsCreating(false);
    }
  };

  const getEventIcon = (type: string) => {
    const icons: Record<string, JSX.Element> = {
      academic: <BookOpen className="w-5 h-5 text-primary" />,
      cultural: <PartyPopper className="w-5 h-5 text-accent" />,
      sports: <Trophy className="w-5 h-5 text-warning" />,
      seminar: <Presentation className="w-5 h-5 text-purple-500" />,
      workshop: <Wrench className="w-5 h-5 text-pink-500" />,
      holiday: <Palmtree className="w-5 h-5 text-success" />,
    };
    return icons[type] || <Calendar className="w-5 h-5 text-muted-foreground" />;
  };

  const getEventBadge = (type: string) => {
    const styles: Record<string, string> = {
      academic: 'bg-primary/10 text-primary',
      cultural: 'bg-accent/10 text-accent',
      sports: 'bg-warning/10 text-warning',
      seminar: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
      workshop: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300',
      holiday: 'bg-success/10 text-success',
    };
    return styles[type] || 'bg-muted text-muted-foreground';
  };

  const getEventStatus = (event: Event) => {
    const now = getCurrentTimeIST();
    const start = new Date(event.start_date);
    const end = new Date(event.end_date);
    
    if (isBefore(now, start)) return { label: 'Upcoming', class: 'bg-primary/10 text-primary' };
    if (isAfter(now, end)) return { label: 'Past', class: 'bg-muted text-muted-foreground' };
    return { label: 'Ongoing', class: 'bg-success/10 text-success' };
  };

  const filteredEvents = filterType === 'all'
    ? events
    : events.filter(e => e.event_type === filterType);

  const upcomingEvents = events.filter(e => isAfter(new Date(e.start_date), getCurrentTimeIST()));
  const canCreate = role === 'teacher' || role === 'admin';

  // Resolve file URLs (uploads are stored as '/uploads/<key>').
  // When running dev server (Vite) the frontend origin differs from backend so we
  // must resolve relative upload paths to the backend origin so links work correctly.
  const resolveFileUrl = (fileUrl?: string | null) => {
    if (!fileUrl) return null;
    if (/^https?:\/\//.test(fileUrl)) return fileUrl;

    // Keep '/uploads' as is since that's the backend endpoint
    let resolvedUrl = fileUrl;

    const base = import.meta.env.VITE_API_BASE_URL ?? '';
    if (base) {
      try { return new URL(resolvedUrl, base).toString(); } catch (e) { /* fallthrough */ }
    }
    // Default to localhost:8082 backend origin if no base is configured
    return `${window.location.protocol}//${window.location.hostname}:8082${resolvedUrl}`;
  };

  console.log('Loading state:', loading);
  if (loading) {
    console.log('Rendering loading state');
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
          <h1 className="text-2xl font-bold text-foreground">Events</h1>
          <p className="text-muted-foreground">Campus events and activities</p>
        </div>
        {canCreate && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Create Event
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Event</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Title</label>
                  <Input
                    value={newEvent.title}
                    onChange={(e) => setNewEvent(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Event title"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Description</label>
                  <Textarea
                    value={newEvent.description}
                    onChange={(e) => setNewEvent(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Event description"
                    rows={3}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Event Type</label>
                  <Select
                    value={newEvent.event_type}
                    onValueChange={(value) => setNewEvent(prev => ({ ...prev, event_type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="academic">Academic</SelectItem>
                      <SelectItem value="cultural">Cultural</SelectItem>
                      <SelectItem value="sports">Sports</SelectItem>
                      <SelectItem value="seminar">Seminar</SelectItem>
                      <SelectItem value="workshop">Workshop</SelectItem>
                      <SelectItem value="holiday">Holiday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground">Start Date</label>
                    <Input
                      type="datetime-local"
                      value={newEvent.start_date}
                      onChange={(e) => setNewEvent(prev => ({ ...prev, start_date: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">End Date</label>
                    <Input
                      type="datetime-local"
                      value={newEvent.end_date}
                      onChange={(e) => setNewEvent(prev => ({ ...prev, end_date: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Location (optional)</label>
                  <Input
                    value={newEvent.location}
                    onChange={(e) => setNewEvent(prev => ({ ...prev, location: e.target.value }))}
                    placeholder="Event location"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-foreground">Attachment (optional)</label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif,.webp,.svg,.mp4,.avi,.mov,.zip,.rar"
                    className="mt-2"
                    onChange={(e) => {
                      const f = e.target.files && e.target.files[0];
                      setFile(f || null);
                    }}
                  />
                </div>

                <Button onClick={createEvent} className="w-full" disabled={isCreating}>
                  {isCreating ? 'Creating...' : 'Create Event'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Quick Stats */}
      <Card className="shadow-card">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <Calendar className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{upcomingEvents.length}</p>
              <p className="text-sm text-muted-foreground">Upcoming Events</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {['all', 'academic', 'cultural', 'sports', 'seminar', 'workshop', 'holiday'].map((type) => (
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

      {/* Events List */}
      {filteredEvents.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="p-8 text-center">
            <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No events found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((event) => {
            const status = getEventStatus(event);
            const isSingleDay = isSameDay(new Date(event.start_date), new Date(event.end_date));
            
            return (
              <Card key={event.id} className="shadow-card hover:shadow-elevated transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                      {getEventIcon(event.event_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <div>
                          <h3 className="font-semibold text-lg text-foreground">{event.title}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge className={getEventBadge(event.event_type)}>
                              {event.event_type.charAt(0).toUpperCase() + event.event_type.slice(1)}
                            </Badge>
                            <Badge className={status.class}>{status.label}</Badge>
                          </div>
                        </div>
                        {(role !== 'student' && (user?.id === event.created_by || role === 'admin')) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteEvent(event.id)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                      {"file_url" in event && event.file_url && (
                        <div className="mb-3">
                          {(() => {
                            const fileUrl = resolveFileUrl(String((event as any).file_url));
                            const fileType = (event as any).file_type;
                            const isImage = fileType?.startsWith('image/') ||
                              /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(String((event as any).file_url));

                            console.log('Event file info:', {
                              eventId: event.id,
                              fileUrl,
                              fileType,
                              isImage,
                              originalUrl: (event as any).file_url
                            });

                            if (isImage) {
                              return (
                                <>
                                  <img
                                    src={fileUrl}
                                    alt="Event attachment"
                                    className="max-w-full max-h-64 object-contain rounded-lg border shadow-sm"
                                    onError={(e) => {
                                      console.error('Failed to load image:', fileUrl, e);
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                  <div className="hidden text-center text-muted-foreground py-4">
                                    <p>Failed to load image</p>
                                  </div>
                                </>
                              );
                            } else {
                              return (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  asChild
                                >
                                  <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download
                                  >
                                    <Download className="w-4 h-4 mr-2" />
                                    Download Attachment
                                  </a>
                                </Button>
                              );
                            }
                          })()}
                          {event.description && (
                            <p className="text-muted-foreground mt-3">{event.description}</p>
                          )}
                        </div>
                      )}

                      {!event.file_url && event.description && (
                        <p className="text-muted-foreground mb-3">{event.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>
                            {isSingleDay
                              ? format(new Date(event.start_date), 'MMM d, yyyy h:mm a')
                              : `${format(new Date(event.start_date), 'MMM d')} - ${format(new Date(event.end_date), 'MMM d, yyyy')}`
                            }
                          </span>
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            <span>{event.location}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      </div>
    </DashboardLayout>
  );
};

export default Events;
