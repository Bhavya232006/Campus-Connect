import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertCircle, CheckCircle2, Clock, MessageSquare, Plus, Search, Filter } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getTable, postTable } from '@/lib/api';

interface Grievance {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  student_id: string;
  assigned_to?: string;
  response?: string;
  student?: {
    full_name: string;
    student_id: string;
  };
}

const Grievances = () => {
  const { user, role, profile } = useAuth();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showResponseDialog, setShowResponseDialog] = useState(false);
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('medium');
  const [response, setResponse] = useState('');

  useEffect(() => {
    loadGrievances();
  }, [role, user]);

  const loadGrievances = async () => {
    try {
      setLoading(true);
      let query = {};

      if (role === 'student' && user?.email) {
        query = { student_email: user.email };
      }

      const { data, error } = await getTable('grievances', query);
      if (error) throw new Error(error.message || 'Failed to load grievances');

      setGrievances(data || []);
    } catch (err) {
      console.error('Error loading grievances:', err);
      toast.error('Failed to load grievances');
    } finally {
      setLoading(false);
    }
  };

  const submitGrievance = async () => {
    if (!title.trim() || !description.trim() || !category) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const { error } = await postTable('grievances', {
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        student_id: user?.id,
        status: 'pending'
      });

      if (error) throw new Error(error.message || 'Failed to submit grievance');

      toast.success('Grievance submitted successfully');
      setShowCreateDialog(false);
      resetForm();
      loadGrievances();
    } catch (err: any) {
      console.error('Error submitting grievance:', err);
      toast.error(err.message || 'Failed to submit grievance');
    }
  };

  const updateGrievanceStatus = async (grievanceId: string, newStatus: string, responseText?: string) => {
    try {
      const updateData: any = { status: newStatus };
      if (responseText) updateData.response = responseText;
      if (role === 'admin') updateData.assigned_to = user?.id;

      const { error } = await postTable(`grievances/${grievanceId}`, updateData, 'PUT');

      if (error) throw new Error(error.message || 'Failed to update grievance');

      toast.success('Grievance updated successfully');
      setShowResponseDialog(false);
      setSelectedGrievance(null);
      setResponse('');
      loadGrievances();
    } catch (err: any) {
      console.error('Error updating grievance:', err);
      toast.error(err.message || 'Failed to update grievance');
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategory('');
    setPriority('medium');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'in-progress':
        return <AlertCircle className="w-4 h-4 text-blue-500" />;
      case 'resolved':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'closed':
        return <CheckCircle2 className="w-4 h-4 text-gray-500" />;
      default:
        return <AlertCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      'in-progress': 'bg-blue-100 text-blue-800',
      resolved: 'bg-green-100 text-green-800',
      closed: 'bg-gray-100 text-gray-800',
    };
    return variants[status] || 'bg-gray-100 text-gray-800';
  };

  const getPriorityBadge = (priority: string) => {
    const variants: Record<string, string> = {
      low: 'bg-gray-100 text-gray-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      urgent: 'bg-red-100 text-red-800',
    };
    return variants[priority] || 'bg-gray-100 text-gray-800';
  };

  const filteredGrievances = grievances.filter(grievance => {
    const matchesSearch = grievance.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         grievance.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || grievance.status === statusFilter;
    const matchesCategory = categoryFilter === 'all' || grievance.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const categories = ['Academic', 'Facilities', 'Administration', 'Other'];
  const priorities = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'urgent', label: 'Urgent' }
  ];
  const statuses = [
    { value: 'pending', label: 'Pending' },
    { value: 'in-progress', label: 'In Progress' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'closed', label: 'Closed' }
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  // Student View
  if (role === 'student') {
    return (
      <DashboardLayout>
        <div className="p-6 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-foreground">My Grievances</h1>
              <p className="text-muted-foreground">Submit and track your complaints</p>
            </div>
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  New Grievance
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Submit New Grievance</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Brief title for your grievance"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category">Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(cat => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="priority">Priority</Label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {priorities.map(p => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detailed description of your grievance"
                      rows={4}
                    />
                  </div>
                  <div className="flex gap-2 pt-4">
                    <Button onClick={submitGrievance} className="flex-1">
                      Submit Grievance
                    </Button>
                    <Button variant="outline" onClick={() => setShowCreateDialog(false)} className="flex-1">
                      Cancel
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Grievances List */}
          <div className="space-y-4">
            {filteredGrievances.length === 0 ? (
              <Card className="shadow-card">
                <CardContent className="p-8 text-center">
                  <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No grievances found</p>
                </CardContent>
              </Card>
            ) : (
              filteredGrievances.map((grievance) => (
                <Card key={grievance.id} className="shadow-card">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="font-semibold text-foreground mb-2">{grievance.title}</h3>
                        <div className="flex items-center gap-2 mb-2">
                          <Badge className={getStatusBadge(grievance.status)}>
                            {getStatusIcon(grievance.status)}
                            <span className="ml-1 capitalize">{grievance.status}</span>
                          </Badge>
                          <Badge className={getPriorityBadge(grievance.priority)}>
                            {grievance.priority}
                          </Badge>
                          <Badge variant="outline">{grievance.category}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Submitted on {format(new Date(grievance.created_at), 'MMM d, yyyy')}
                        </p>
                      </div>
                    </div>
                    <p className="text-muted-foreground mb-4">{grievance.description}</p>
                    {grievance.response && (
                      <div className="bg-secondary/50 p-4 rounded-lg">
                        <p className="text-sm font-medium text-foreground mb-2">Response:</p>
                        <p className="text-sm text-muted-foreground">{grievance.response}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Admin/Teacher View
  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Grievance Management</h1>
            <p className="text-muted-foreground">Manage and respond to student grievances</p>
          </div>
        </div>

        {/* Filters */}
        <Card className="shadow-card">
          <CardContent className="p-4">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search grievances..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {statuses.map(status => (
                    <SelectItem key={status.value} value={status.value}>{status.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Grievances Table */}
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>All Grievances ({filteredGrievances.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredGrievances.map((grievance) => (
                  <TableRow key={grievance.id}>
                    <TableCell className="font-medium">{grievance.title}</TableCell>
                    <TableCell>{grievance.student?.full_name || 'Unknown'}</TableCell>
                    <TableCell>{grievance.category}</TableCell>
                    <TableCell>
                      <Badge className={getPriorityBadge(grievance.priority)}>
                        {grievance.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusBadge(grievance.status)}>
                        {getStatusIcon(grievance.status)}
                        <span className="ml-1 capitalize">{grievance.status}</span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(grievance.created_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              View Details
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-lg">
                            <DialogHeader>
                              <DialogTitle>{grievance.title}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div>
                                <p className="text-sm font-medium text-foreground mb-2">Description:</p>
                                <p className="text-sm text-muted-foreground">{grievance.description}</p>
                              </div>
                              <div className="flex gap-2">
                                <Badge className={getStatusBadge(grievance.status)}>
                                  {grievance.status}
                                </Badge>
                                <Badge className={getPriorityBadge(grievance.priority)}>
                                  {grievance.priority}
                                </Badge>
                                <Badge variant="outline">{grievance.category}</Badge>
                              </div>
                              {grievance.response && (
                                <div className="bg-secondary/50 p-4 rounded-lg">
                                  <p className="text-sm font-medium text-foreground mb-2">Response:</p>
                                  <p className="text-sm text-muted-foreground">{grievance.response}</p>
                                </div>
                              )}
                            </div>
                          </DialogContent>
                        </Dialog>

                        {role === 'admin' && (
                          <Dialog open={showResponseDialog && selectedGrievance?.id === grievance.id} onOpenChange={(open) => {
                            setShowResponseDialog(open);
                            if (open) setSelectedGrievance(grievance);
                            else {
                              setSelectedGrievance(null);
                              setResponse('');
                            }
                          }}>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                Respond
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md">
                              <DialogHeader>
                                <DialogTitle>Respond to Grievance</DialogTitle>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <Label htmlFor="response">Response</Label>
                                  <Textarea
                                    id="response"
                                    value={response}
                                    onChange={(e) => setResponse(e.target.value)}
                                    placeholder="Enter your response..."
                                    rows={4}
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    onClick={() => updateGrievanceStatus(grievance.id, 'resolved', response)}
                                    disabled={!response.trim()}
                                  >
                                    Resolve
                                  </Button>
                                  <Button
                                    variant="outline"
                                    onClick={() => updateGrievanceStatus(grievance.id, 'in-progress')}
                                  >
                                    Mark In Progress
                                  </Button>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Grievances;
