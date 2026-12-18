import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const Achievements = () => {
  const { user } = useAuth();

  return (
    <DashboardLayout>
      <Card>
        <CardHeader>
          <CardTitle>Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">No achievements to show yet.</p>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
};

export default Achievements;
