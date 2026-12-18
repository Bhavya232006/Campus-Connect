import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Plus, Download, Edit, Trash, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { getTable, postTable, putTable, deleteTable } from '@/lib/api';

interface Subject {
  id: number;
  name: string;
  code: string;
}

interface StudyMaterial {
  id: string;
  title: string;
  description?: string;
  file_url?: string;
  file_type?: string;
  created_at?: string;
  subject?: {
    name: string;
    code: string;
  };
  uploader?: {
    full_name: string;
  } | null;
}

const Notes = () => {
  const { role, profile } = useAuth();
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newMaterial, setNewMaterial] = useState({
    title: '',
    description: '',
    subject_id: ''
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<StudyMaterial | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    subject_id: ''
  });
  const [editSelectedFile, setEditSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    fetchMaterials();
    fetchSubjects();
  }, []);

  const fetchSubjects = async () => {
    const { data, error } = await getTable('timetable/subjects');
    if (error) {
      console.error('Failed to fetch subjects:', error);
      return;
    }
    setSubjects(data || []);
  };

  const fetchMaterials = async () => {
    let finalMaterials: StudyMaterial[] = [];

    // Try Supabase first
    const { data, error } = await supabase
      .from('study_materials')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data && (data as any[]).length > 0) {
      finalMaterials = data as StudyMaterial[];
      setMaterials(finalMaterials);
      setLoading(false);
      return;
    }

    // Fallback to backend API when Supabase fails or returns no data
    console.log('Supabase query failed or returned no data, falling back to backend API');
    try {
      const { data: backendMats, error: backendError } = await getTable('study-materials');
      if (!backendError && backendMats && Array.isArray(backendMats) && backendMats.length > 0) {
        // Transform backend data to match expected structure
        finalMaterials = backendMats.map((mat: any) => ({
          id: String(mat.id),
          title: mat.title,
          description: mat.description,
          file_url: mat.file_url,
          file_type: mat.file_type || 'pdf',
          created_at: mat.created_at,
          subject: mat.subject ? { name: mat.subject.name || 'Unknown', code: mat.subject.code || 'UNK' } : { name: 'Unknown', code: 'UNK' },
          uploader: mat.uploader ? { full_name: mat.uploader.full_name } : null
        }));
      }
    } catch (e) {
      console.error('Backend fallback also failed:', e);
    }

    setMaterials(finalMaterials);
    setLoading(false);
  };

  const canAdd = role === 'teacher' || role === 'admin';

  const uploadFile = async (file?: File): Promise<string | null> => {
    const f = file ?? selectedFile;
    if (!f) return null;
    try {
      const base = import.meta.env.VITE_API_BASE_URL ?? '';
      const token = localStorage.getItem('token');
      const fd = new FormData();
      fd.append('file', f);
      const resp = await fetch(`${base}/files`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd
      });
      if (!resp.ok) {
        toast.error('File upload failed');
        return null;
      }
      const json = await resp.json();
      return json.file_url;
    } catch (e) {
      toast.error('File upload failed');
      return null;
    }
  };

  // Resolve file URLs (uploads are stored as '/uploads/<key>').
  // When running dev server (Vite) the frontend origin differs from backend so we
  // must resolve relative upload paths to the backend origin so links work correctly.
  const resolveFileUrl = (fileUrl?: string | null) => {
    if (!fileUrl) return null;
    if (/^https?:\/\//.test(fileUrl)) return fileUrl;
    // Replace '/uploads' with '/files' to match backend endpoint
    let resolvedUrl = fileUrl;
    if (fileUrl.startsWith('/uploads/')) {
      resolvedUrl = fileUrl.replace('/uploads/', '/files/');
    }
    const base = import.meta.env.VITE_API_BASE_URL ?? '';
    if (base) {
      try { return new URL(resolvedUrl, base).toString(); } catch (e) { /* fallthrough */ }
    }
    // Default to localhost:8082 backend origin if no base is configured
    return `${window.location.protocol}//${window.location.hostname}:8082${resolvedUrl}`;
  };

  const addMaterial = async () => {
    if (!newMaterial.title) {
      toast.error('Title is required');
      return;
    }

    let fileUrl = null;
    if (selectedFile) {
      const fu = await uploadFile();
      if (!fu) return;
      fileUrl = fu;
    }

    const payload = {
      title: newMaterial.title,
      description: newMaterial.description || null,
      file_url: fileUrl,
      file_type: selectedFile ? selectedFile.type.split('/')[1] : 'pdf',
      subject_id: newMaterial.subject_id ? parseInt(newMaterial.subject_id) : null,
      uploaded_by: profile?.id || null,
    };

    // Try Supabase first
    const { error } = await supabase.from('study_materials').insert(payload);

    if (error) {
      console.error('Supabase insert(study_materials) error:', error);

      // Try backend fallback
      const { data: backendData, error: backendError } = await postTable('study-materials', payload);
      if (!backendError) {
        toast.success('Study material added (via backend)');
        setDialogOpen(false);
        setNewMaterial({ title: '', description: '', subject_id: '' });
        setSelectedFile(null);
        fetchMaterials();
        return;
      }

      console.error('Backend postTable(study-materials) error:', backendError);
      if (backendError?.message?.toLowerCase?.().includes('table not allowed')) {
        toast.error('Backend refused access to the study-materials table. Check backend ALLOWED_TABLES and VITE_API_BASE_URL.');
      } else {
        toast.error(backendError?.message || error.message || 'Failed to add study material');
      }
      return;
    }

    toast.success('Study material added');
    setDialogOpen(false);
    setNewMaterial({ title: '', description: '', subject_id: '' });
    setSelectedFile(null);
    fetchMaterials();
  };

  const openEdit = (material: StudyMaterial) => {
    setEditingMaterial(material);
    const subjectId = subjects.find(s => s.name === material.subject?.name && s.code === material.subject?.code)?.id.toString() || '';
    setEditForm({
      title: material.title || '',
      description: material.description || '',
      subject_id: subjectId,
    });
    setEditSelectedFile(null);
    setEditDialogOpen(true);
  };

  const saveEdit = async () => {
    if (!editingMaterial) return;
    if (!editForm.title) {
      toast.error('Title is required');
      return;
    }

    let fileUrl = editingMaterial.file_url;
    if (editSelectedFile) {
      const fu = await uploadFile(editSelectedFile);
      if (!fu) return;
      fileUrl = fu;
    }

    const payload = {
      title: editForm.title,
      description: editForm.description || null,
      file_url: fileUrl,
      file_type: editSelectedFile ? editSelectedFile.type.split('/')[1] : editingMaterial.file_type,
      subject_id: editForm.subject_id ? parseInt(editForm.subject_id) : null,
    };

    const { data, error } = await putTable('study-materials', String(editingMaterial.id), payload);
    if (error) {
      toast.error(error.message || 'Failed to update study material');
      return;
    }
    toast.success('Study material updated');
    setEditDialogOpen(false);
    setEditingMaterial(null);
    fetchMaterials();
  };

  const confirmDelete = async (id: string | number) => {
    if (!confirm('Delete this study material? This cannot be undone.')) return;
    const { data, error } = await deleteTable('study-materials', String(id));
    if (error) {
      toast.error(error.message || 'Failed to delete study material');
      return;
    }
    toast.success('Study material deleted');
    fetchMaterials();
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-gray-200 rounded w-1/4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-32 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Study Materials</h1>
            <p className="text-muted-foreground">Access notes, assignments, and study resources</p>
          </div>
          {canAdd && (
            <div className="flex items-center gap-2">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Plus className="w-4 h-4" /> Add Material
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Study Material</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Input
                      placeholder="Title"
                      value={newMaterial.title}
                      onChange={(e) => setNewMaterial(prev => ({ ...prev, title: e.target.value }))}
                    />
                    <Textarea
                      placeholder="Description"
                      value={newMaterial.description}
                      onChange={(e) => setNewMaterial(prev => ({ ...prev, description: e.target.value }))}
                      rows={3}
                    />
                    <div>
                      <label className="block text-sm font-medium mb-1">Subject</label>
                      <Select value={newMaterial.subject_id} onValueChange={(value) => setNewMaterial(prev => ({ ...prev, subject_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select Subject" />
                        </SelectTrigger>
                        <SelectContent>
                          {subjects.map((subject) => (
                            <SelectItem key={subject.id} value={subject.id.toString()}>
                              {subject.name} ({subject.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Upload File</label>
                      <Input
                        type="file"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.ppt,.pptx"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={addMaterial} className="flex-1">Add</Button>
                      <Button
                        variant="ghost"
                        className="flex-1"
                        onClick={() => {
                          setDialogOpen(false);
                          setNewMaterial({ title: '', description: '', subject_id: '' });
                          setSelectedFile(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Study Material</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Input
                      value={editForm.title}
                      onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                    />
                    <Textarea
                      value={editForm.description}
                      onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                      rows={3}
                    />
                    <div>
                      <label className="block text-sm font-medium mb-1">Subject</label>
                      <Select value={editForm.subject_id} onValueChange={(value) => setEditForm(prev => ({ ...prev, subject_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select Subject" />
                        </SelectTrigger>
                        <SelectContent>
                          {subjects.map((subject) => (
                            <SelectItem key={subject.id} value={subject.id.toString()}>
                              {subject.name} ({subject.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Upload New File (optional)</label>
                      <Input
                        type="file"
                        onChange={(e) => setEditSelectedFile(e.target.files?.[0] || null)}
                        accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.ppt,.pptx"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={saveEdit} className="flex-1">Save</Button>
                      <Button
                        variant="ghost"
                        className="flex-1"
                        onClick={() => {
                          setEditDialogOpen(false);
                          setEditingMaterial(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>

        {materials.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="p-8 text-center">
              <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No study materials found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((material) => (
              <Card key={String(material.id)} className="shadow-card hover:shadow-elevated transition-shadow">
                <CardContent className="p-6">
                  <h3 className="font-semibold text-foreground">{material.title}</h3>
                  {material.subject && (
                    <div className="text-sm text-muted-foreground">
                      {material.subject.name} ({material.subject.code})
                    </div>
                  )}
                  {material.description && (
                    <p className="text-sm mt-2 text-muted-foreground line-clamp-3">
                      {material.description}
                    </p>
                  )}
                  {material.uploader && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Uploaded by {material.uploader.full_name}
                    </div>
                  )}
                  <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                    <div className="text-xs text-muted-foreground">
                      {material.created_at && new Date(material.created_at).toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-2">
                      {material.file_url && (
                        <Button size="sm" variant="outline" asChild>
                          <a
                            href={resolveFileUrl(material.file_url)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Download className="w-4 h-4 mr-1" /> View
                          </a>
                        </Button>
                      )}
                      {canAdd && (
                        <div>
                          <Button size="sm" variant="ghost" onClick={() => openEdit(material)}>
                            <Edit className="w-4 h-4 mr-1" /> Edit
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => confirmDelete(material.id)}>
                            <Trash className="w-4 h-4 mr-1" /> Delete
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Notes;
