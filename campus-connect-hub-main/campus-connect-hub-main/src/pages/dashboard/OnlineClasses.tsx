import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const OnlineClasses = () => {
  const { role } = useAuth();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Online Classes</CardTitle>
            <CardDescription>Access live sessions, recordings, and meeting information from your dashboard.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-base leading-7 text-muted-foreground">
              The online classes section is now available. Your teacher dashboard will display class session links in this view when they are added.
            </p>
            {role === 'teacher' && (
              <p className="text-sm text-foreground">
                Teachers can use this area to manage live class sessions and share meeting links with students.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default OnlineClasses;
