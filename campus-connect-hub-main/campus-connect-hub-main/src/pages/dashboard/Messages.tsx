import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const Messages = () => {
  const { user } = useAuth();

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Messages</h1>
            <p className="text-muted-foreground">Your inbox</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>No messages yet</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">You have no messages. Messaging will appear here when available.</p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Messages;
