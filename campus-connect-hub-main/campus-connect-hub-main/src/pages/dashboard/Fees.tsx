import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CreditCard, CheckCircle2, Clock, AlertTriangle, IndianRupee } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { toast } from 'sonner';

interface Fee {
  id: string;
  fee_type: string;
  amount: number;
  due_date: string;
  paid_amount: number;
  status: string;
  paid_at: string | null;
  created_at: string;
}

const Fees = () => {
  const { user, role } = useAuth();
  const [fees, setFees] = useState<Fee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFees();
  }, []);

  const fetchFees = async () => {
    const { data, error } = await supabase
      .from('fees')
      .select('*')
      .eq('student_id', user?.id)
      .order('due_date', { ascending: true });
    
    if (!error && data) {
      setFees(data);
    }
    setLoading(false);
  };

  const calculateStats = () => {
    const totalAmount = fees.reduce((sum, fee) => sum + fee.amount, 0);
    const paidAmount = fees.reduce((sum, fee) => sum + fee.paid_amount, 0);
    const pendingAmount = totalAmount - paidAmount;
    const pendingCount = fees.filter(f => f.status !== 'paid').length;
    const overdueCount = fees.filter(f => f.status === 'overdue' || (f.status !== 'paid' && isPast(new Date(f.due_date)))).length;
    
    return { totalAmount, paidAmount, pendingAmount, pendingCount, overdueCount };
  };

  const getStatusBadge = (fee: Fee) => {
    const styles: Record<string, string> = {
      paid: 'bg-success/10 text-success',
      partial: 'bg-warning/10 text-warning',
      pending: 'bg-muted text-muted-foreground',
      overdue: 'bg-destructive/10 text-destructive',
    };
    
    let status = fee.status;
    if (status !== 'paid' && isPast(new Date(fee.due_date))) {
      status = 'overdue';
    }
    
    return { 
      label: status.charAt(0).toUpperCase() + status.slice(1),
      class: styles[status] || styles.pending 
    };
  };

  const getStatusIcon = (fee: Fee) => {
    if (fee.status === 'paid') {
      return <CheckCircle2 className="w-5 h-5 text-success" />;
    }
    if (fee.status === 'overdue' || isPast(new Date(fee.due_date))) {
      return <AlertTriangle className="w-5 h-5 text-destructive" />;
    }
    return <Clock className="w-5 h-5 text-warning" />;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getFeeTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      tuition: 'Tuition Fee',
      exam: 'Examination Fee',
      library: 'Library Fee',
      lab: 'Laboratory Fee',
      hostel: 'Hostel Fee',
      other: 'Other Fee',
    };
    return labels[type] || type;
  };

  const stats = calculateStats();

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
      <div>
        <h1 className="text-2xl font-bold text-foreground">Fee Payment</h1>
        <p className="text-muted-foreground">View and manage your fee payments</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <IndianRupee className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">{formatCurrency(stats.totalAmount)}</p>
                <p className="text-sm text-muted-foreground">Total Fees</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-success" />
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">{formatCurrency(stats.paidAmount)}</p>
                <p className="text-sm text-muted-foreground">Paid</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                <Clock className="w-5 h-5 text-warning" />
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">{formatCurrency(stats.pendingAmount)}</p>
                <p className="text-sm text-muted-foreground">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">{stats.overdueCount}</p>
                <p className="text-sm text-muted-foreground">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Overall Progress */}
      {stats.totalAmount > 0 && (
        <Card className="shadow-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">Payment Progress</span>
              <span className="text-sm text-muted-foreground">
                {Math.round((stats.paidAmount / stats.totalAmount) * 100)}% Complete
              </span>
            </div>
            <Progress value={(stats.paidAmount / stats.totalAmount) * 100} className="h-3" />
          </CardContent>
        </Card>
      )}

      {/* Fees List */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Fee Details</CardTitle>
        </CardHeader>
        <CardContent>
          {fees.length === 0 ? (
            <div className="text-center py-8">
              <CreditCard className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No fee records found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {fees.map((fee) => {
                const status = getStatusBadge(fee);
                const progress = (fee.paid_amount / fee.amount) * 100;
                
                return (
                  <div key={fee.id} className="p-4 rounded-lg bg-secondary/50">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(fee)}
                        <div>
                          <p className="font-semibold text-foreground">{getFeeTypeLabel(fee.fee_type)}</p>
                          <p className="text-sm text-muted-foreground">
                            Due: {format(new Date(fee.due_date), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                      <Badge className={status.class}>{status.label}</Badge>
                    </div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">
                        {formatCurrency(fee.paid_amount)} of {formatCurrency(fee.amount)}
                      </span>
                      <span className="text-sm font-medium text-foreground">{Math.round(progress)}%</span>
                    </div>
                    <Progress value={progress} className="h-2" />
                    {fee.status !== 'paid' && (
                      <div className="mt-4 flex justify-end">
                        <Button size="sm" onClick={() => toast.info('Payment gateway integration coming soon!')}>
                          <CreditCard className="w-4 h-4 mr-2" />
                          Pay Now
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      </div>
    </DashboardLayout>
  );
};

export default Fees;
