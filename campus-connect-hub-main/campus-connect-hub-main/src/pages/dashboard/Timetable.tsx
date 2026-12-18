import { useState, useEffect, useRef } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Clock, MapPin, BookOpen, Plus, Trash2 } from 'lucide-react';
import { getTable, postTable, deleteTable } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { getTodayDayOfWeekIST } from '@/lib/utils';

interface TimetableEntry {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string | null;
  subject_id: string;
  class_id: string;
  subject_name: string;
  subject_code: string;
  class_name: string;
  class_section: string | null;
  class_year: string | number | null;
  teacher_email?: string | null;
  teacher_name?: string | null;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ADMIN_DAYS = DAYS.slice(1); // Admin should not add Sunday timetable entries
const DAY_COLORS = [
  'bg-destructive/10 text-destructive',
  'bg-primary/10 text-primary',
  'bg-accent/10 text-accent',
  'bg-warning/10 text-warning',
  'bg-success/10 text-success',
  'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300',
];

const Timetable = () => {
  const { role, user, profile } = useAuth();
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newEntry, setNewEntry] = useState({
    class_id: '',
    subject_id: '',
    teacher_email: '',
    day_of_week: '1',
    start_time: '09:00',
    end_time: '10:00',
    room: '',
  });
  const today = getTodayDayOfWeekIST();
  const displayDays = role === 'admin' || role === 'teacher' ? DAYS.slice(1) : DAYS;

  // Helper that asks the backend for the schedule filtered for the current user
  const getMySchedule = async (email: string, roleStr: string) => {
    return await getTable('timetable/my-schedule', { email, role: roleStr });
  };

  // Teacher display should come from timetable.teacher_email only.
  // teacher_classes mapping can introduce extra teachers for some combinations.
  // (We keep fetching teacher_classes since other logic may depend on it.)

