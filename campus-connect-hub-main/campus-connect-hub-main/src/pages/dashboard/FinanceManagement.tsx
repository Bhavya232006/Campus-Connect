import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DollarSign, CreditCard, Banknote, TrendingUp, Plus, Search, Filter, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getTable, postTable, deleteTable } from '@/lib/api';

interface PaymentMode {
  id: string;
  type: 'bank' | 'razorpay' | 'upi';
  name: string;
  details: string;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
  // Razorpay specific fields
  razorpay_key_id?: string;
  razorpay_key_secret?: string;
  // UPI specific fields
  upi_id?: string;
  upi_merchant_name?: string;
}

interface FeeRecord {
  id: string;
  student_id: string;
  amount: number;
  fee_type: string;
  status: 'pending' | 'paid' | 'overdue';
  due_date: string;
  paid_date?: string;
  payment_mode?: string;
  student?: {
    full_name: string;
    student_id: string;
  };
}

interface Student {
  id: string;
  full_name: string;
  student_id: string;
  email: string;
  department: string;
}

interface AllowedEmail {
  id: string;
  email: string;
  role: string;
  allowed_by: string | null;
  is_used: boolean;
}

const FinanceManagement = () => {
  const { user } = useAuth();
  const [paymentModes, setPaymentModes] = useState<PaymentMode[]>([]);
  const [feeRecords, setFeeRecords] = useState<FeeRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAddPaymentMode, setShowAddPaymentMode] = useState(false);
  const [showAddFee, setShowAddFee] = useState(false);
  const [newPaymentMode, setNewPaymentMode] = useState({
    type: 'bank' as 'bank' | 'razorpay' | 'upi',
    name: '',
    details: '',
    razorpay_key_id: '',
    razorpay_key_secret: '',
    upi_id: '',
    upi_merchant_name: ''
  });
  const [newFee, setNewFee] = useState({
    student_id: '',
    amount: '',
    fee_type: '',
    due_date: '',
    department: ''
  });
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [allowedEmails, setAllowedEmails] = useState<AllowedEmail[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [paymentModesRes, feeRecordsRes, studentsRes, allowedEmailsRes] = await Promise.all([
        getTable('payment_modes'),
        getTable('fees'),
        getTable('profiles', { role: 'student' }),
        getTable('allowed_emails')
      ]);

      // Join fee records with student information
      const feesData = feeRecordsRes.data || [];
      const studentsData = studentsRes.data || [];
      const feesWithStudents = feesData.map((fee: any) => ({
        ...fee,
        student: studentsData.find((student: any) => student.student_id === fee.student_id)
      }));

      setPaymentModes(paymentModesRes.data || []);
      setFeeRecords(feesWithStudents);
      setStudents(studentsData);
      setAllowedEmails(allowedEmailsRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddPaymentMode = async () => {
    try {
      await postTable('payment_modes', newPaymentMode);
      toast.success('Payment mode added successfully');
      setShowAddPaymentMode(false);
      setNewPaymentMode({
        type: 'bank',
        name: '',
        details: '',
        razorpay_key_id: '',
        razorpay_key_secret: '',
        upi_id: '',
        upi_merchant_name: ''
      });
      fetchData();
    } catch (error) {
      console.error('Error adding payment mode:', error);
      toast.error('Failed to add payment mode');
    }
  };

  const handleAddFee = async () => {
    try {
      await postTable('fees', {
        ...newFee,
        amount: parseFloat(newFee.amount),
        status: 'pending'
      });
      toast.success('Fee added successfully');
      setShowAddFee(false);
      setNewFee({
        student_id: '',
        amount: '',
        fee_type: '',
        due_date: '',
        department: ''
      });
      fetchData();
    } catch (error) {
      console.error('Error adding fee:', error);
      toast.error('Failed to add fee');
    }
  };

  const handleDeleteTestUsers = async () => {
    const testUsers = allowedEmails.filter(email => email.allowed_by === null);
    if (testUsers.length === 0) {
      toast.info('No test user IDs found to delete');
      return;
    }

    let successCount = 0;
    let errorCount = 0;

    // Delete each test user
    for (const user of testUsers) {
      try {
        const result = await deleteTable('allowed_emails', user.id);
        if (result.error) {
          console.error('Error deleting user:', user.email, result.error);
          errorCount++;
        } else {
          successCount++;
        }
      } catch (error) {
        console.error('Exception deleting user:', user.email, error);
        errorCount++;
      }
    }

    // Always refresh data to show current state
    fetchData();

    if (successCount > 0) {
      toast.success(`Successfully deleted ${successCount} test user IDs`);
    }
    if (errorCount > 0) {
      toast.error(`Failed to delete ${errorCount} test user IDs. Check console for details.`);
    }
  };

  const filteredFeeRecords = feeRecords.filter(record => {
    const matchesSearch = record.student?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.student?.student_id?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || record.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const variants = {
      paid: 'default',
      pending: 'secondary',
      overdue: 'destructive'
    } as const;
    return <Badge variant={variants[status as keyof typeof variants] || 'secondary'}>{status}</Badge>;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading...</div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Finance Management</h1>
        </div>

        {/* Payment Modes Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Payment Modes
              </CardTitle>
              <Dialog open={showAddPaymentMode} onOpenChange={setShowAddPaymentMode}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Payment Mode
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Payment Mode</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="type">Type</Label>
                      <Select value={newPaymentMode.type} onValueChange={(value: any) => setNewPaymentMode(prev => ({ ...prev, type: value }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bank">Bank Transfer</SelectItem>
                          <SelectItem value="razorpay">Razorpay</SelectItem>
                          <SelectItem value="upi">UPI</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        value={newPaymentMode.name}
                        onChange={(e) => setNewPaymentMode(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Enter payment mode name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="details">Details</Label>
                      <Input
                        id="details"
                        value={newPaymentMode.details}
                        onChange={(e) => setNewPaymentMode(prev => ({ ...prev, details: e.target.value }))}
                        placeholder="Enter payment details"
                      />
                    </div>

                    {/* Razorpay specific fields */}
                    {newPaymentMode.type === 'razorpay' && (
                      <>
                        <div>
                          <Label htmlFor="razorpay_key_id">Razorpay Key ID</Label>
                          <Input
                            id="razorpay_key_id"
                            value={newPaymentMode.razorpay_key_id}
                            onChange={(e) => setNewPaymentMode(prev => ({ ...prev, razorpay_key_id: e.target.value }))}
                            placeholder="Enter Razorpay Key ID"
                          />
                        </div>
                        <div>
                          <Label htmlFor="razorpay_key_secret">Razorpay Key Secret</Label>
                          <Input
                            id="razorpay_key_secret"
                            type="password"
                            value={newPaymentMode.razorpay_key_secret}
                            onChange={(e) => setNewPaymentMode(prev => ({ ...prev, razorpay_key_secret: e.target.value }))}
                            placeholder="Enter Razorpay Key Secret"
                          />
                        </div>
                      </>
                    )}

                    {/* UPI specific fields */}
                    {newPaymentMode.type === 'upi' && (
                      <>
                        <div>
                          <Label htmlFor="upi_id">UPI ID</Label>
                          <Input
                            id="upi_id"
                            value={newPaymentMode.upi_id}
                            onChange={(e) => setNewPaymentMode(prev => ({ ...prev, upi_id: e.target.value }))}
                            placeholder="Enter UPI ID (e.g., merchant@paytm)"
                          />
                        </div>
                        <div>
                          <Label htmlFor="upi_merchant_name">Merchant Name</Label>
                          <Input
                            id="upi_merchant_name"
                            value={newPaymentMode.upi_merchant_name}
                            onChange={(e) => setNewPaymentMode(prev => ({ ...prev, upi_merchant_name: e.target.value }))}
                            placeholder="Enter merchant display name"
                          />
                        </div>
                      </>
                    )}

                    <Button onClick={handleAddPaymentMode} className="w-full">
                      Add Payment Mode
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {paymentModes.map((mode) => (
                <Card key={mode.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold">{mode.name}</h3>
                        <p className="text-sm text-muted-foreground">{mode.details}</p>

                        {/* Razorpay specific display */}
                        {mode.type === 'razorpay' && mode.razorpay_key_id && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Key ID: {mode.razorpay_key_id.substring(0, 8)}...
                          </p>
                        )}

                        {/* UPI specific display */}
                        {mode.type === 'upi' && mode.upi_id && (
                          <div className="text-xs text-muted-foreground mt-1">
                            <p>UPI: {mode.upi_id}</p>
                            {mode.upi_merchant_name && <p>Merchant: {mode.upi_merchant_name}</p>}
                          </div>
                        )}

                        <Badge variant={mode.is_active ? 'default' : 'secondary'} className="mt-2">
                          {mode.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <div className="text-2xl ml-4">
                        {mode.type === 'bank' && <Banknote className="h-8 w-8" />}
                        {mode.type === 'razorpay' && <CreditCard className="h-8 w-8" />}
                        {mode.type === 'upi' && <DollarSign className="h-8 w-8" />}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Fee Records Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Fee Records
              </CardTitle>
              <Dialog open={showAddFee} onOpenChange={setShowAddFee}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Fee
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Fee Record</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="department">Department</Label>
                      <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select department first" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Departments</SelectItem>
                          {[...new Set(students.map(student => student.department))].map((dept) => (
                            <SelectItem key={dept} value={dept}>
                              {dept}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="student">Student</Label>
                      <Select value={newFee.student_id} onValueChange={(value) => setNewFee(prev => ({ ...prev, student_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a student" />
                        </SelectTrigger>
                        <SelectContent>
                          {students
                            .filter(student => selectedDepartment === 'all' || student.department === selectedDepartment)
                            .map((student) => (
                            <SelectItem key={student.id} value={student.student_id}>
                              {student.full_name} ({student.student_id}) - {student.email} - {student.department}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="amount">Amount</Label>
                      <Input
                        id="amount"
                        type="number"
                        value={newFee.amount}
                        onChange={(e) => setNewFee(prev => ({ ...prev, amount: e.target.value }))}
                        placeholder="Enter amount"
                      />
                    </div>
                    <div>
                      <Label htmlFor="fee_type">Fee Type</Label>
                      <Input
                        id="fee_type"
                        value={newFee.fee_type}
                        onChange={(e) => setNewFee(prev => ({ ...prev, fee_type: e.target.value }))}
                        placeholder="Enter fee type"
                      />
                    </div>
                    <div>
                      <Label htmlFor="due_date">Due Date</Label>
                      <Input
                        id="due_date"
                        type="date"
                        value={newFee.due_date}
                        onChange={(e) => setNewFee(prev => ({ ...prev, due_date: e.target.value }))}
                      />
                    </div>
                    <Button onClick={handleAddFee} className="w-full">
                      Add Fee
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by student name or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Fee Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredFeeRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{record.student?.full_name}</div>
                          <div className="text-sm text-muted-foreground">{record.student?.student_id}</div>
                        </div>
                      </TableCell>
                      <TableCell>₹{record.amount}</TableCell>
                      <TableCell>{record.fee_type}</TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell>{format(new Date(record.due_date), 'dd/MM/yyyy')}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Test User Management Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Test User Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Test user IDs are emails that were not created by admin. These can be safely deleted to clean up the system.
              </p>
              <div className="flex items-center gap-4">
                <Button
                  variant="destructive"
                  onClick={handleDeleteTestUsers}
                  disabled={loading}
                >
                  Delete Test User IDs
                </Button>
                <span className="text-sm text-muted-foreground">
                  {allowedEmails.filter(email => email.allowed_by === null).length} test user IDs found
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default FinanceManagement;
