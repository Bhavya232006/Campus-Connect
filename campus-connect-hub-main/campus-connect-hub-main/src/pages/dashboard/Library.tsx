import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FileText, Plus, Download, Edit, Trash } from 'lucide-react';
import { toast } from 'sonner';
import { getTable, postTable, putTable, deleteTable } from '@/lib/api';

interface LibraryItem {
  id: string;
  title: string;
  author?: string;
  isbn?: string;
  description?: string | null;
  file_url?: string | null;
  physical_location?: string | null;
  added_by?: string | null;
  created_at?: string;
}

const Library = () => {
  const { role, profile } = useAuth();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newItem, setNewItem] = useState({ title: '', author: '', isbn: '', description: '', physical_location: '', file_url: '' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LibraryItem | null>(null);
  const [editForm, setEditForm] = useState({ title: '', author: '', isbn: '', description: '', physical_location: '', file_url: '' });
  const [editSelectedFile, setEditSelectedFile] = useState<File | null>(null);

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async () => {
    // Try Supabase first
    const { data, error } = await supabase.from('library').select('*').order('created_at', { ascending: false });
    if (!error && data && (data as any[]).length > 0) {
      setItems(data as LibraryItem[]);
      setLoading(false);
      return;
    }

    // Fallback to backend
    try {
      const { data: backend, error: berr } = await getTable('library');
      if (!berr && backend && Array.isArray(backend)) {
        setItems(backend as LibraryItem[]);
      } else {
        setItems([]);
      }
    } catch (e) {
      setItems([]);
    }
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
      const resp = await fetch(`${base}/api/uploads`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : undefined, body: fd });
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
    // Prefix '/api' to '/uploads' URLs to match backend endpoint
    let resolvedUrl = fileUrl;
    if (fileUrl.startsWith('/uploads/')) {
      resolvedUrl = '/api' + fileUrl;
    }
    const base = import.meta.env.VITE_API_BASE_URL ?? '';
    if (base) {
      try { return new URL(resolvedUrl, base).toString(); } catch (e) { /* fallthrough */ }
    }
    // Default to localhost:8082 backend origin if no base is configured
    return `${window.location.protocol}//${window.location.hostname}:8082${resolvedUrl}`;
  };

  const addItem = async () => {
    if (!newItem.title) { toast.error('Title is required'); return; }
    let fileUrl = newItem.file_url;
    if (selectedFile) {
      const fu = await uploadFile();
      if (!fu) return;
      fileUrl = fu;
    }

    const payload = {
      title: newItem.title,
      author: newItem.author || null,
      isbn: newItem.isbn || null,
      description: newItem.description || null,
      file_url: fileUrl || null,
      physical_location: newItem.physical_location || null,
      added_by: profile?.id || null,
    };

    const { error } = await supabase.from('library').insert(payload);

    if (error) {
      // Log the Supabase error for easier debugging
      console.error('Supabase insert(library) error:', error);

      // Try the backend POST as a fallback (useful when Supabase table or RLS isn't available)
      const { data: backendData, error: backendError } = await postTable('library', payload);
      if (!backendError) {
        toast.success('Library item added (via backend)');
        setDialogOpen(false);
        setNewItem({ title: '', author: '', isbn: '', description: '', physical_location: '', file_url: '' });
        setSelectedFile(null);
        fetchItems();
        return;
      }

      // Both methods failed — surface the most informative message we have
      console.error('Backend postTable(library) error:', backendError);
      // If backend refuses due to table whitelist, show an actionable message
      if (backendError?.message?.toLowerCase?.().includes('table not allowed')) {
        toast.error('Backend refused access to the library table. Check backend ALLOWED_TABLES and VITE_API_BASE_URL.');
      } else {
        toast.error(backendError?.message || error.message || 'Failed to add library item');
      }
      return;
    }

    toast.success('Library item added');
    setDialogOpen(false);
    setNewItem({ title: '', author: '', isbn: '', description: '', physical_location: '', file_url: '' });
    setSelectedFile(null);
    fetchItems();
  };

  const openEdit = (item: LibraryItem) => {
    setEditingItem(item);
    setEditForm({
      title: item.title || '',
      author: item.author || '',
      isbn: item.isbn || '',
      description: item.description || '',
      physical_location: item.physical_location || '',
      file_url: item.file_url || '',
    });
    setEditSelectedFile(null);
    setEditDialogOpen(true);
  };

  const saveEdit = async () => {
    if (!editingItem) return;
    if (!editForm.title) { toast.error('Title is required'); return; }
    let fileUrl = editForm.file_url;
    if (editSelectedFile) {
      const fu = await uploadFile(editSelectedFile);
      if (!fu) return;
      fileUrl = fu;
    }

    const payload = {
      title: editForm.title,
      author: editForm.author || null,
      isbn: editForm.isbn || null,
      description: editForm.description || null,
      file_url: fileUrl || null,
      physical_location: editForm.physical_location || null,
      added_by: editingItem.added_by || null,
    };

    const { data, error } = await putTable('library', String(editingItem.id), payload);
    if (error) {
      toast.error(error.message || 'Failed to update library item');
      return;
    }
    toast.success('Library item updated');
    setEditDialogOpen(false);
    setEditingItem(null);
    fetchItems();
  };

  const confirmDelete = async (id: string | number) => {
    if (!confirm('Delete this library item? This cannot be undone.')) return;
    const { data, error } = await deleteTable('library', String(id));
    if (error) {
      toast.error(error.message || 'Failed to delete library item');
      return;
    }
    toast.success('Library item deleted');
    fetchItems();
  };

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Library</h1>
            <p className="text-muted-foreground">Catalog of books and e-resources</p>
          </div>
          {canAdd && (
            <div className="flex items-center gap-2">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2"><Plus className="w-4 h-4" /> Add Item</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Library Item</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Input placeholder="Title" value={newItem.title} onChange={(e) => setNewItem(prev => ({ ...prev, title: e.target.value }))} />
                    <Input placeholder="Author" value={newItem.author} onChange={(e) => setNewItem(prev => ({ ...prev, author: e.target.value }))} />
                    <Textarea placeholder="Description" value={newItem.description} onChange={(e) => setNewItem(prev => ({ ...prev, description: e.target.value }))} rows={3} />
                    <div>
                      <label className="block text-sm font-medium mb-1">Upload File (optional)</label>
                      <Input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png" />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={addItem} className="flex-1">Add</Button>
                      <Button variant="ghost" className="flex-1" onClick={() => { setDialogOpen(false); setNewItem({ title: '', author: '', isbn: '', description: '', physical_location: '', file_url: '' }); setSelectedFile(null); }}>Cancel</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Library Item</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Input value={editForm.title} onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))} />
                    <Input value={editForm.author} onChange={(e) => setEditForm(prev => ({ ...prev, author: e.target.value }))} />
                    <Textarea value={editForm.description} onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))} rows={3} />
                    <div>
                      <label className="block text-sm font-medium mb-1">Upload New File (optional)</label>
                      <Input type="file" onChange={(e) => setEditSelectedFile(e.target.files?.[0] || null)} accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png" />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={saveEdit} className="flex-1">Save</Button>
                      <Button variant="ghost" className="flex-1" onClick={() => { setEditDialogOpen(false); setEditingItem(null); }}>Cancel</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="p-8 text-center">
              <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No library items found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((it) => (
              <Card key={String(it.id)} className="shadow-card hover:shadow-elevated transition-shadow">
                <CardContent className="p-6">
                  <h3 className="font-semibold text-foreground">{it.title}</h3>
                  {it.author && <div className="text-sm text-muted-foreground">By {it.author}</div>}
                  {it.isbn && <div className="text-xs text-muted-foreground">ISBN: {it.isbn}</div>}
                  {it.description && <p className="text-sm mt-2 text-muted-foreground line-clamp-3">{it.description}</p>}
                  <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                    <div className="text-xs text-muted-foreground">{it.physical_location}</div>
                    <div className="flex items-center gap-2">
                      {it.file_url && (
                        <Button size="sm" variant="outline" asChild>
                          <a href={resolveFileUrl(it.file_url)} target="_blank" rel="noreferrer"><Download className="w-4 h-4 mr-1" /> View</a>
                        </Button>
                      )}
                      {canAdd && (
                        <div>
                          <Button size="sm" variant="ghost" onClick={() => openEdit(it)}><Edit className="w-4 h-4 mr-1" /> Edit</Button>
                          <Button size="sm" variant="destructive" onClick={() => confirmDelete(it.id)}><Trash className="w-4 h-4 mr-1" /> Delete</Button>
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

export default Library;
