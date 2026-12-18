import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { getTable, postTable } from '@/lib/api';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Package, Plus, Search, Eye, CheckCircle, XCircle, MapPin, Calendar, User } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface LostItem {
  id: string;
  item_name: string;
  description: string | null;
  category: string;
  location_found: string | null;
  found_date: string;
  status: 'found' | 'claimed' | 'returned';
  reported_by?: { full_name: string };
  claimed_by?: { full_name: string };
  created_at: string;
}

const LostFound = () => {
  const { user, role } = useAuth();
  const [items, setItems] = useState<LostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [newItem, setNewItem] = useState({
    item_name: '',
    description: '',
    category: 'electronics',
    location_found: '',
    found_date: '',
  });

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    // Try Supabase first (fast, client-side)
    const { data, error } = await supabase
      .from('lost_found')
      .select('*, reported_by:profiles!lost_found_reported_by_fkey(full_name), claimed_by:profiles!lost_found_claimed_by_fkey(full_name)')
      .order('created_at', { ascending: false });

    if (!error && data && (data as any[]).length > 0) {
      setItems(data as unknown as LostItem[]);
      setLoading(false);
      return;
    }

    // Fallback: backend table API
    try {
      const { data: backendItems, error: backendErr } = await getTable('lost_found');
      if (!backendErr && backendItems && Array.isArray(backendItems)) {
        const mapped = (backendItems as any[]).map((item) => ({
          id: item.id,
          item_name: item.item_name,
          description: item.description || null,
          category: item.category,
          location_found: item.location_found || null,
          found_date: item.found_date,
          status: item.status,
          created_at: item.created_at || item.createdAt || '',
          reported_by: item.reported_by ? { full_name: item.reported_by_name || String(item.reported_by) } : undefined,
          claimed_by: item.claimed_by ? { full_name: item.claimed_by_name || String(item.claimed_by) } : undefined,
        })) as LostItem[];
        setItems(mapped);
      } else {
        setItems([]);
      }
    } catch (e) {
      setItems([]);
    }
    setLoading(false);
  };

  const createItem = async () => {
    if (!newItem.item_name || !newItem.location_found || !newItem.found_date) {
      toast.error('Please fill all required fields');
      return;
    }

    const payload: any = {
      item_name: newItem.item_name,
      description: newItem.description || null,
      category: newItem.category,
      location_found: newItem.location_found,
      found_date: newItem.found_date,
      status: 'found',
      reported_by: user?.id,
    };

    const { error } = await supabase.from('lost_found').insert(payload);

    if (error) {
      toast.error(error.message || 'Failed to report item');
    } else {
      toast.success('Item reported successfully');
      // Mirror to backend
      try {
        await postTable('lost_found', payload);
      } catch (e) {
        console.warn('Failed to mirror item to backend:', e);
      }
      setDialogOpen(false);
      setNewItem({
        item_name: '',
        description: '',
        category: 'electronics',
        location_found: '',
        found_date: '',
      });
      fetchItems();
    }
  };

  const updateItemStatus = async (itemId: string, newStatus: 'found' | 'claimed' | 'returned') => {
    const { error } = await supabase
      .from('lost_found')
      .update({
        status: newStatus,
        claimed_by: newStatus === 'claimed' ? user?.id : null
      })
      .eq('id', itemId);

    if (error) {
      toast.error('Failed to update item status');
    } else {
      toast.success('Item status updated successfully');
      fetchItems();
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      found: 'bg-primary/10 text-primary',
      claimed: 'bg-success/10 text-success',
      returned: 'bg-muted text-muted-foreground',
    };
    return styles[status] || 'bg-muted text-muted-foreground';
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      electronics: '📱',
      books: '📚',
      clothing: '👕',
      accessories: '👜',
      documents: '📄',
      keys: '🔑',
      other: '📦',
    };
    return icons[category] || '📦';
  };

  const filteredItems = items.filter(item => {
    const matchesSearch = item.item_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
    const matchesCategory = filterCategory === 'all' || item.category === filterCategory;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const canReport = role === 'teacher' || role === 'admin';
  const canClaim = role === 'student' || role === 'teacher' || role === 'parent';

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
            <h1 className="text-2xl font-bold text-foreground">Lost & Found</h1>
            <p className="text-muted-foreground">Report and claim lost items</p>
          </div>
          {canReport && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  Report Found Item
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Report Found Item</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-foreground">Item Name</label>
                    <Input
                      value={newItem.item_name}
                      onChange={(e) => setNewItem(prev => ({ ...prev, item_name: e.target.value }))}
                      placeholder="e.g., iPhone 12 Pro"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Description</label>
                    <Textarea
                      value={newItem.description}
                      onChange={(e) => setNewItem(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Additional details about the item"
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Category</label>
                    <Select
                      value={newItem.category}
                      onValueChange={(value) => setNewItem(prev => ({ ...prev, category: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="electronics">Electronics</SelectItem>
                        <SelectItem value="books">Books</SelectItem>
                        <SelectItem value="clothing">Clothing</SelectItem>
                        <SelectItem value="accessories">Accessories</SelectItem>
                        <SelectItem value="documents">Documents</SelectItem>
                        <SelectItem value="keys">Keys</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Location Found</label>
                    <Input
                      value={newItem.location_found}
                      onChange={(e) => setNewItem(prev => ({ ...prev, location_found: e.target.value }))}
                      placeholder="e.g., Library, Room 101"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Date Found</label>
                    <Input
                      type="date"
                      value={newItem.found_date}
                      onChange={(e) => setNewItem(prev => ({ ...prev, found_date: e.target.value }))}
                    />
                  </div>
                  <Button onClick={createItem} className="w-full">
                    Report Item
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Search and Filters */}
        <Card className="shadow-card">
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    placeholder="Search items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-full md:w-40">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="found">Found</SelectItem>
                  <SelectItem value="claimed">Claimed</SelectItem>
                  <SelectItem value="returned">Returned</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-full md:w-40">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="electronics">Electronics</SelectItem>
                  <SelectItem value="books">Books</SelectItem>
                  <SelectItem value="clothing">Clothing</SelectItem>
                  <SelectItem value="accessories">Accessories</SelectItem>
                  <SelectItem value="documents">Documents</SelectItem>
                  <SelectItem value="keys">Keys</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Items List */}
        {filteredItems.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="p-8 text-center">
              <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No items found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredItems.map((item) => (
              <Card key={item.id} className="shadow-card hover:shadow-elevated transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-lg bg-secondary flex items-center justify-center text-2xl">
                      {getCategoryIcon(item.category)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <div>
                          <h3 className="font-semibold text-lg text-foreground">{item.item_name}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge className={getStatusBadge(item.status)}>
                              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                            </Badge>
                            <Badge variant="outline">
                              {item.category.charAt(0).toUpperCase() + item.category.slice(1)}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {item.status === 'found' && canClaim && (
                            <Button
                              size="sm"
                              onClick={() => updateItemStatus(item.id, 'claimed')}
                              className="gap-1"
                            >
                              <CheckCircle className="w-4 h-4" />
                              Claim
                            </Button>
                          )}
                          {item.status === 'claimed' && role === 'admin' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateItemStatus(item.id, 'returned')}
                              className="gap-1"
                            >
                              <XCircle className="w-4 h-4" />
                              Mark Returned
                            </Button>
                          )}
                        </div>
                      </div>
                      {item.description && (
                        <p className="text-muted-foreground mb-3">{item.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          <span>{item.location_found}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{format(new Date(item.found_date), 'MMM d, yyyy')}</span>
                        </div>
                        {item.reported_by && (
                          <div className="flex items-center gap-1">
                            <User className="w-4 h-4" />
                            <span>Reported by {item.reported_by.full_name}</span>
                          </div>
                        )}
                        {item.claimed_by && (
                          <div className="flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" />
                            <span>Claimed by {item.claimed_by.full_name}</span>
                          </div>
                        )}
                      </div>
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

export default LostFound;