  const fetchTimetable = async () => {
    setLoading(true);
    try {
      const [{ data: classesData }, { data: subjectsData }, { data: studentClasses }, { data: teacherClasses }, { data: teachersData }] =
        await Promise.all([
          getTable('classes'),
          getTable('subjects'),
          role === 'student' && user?.email ? getTable('student_classes') : Promise.resolve({ data: null, error: null }),
          role === 'teacher' && user?.email ? getTable('teacher_classes', { teacher_email: user.email }) : Promise.resolve({ data: null, error: null }),
          getTable('users', { role: 'teacher' }),
        ]);

      // For teacher and student roles, ask server for the filtered schedule (server uses
      // teacher_classes / student_classes mappings to produce accurate results).
      let timetableResp: any = { data: null, error: null };
      if ((role === 'teacher' || role === 'student') && user?.email) {
        timetableResp = await getMySchedule(user.email, String(role));
      } else {
        timetableResp = await getTable('timetable');
      }

      const timetableData = timetableResp?.data;
      const timetableError = timetableResp?.error;

      if (timetableError) {
        throw new Error(timetableError.message || 'Failed to load timetable');
      }

      setClasses((classesData || []) as any[]);
      setSubjects((subjectsData || []) as any[]);
      setTeachers((teachersData || []) as any[]);

      const classMap = new Map<string, { name: string; section: string | null; year: string | number | null }>();
      (classesData || []).forEach((c: any) =>
        classMap.set(String(c.id), { name: c.name, section: c.section ?? null, year: c.year ?? null }),
      );
      const subjectMap = new Map<string, { name: string; code: string }>();
      (subjectsData || []).forEach((s: any) =>
        subjectMap.set(String(s.id), { name: s.name, code: s.code }),
      );

      let entries: any[] = (timetableData || []) as any[];

      // Filter for teacher – show entries assigned to this teacher either via
      // the timetable row's teacher_email or via teacher_classes mappings.
      if (role === 'teacher' && user?.email) {
        const myEmail = String(user.email).toLowerCase();
        const myMappings = (teacherClasses || []).map((tc: any) => `${tc.class_id}:${tc.subject_id}`);
        entries = entries.filter((e: any) => {
          if (e.teacher_email && String(e.teacher_email).toLowerCase() === myEmail) return true;
          if (myMappings.length > 0) return myMappings.includes(`${e.class_id}:${e.subject_id}`);
          return false;
        });
      }

      // Filter for student – show only the student’s registered class(es)
      // and ensure admin-scheduled class matches the student’s year/section.
      if (role === 'student' && studentClasses) {
        const myClasses = new Set<string>();
        const studentId = profile?.id ?? null;

        (studentClasses || []).forEach((sc: any) => {
          if (studentId && String(sc.student_id) === String(studentId)) {
            myClasses.add(String(sc.class_id));
          } else if (
            sc.student_email &&
            user?.email &&
            String(sc.student_email).toLowerCase() === String(user.email).toLowerCase()
          ) {
            // fallback when student classes use email instead of id
            myClasses.add(String(sc.class_id));
          }
        });

        if (myClasses.size > 0) {
          const expectedYear = profile?.year ?? null;

          entries = entries.filter((e: any) => {
            const classId = String(e.class_id);
            if (!myClasses.has(classId)) return false;

            // year check using classes table metadata
            const clsMeta = classMap.get(classId);
            if (expectedYear != null && clsMeta?.year != null && String(clsMeta.year) !== String(expectedYear)) {
              return false;
            }

            // section check using classes table metadata
            const clsSection = clsMeta?.section;
            if (clsSection && typeof clsSection === 'string') {
              const m = clsSection.match(/[A-Da-d]/);
              const expectedSection = m ? m[0].toUpperCase() : null;

              const rawSection = e.class_section ?? clsMeta?.section ?? null;
              let entrySection: string | null = null;
              if (rawSection && typeof rawSection === 'string') {
                const ms = rawSection.match(/[A-Da-d]/);
                if (ms) entrySection = ms[0].toUpperCase();
              }

              if (expectedSection && entrySection && expectedSection !== entrySection) return false;
            }

            return true;
          });
        }
      }


      const mapped: TimetableEntry[] = entries.map((e: any) => {
        const cls = classMap.get(String(e.class_id));
        const subj = subjectMap.get(String(e.subject_id));
        // determine teacher for this entry
        // IMPORTANT: use only the teacher_email coming from the timetable row.
        // Do NOT fall back to teacher_classes mapping, as it can cause extra teachers
        // to show up for some class/section/subject combinations.
        let teacherEmail: string | null = null;
        if (e.teacher_email) teacherEmail = String(e.teacher_email).toLowerCase();



        const teacherObj = (teachers || []).find((t: any) => String(t.email).toLowerCase() === String(teacherEmail));

        // Normalize section to a single uppercase letter A-D if possible
        let sectionShort: string | null = null;
        const rawSection = e.class_section ?? cls?.section ?? null;
        if (rawSection && typeof rawSection === 'string') {
          const m = rawSection.match(/[A-Da-d]/);
          if (m) sectionShort = m[0].toUpperCase();
        }

        // Prefer student's registered year (profile.year) when viewing as student
        const computedYear = (role === 'student' && profile && profile.year) ? profile.year : (cls?.year ?? null);

        return {
          id: String(e.id),
          day_of_week: e.day_of_week,
          start_time: e.start_time,
          end_time: e.end_time,
          room: e.room ?? null,
          subject_id: String(e.subject_id),
          class_id: String(e.class_id),
          subject_name: subj?.name || 'Unknown',
          subject_code: subj?.code || '',
          class_name: cls?.name || 'Unknown',
          class_section: sectionShort,
          class_year: computedYear ?? null,
          teacher_email: teacherEmail,
          teacher_name: teacherObj ? (teacherObj.full_name || teacherObj.email) : null,
        };
      });

      setTimetable(mapped.sort((a, b) => parseInt(a.class_id) - parseInt(b.class_id)));
    } catch (err) {
      console.error('Error loading timetable', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimetable();
  }, [role, user, profile]);

  // Poll and refresh on tab focus for teacher/student so assignments from admin
  // appear in near-real-time without a manual reload.
  useEffect(() => {
    if (role !== 'teacher' && role !== 'student') return;
    let mounted = true;
    const interval = setInterval(() => {
      if (mounted) fetchTimetable();
    }, 15000); // 15 seconds

    const onFocus = () => { if (mounted) fetchTimetable(); };
    window.addEventListener('focus', onFocus);

    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [role, user?.email]);

  const groupByDay = () => {
    const grouped: Record<number, TimetableEntry[]> = {};
    timetable.forEach((entry) => {
      if (!grouped[entry.day_of_week]) {
        grouped[entry.day_of_week] = [];
      }
      grouped[entry.day_of_week].push(entry);
    });
    return grouped;
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const timeToMinutes = (time: string) => {
    // Support both "HH:MM" and "HH:MM:SS" time formats
    const parts = (time || '').split(':').map((v) => parseInt(v, 10));
    const hours = Number.isFinite(parts[0]) ? parts[0] : 0;
    const minutes = Number.isFinite(parts[1]) ? parts[1] : 0;
    return hours * 60 + minutes;
  };

  const isTimeOverlap = (startA: string, endA: string, startB: string, endB: string) => {
    const aStart = timeToMinutes(startA);
    const aEnd = timeToMinutes(endA);
    const bStart = timeToMinutes(startB);
    const bEnd = timeToMinutes(endB);
    return aStart < bEnd && bStart < aEnd;
  };

  const findTeacherConflict = () => {
    if (!newEntry.teacher_email) return undefined;
    const teacherEmail = newEntry.teacher_email.toLowerCase().trim();
    const dayOfWeek = Number(newEntry.day_of_week);
    return timetable.find((entry) => {
      if (!entry.teacher_email) return false;
      // Coerce stored day value to number for reliable equality check
      const entryDay = Number((entry as any).day_of_week);
      if (!Number.isFinite(entryDay)) return false;
      return (
        entryDay === dayOfWeek &&
        String(entry.teacher_email).toLowerCase() === teacherEmail &&
        isTimeOverlap(entry.start_time, entry.end_time, newEntry.start_time, newEntry.end_time)
      );
    });
  };

  const groupedTimetable = groupByDay();

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  const createTimetableEntry = async () => {
    if (!newEntry.class_id || !newEntry.subject_id || !newEntry.teacher_email || !newEntry.start_time || !newEntry.end_time) {
      toast({
        title: 'Missing fields',
        description: 'Please select a teacher and fill class, subject, start time and end time.',
        variant: 'destructive',
      });
      return;
    }

    // Admin-only: prevent duplicate slot for same class+subject+day+time
    if (role === 'admin') {
      const classId = String(newEntry.class_id);
      const subjectId = String(newEntry.subject_id);
      const day = Number(newEntry.day_of_week);
      const slotConflict = timetable.find((entry) => {
        return (
          String(entry.class_id) === classId &&
          String(entry.subject_id) === subjectId &&
          Number((entry as any).day_of_week) === day &&
          String(entry.start_time) === String(newEntry.start_time) &&
          String(entry.end_time) === String(newEntry.end_time)
        );
      });

      if (slotConflict) {
        toast({
          title: 'Duplicate timetable slot',
          description: `This class/subject is already scheduled on ${DAYS[slotConflict.day_of_week]} at ${formatTime(slotConflict.start_time)} - ${formatTime(slotConflict.end_time)}.`,
          variant: 'destructive',
        });
        return;
      }
    }

    const conflict = findTeacherConflict();
    if (conflict) {
      toast({
        title: 'Teacher conflict',
        description: `${newEntry.teacher_email} is already assigned to ${conflict.class_name}${conflict.class_section ? ` (${conflict.class_section})` : ''} on ${DAYS[conflict.day_of_week]} at ${formatTime(conflict.start_time)} - ${formatTime(conflict.end_time)}.`,
        variant: 'destructive',
      });
      return;
    }

    try {
      const payload: any = {
        class_id: Number(newEntry.class_id),
        subject_id: Number(newEntry.subject_id),
        day_of_week: Number(newEntry.day_of_week),
        start_time: newEntry.start_time,
        end_time: newEntry.end_time,
        room_number: newEntry.room || null, // use room_number to match DB column if present
      };
      if (newEntry.teacher_email) payload.teacher_email = newEntry.teacher_email;
      const { error } = await postTable('timetable', payload);
      if (error) throw new Error(error.message || 'Failed to create timetable entry');
      toast({ title: 'Timetable entry created', description: 'New entry has been added.' });
      setIsDialogOpen(false);
      setNewEntry({ class_id: '', subject_id: '', day_of_week: '1', start_time: '09:00', end_time: '10:00', room: '', teacher_email: '' });
      // Refresh timetable (server-filtered for teachers/students)
      await fetchTimetable();
    } catch (err: any) {
      console.error('Error creating timetable entry', err);
      toast({
        title: 'Error',
        description: err.message || 'Failed to create timetable entry.',
        variant: 'destructive',
      });
    }
  };

  const deleteTimetableEntry = async (id: string) => {
    try {
      const { error } = await deleteTable('timetable', id);
      if (error) throw new Error(error.message || 'Failed to delete entry');
      toast({ title: 'Entry deleted', description: 'Timetable entry has been removed.' });
      // Refresh timetable
      await fetchTimetable();
    } catch (err: any) {
      console.error('Error deleting timetable entry', err);
      toast({
        title: 'Error',
        description: 'Failed to delete timetable entry.',
        variant: 'destructive',
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Timetable</h1>
          <p className="text-muted-foreground">Your weekly class schedule</p>
        </div>
        {role === 'admin' && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Add Entry
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Timetable Entry</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Class</label>
                  <Select value={newEntry.class_id} onValueChange={(v) => setNewEntry({ ...newEntry, class_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((c: any) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name} - {c.department} ({c.year})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Subject</label>
                  <Select value={newEntry.subject_id} onValueChange={(v) => setNewEntry({ ...newEntry, subject_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects.map((s: any) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name} ({s.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Teacher <span className="text-destructive">*</span></label>
                  <Select value={newEntry.teacher_email} onValueChange={(v) => setNewEntry({ ...newEntry, teacher_email: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select teacher" />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers.map((t: any) => (
                        <SelectItem key={t.email} value={String(t.email)}>
                          {t.full_name || t.email} ({t.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Day</label>
                  <Select value={newEntry.day_of_week} onValueChange={(v) => setNewEntry({ ...newEntry, day_of_week: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ADMIN_DAYS.map((day, idx) => (
                        <SelectItem key={day} value={String(idx + 1)}>
                          {day}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Start Time</label>
                    <Input
                      type="time"
                      value={newEntry.start_time}
                      onChange={(e) => setNewEntry({ ...newEntry, start_time: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">End Time</label>
                    <Input
                      type="time"
                      value={newEntry.end_time}
                      onChange={(e) => setNewEntry({ ...newEntry, end_time: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Room (optional)</label>
                  <Input
                    value={newEntry.room}
                    onChange={(e) => setNewEntry({ ...newEntry, room: e.target.value })}
                    placeholder="e.g., Room 101"
                  />
                </div>
                <Button onClick={createTimetableEntry} className="w-full">
                  Create Entry
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {timetable.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="p-8 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No timetable entries found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {displayDays.map((day, displayIndex) => {
            const dayIndex = role === 'admin' || role === 'teacher' ? displayIndex + 1 : displayIndex;
            const entries = groupedTimetable[dayIndex] || [];
            const isToday = dayIndex === today;
            
            return (
              <Card 
                key={day} 
                className={`shadow-card ${isToday ? 'ring-2 ring-primary' : ''}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      {day}
                      {isToday && (
                        <Badge className="bg-primary text-primary-foreground">Today</Badge>
                      )}
                    </CardTitle>
                    <span className="text-sm text-muted-foreground">
                      {entries.length} {entries.length === 1 ? 'class' : 'classes'}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  {entries.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">No classes scheduled</p>
                  ) : (
                    <div className="space-y-3">
                      {entries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center gap-4 p-4 rounded-lg bg-secondary/50"
                        >
                          <div className={`w-2 h-full min-h-[60px] rounded-full ${DAY_COLORS[dayIndex].split(' ')[0]}`} />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-foreground">{entry.subject_name}</span>
                              <Badge variant="outline" className="text-xs">
                                {entry.subject_code}
                              </Badge>
                              <Badge variant="secondary" className="text-xs">
                                {entry.class_name}
                                {entry.class_section ? ` ${entry.class_section}` : ''}
                                {entry.class_year ? ` · Year ${entry.class_year}` : ''}
                              </Badge>
                              {(entry.teacher_name || entry.teacher_email) && (
                                <Badge variant="ghost" className="text-xs">
                                  {entry.teacher_name || entry.teacher_email}
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                <span>{formatTime(entry.start_time)} - {formatTime(entry.end_time)}</span>
                              </div>
                              {entry.room && (
                                <div className="flex items-center gap-1">
                                  <MapPin className="w-4 h-4" />
                                  <span>{entry.room}</span>
                                </div>
                              )}
                            </div>
                          </div>
                          {role === 'admin' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteTimetableEntry(entry.id)}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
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

export default Timetable;
