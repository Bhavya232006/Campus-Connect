import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { getTable, postTable, putTable, deleteTable } from '@/lib/api';

interface ClassRow {
  id: string;
  name: string;
  department: string;
  year: string;
  section: string | null;
}

interface SubjectRow {
  id: string;
  name: string;
  code: string;
  department: string;
  year: string;
}

const ClassSubjectManagement = () => {
  const { role } = useAuth();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [newClass, setNewClass] = useState({
    name: '',
    department: '',
    year: '',
    section: '',
  });

  const [newSubject, setNewSubject] = useState({
    name: '',
    code: '',
    department: '',
    year: '',
  });

  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [{ data: classData, error: classError }, { data: subjectData, error: subjectError }] =
        await Promise.all([getTable('classes'), getTable('subjects')]);

      if (classError) {
        throw new Error(classError.message || 'Failed to load classes');
      }
      if (subjectError) {
        throw new Error(subjectError.message || 'Failed to load subjects');
      }

      setClasses((classData || []) as ClassRow[]);
      setSubjects((subjectData || []) as SubjectRow[]);
    } catch (err) {
      console.error('Error loading classes/subjects', err);
      toast({
        title: 'Error',
        description: 'Failed to load classes and subjects.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Only admins should use this page
  if (role !== 'admin') {
    return (
      <DashboardLayout>
        <div className="p-6">
          <p className="text-muted-foreground">
            You do not have permission to manage classes and subjects.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Classes & Subjects</h1>
          <p className="text-muted-foreground">
            Add classes and subjects used across student and teacher portals.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Class management */}
          <Card>
            <CardHeader>
              <CardTitle>Manage Classes</CardTitle>
              <CardDescription>
                Create classes/sections that will be available in all dashboards.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3">
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Class name (e.g., B.Tech CSE)"
                  value={newClass.name}
                  onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
                />
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Department"
                  value={newClass.department}
                  onChange={(e) => setNewClass({ ...newClass, department: e.target.value })}
                />
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Year / Batch (e.g., 3rd Year)"
                  value={newClass.year}
                  onChange={(e) => setNewClass({ ...newClass, year: e.target.value })}
                />
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Section (optional)"
                  value={newClass.section}
                  onChange={(e) => setNewClass({ ...newClass, section: e.target.value })}
                />
                <Button
                  onClick={async () => {
                    if (!newClass.name || !newClass.department || !newClass.year) {
                      toast({
                        title: 'Missing fields',
                        description: 'Please fill class name, department and year.',
                        variant: 'destructive',
                      });
                      return;
                    }
                    try {
                      if (editingClassId) {
                        const { error } = await putTable('classes', editingClassId, {
                          name: newClass.name,
                          department: newClass.department,
                          year: newClass.year,
                          section: newClass.section || null,
                        });
                        if (error) throw new Error(error.message || 'Failed to update class');
                        toast({ title: 'Class updated', description: 'Class has been updated.' });
                      } else {
                        const { error } = await postTable('classes', {
                          name: newClass.name,
                          department: newClass.department,
                          year: newClass.year,
                          section: newClass.section || null,
                        });
                        if (error) throw new Error(error.message || 'Failed to create class');
                        toast({
                          title: 'Class created',
                          description: 'New class has been added.',
                        });
                      }
                      setNewClass({ name: '', department: '', year: '', section: '' });
                      setEditingClassId(null);
                      fetchData();
                    } catch (err) {
                      console.error('Error saving class', err);
                      toast({
                        title: 'Error',
                        description: 'Failed to save class.',
                        variant: 'destructive',
                      });
                    }
                  }}
                >
                  {editingClassId ? 'Save Changes' : 'Add Class'}
                </Button>
              </div>

              <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                {loading && classes.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Loading classes…</p>
                ) : classes.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No classes yet. Add your first class above.
                  </p>
                ) : (
                  classes.map((cls) => (
                    <div
                      key={cls.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-secondary/50"
                    >
                      <div>
                        <p className="font-medium text-foreground">{cls.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {cls.department} • {cls.year}
                          {cls.section ? ` • ${cls.section}` : ''}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingClassId(String(cls.id));
                            setNewClass({
                              name: cls.name,
                              department: cls.department,
                              year: cls.year,
                              section: cls.section || '',
                            });
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            try {
                              const { error } = await deleteTable('classes', String(cls.id));
                              if (error) throw new Error(error.message || 'Failed to delete class');
                              toast({ title: 'Class deleted', description: 'Class has been removed.' });
                              fetchData();
                            } catch (err) {
                              console.error('Error deleting class', err);
                              toast({
                                title: 'Error',
                                description: 'Failed to delete class.',
                                variant: 'destructive',
                              });
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Subject management */}
          <Card>
            <CardHeader>
              <CardTitle>Manage Subjects</CardTitle>
              <CardDescription>
                Create subjects for each department/year that teachers can be assigned to.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3">
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Subject name (e.g., Data Structures)"
                  value={newSubject.name}
                  onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                />
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Subject code (e.g., CS201)"
                  value={newSubject.code}
                  onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
                />
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Department"
                  value={newSubject.department}
                  onChange={(e) =>
                    setNewSubject({ ...newSubject, department: e.target.value })
                  }
                />
                <input
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground"
                  placeholder="Year (e.g., 3rd Year)"
                  value={newSubject.year}
                  onChange={(e) => setNewSubject({ ...newSubject, year: e.target.value })}
                />
                <Button
                  onClick={async () => {
                    if (
                      !newSubject.name ||
                      !newSubject.code ||
                      !newSubject.department ||
                      !newSubject.year
                    ) {
                      toast({
                        title: 'Missing fields',
                        description: 'Please fill name, code, department and year.',
                        variant: 'destructive',
                      });
                      return;
                    }
                    try {
                      if (editingSubjectId) {
                        const { error } = await putTable('subjects', editingSubjectId, {
                          name: newSubject.name,
                          code: newSubject.code,
                          department: newSubject.department,
                          year: newSubject.year,
                        });
                        if (error) throw new Error(error.message || 'Failed to update subject');
                        toast({
                          title: 'Subject updated',
                          description: 'Subject has been updated.',
                        });
                      } else {
                        const { error } = await postTable('subjects', {
                          name: newSubject.name,
                          code: newSubject.code,
                          department: newSubject.department,
                          year: newSubject.year,
                        });
                        if (error) throw new Error(error.message || 'Failed to create subject');
                        toast({
                          title: 'Subject created',
                          description: 'New subject has been added.',
                        });
                      }
                      setNewSubject({ name: '', code: '', department: '', year: '' });
                      setEditingSubjectId(null);
                      fetchData();
                    } catch (err) {
                      console.error('Error saving subject', err);
                      toast({
                        title: 'Error',
                        description: 'Failed to save subject.',
                        variant: 'destructive',
                      });
                    }
                  }}
                >
                  {editingSubjectId ? 'Save Changes' : 'Add Subject'}
                </Button>
              </div>

              <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                {loading && subjects.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Loading subjects…</p>
                ) : subjects.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No subjects yet. Add your first subject above.
                  </p>
                ) : (
                  subjects.map((subj) => (
                    <div
                      key={subj.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-secondary/50"
                    >
                      <div>
                        <p className="font-medium text-foreground">{subj.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {subj.code} • {subj.department} • {subj.year}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingSubjectId(String(subj.id));
                            setNewSubject({
                              name: subj.name,
                              code: subj.code,
                              department: subj.department,
                              year: subj.year,
                            });
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            try {
                              const { error } = await deleteTable('subjects', String(subj.id));
                              if (error) throw new Error(error.message || 'Failed to delete subject');
                              toast({
                                title: 'Subject deleted',
                                description: 'Subject has been removed.',
                              });
                              fetchData();
                            } catch (err) {
                              console.error('Error deleting subject', err);
                              toast({
                                title: 'Error',
                                description: 'Failed to delete subject.',
                                variant: 'destructive',
                              });
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ClassSubjectManagement;


