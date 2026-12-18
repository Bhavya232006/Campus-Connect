import { Link } from 'react-router-dom';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Mail, Phone, HelpCircle } from 'lucide-react';

const Support = () => {
  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex flex-col gap-2">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Support</h1>
            <p className="text-muted-foreground">Need help? We&apos;re here for you.</p>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Parent Portal Support</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="text-primary mt-1">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Get help with your parent portal</p>
                  <p className="text-sm text-muted-foreground">If you have questions about attendance, fees, performance, or student communications, contact support here.</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-4">
                  <div className="flex items-center gap-2 mb-2 text-primary">
                    <Phone className="w-4 h-4" />
                    <span className="font-medium">Phone</span>
                  </div>
                  <p className="text-foreground">+1 (234) 567-8900</p>
                </div>
                <div className="rounded-lg border border-border p-4">
                  <div className="flex items-center gap-2 mb-2 text-primary">
                    <Mail className="w-4 h-4" />
                    <span className="font-medium">Email</span>
                  </div>
                  <p className="text-foreground">support@campusconnect.com</p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">Prefer a quick answer? Use the contact information above or raise a ticket with your administrator.</p>
                <Link to="/dashboard">
                  <Button variant="secondary" className="w-full sm:w-auto">Return to Dashboard</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Support;
