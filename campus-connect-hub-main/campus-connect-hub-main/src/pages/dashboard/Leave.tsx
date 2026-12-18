import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { postTable } from '@/lib/api';

const Leave = () => {
  const { user } = useAuth();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    if (!fromDate || !toDate || !reason) {
      toast.error('Please fill all fields');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        applicant_id: user?.id || null,
        applicant_email: user?.email || null,
        role: user?.role || null,
        from_date: fromDate,
        to_date: toDate,
        reason,
        status: 'pending',
      };

      const { data, error } = await postTable('leave_applications', payload);
      if (error) {
        console.error('Leave create error', error);
        toast.error(error.message || 'Failed to submit leave application');
      } else {
        toast.success('Leave application submitted');
        setFromDate('');
        setToDate('');
        setReason('');
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to submit leave application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Leave Application</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 max-w-xl">
              <label className="flex flex-col">
                <span className="text-sm text-muted-foreground mb-1">From</span>
                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </label>

              <label className="flex flex-col">
                <span className="text-sm text-muted-foreground mb-1">To</span>
                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </label>

              <label className="flex flex-col">
                <span className="text-sm text-muted-foreground mb-1">Reason</span>
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>

              <div>
                <Button onClick={handleSubmit} disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Leave'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Leave;
