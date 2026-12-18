import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Settings as SettingsIcon, Save, Bell, Shield, Database, Mail, Globe, Users, Key } from 'lucide-react';
import { toast } from 'sonner';

interface SystemSettings {
  id?: string;
  maintenance_mode: boolean;
  allow_registrations: boolean;
  email_notifications: boolean;
  sms_notifications: boolean;
  default_language: string;
  timezone: string;
  session_timeout: number;
  max_file_size: number;
  allowed_domains: string[];
  system_name: string;
  system_description: string;
  contact_email: string;
  support_phone: string;
}

const Settings = () => {
  const { role } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>({
    maintenance_mode: false,
    allow_registrations: true,
    email_notifications: true,
    sms_notifications: false,
    default_language: 'en',
    timezone: 'UTC',
    session_timeout: 60,
    max_file_size: 10,
    allowed_domains: [],
    system_name: 'Campus Connect',
    system_description: 'Comprehensive campus management system',
    contact_email: 'admin@campusconnect.edu',
    support_phone: '+1-234-567-8900',
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      // Try to fetch from system_settings table
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .single();

      if (!error && data) {
        setSettings({
          ...data,
          allowed_domains: Array.isArray(data.allowed_domains) ? data.allowed_domains : [],
        });
      }
    } catch (e) {
      // Use default settings if table doesn't exist or error occurs
      console.log('Using default settings');
    }
    setLoading(false);
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('system_settings')
        .upsert({
          id: settings.id || 'default',
          ...settings,
        });

      if (error) throw error;

      toast.success('Settings saved successfully');
    } catch (error: any) {
      toast.error('Failed to save settings: ' + error.message);
    }
    setSaving(false);
  };

  const updateSetting = (key: keyof SystemSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const addAllowedDomain = () => {
    const domain = prompt('Enter domain (e.g., @school.edu):');
    if (domain && !settings.allowed_domains.includes(domain)) {
      updateSetting('allowed_domains', [...settings.allowed_domains, domain]);
    }
  };

  const removeAllowedDomain = (domain: string) => {
    updateSetting('allowed_domains', settings.allowed_domains.filter(d => d !== domain));
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (role !== 'admin') {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Access Denied</h2>
            <p className="text-muted-foreground">You don't have permission to access settings.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">System Settings</h1>
            <p className="text-muted-foreground">Configure system-wide settings and preferences</p>
          </div>
          <Button onClick={saveSettings} disabled={saving} className="gap-2">
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>

        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="system">System</TabsTrigger>
            <TabsTrigger value="domains">Domains</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="w-5 h-5" />
                  General Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground">System Name</label>
                    <Input
                      value={settings.system_name}
                      onChange={(e) => updateSetting('system_name', e.target.value)}
                      placeholder="Campus Connect"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Contact Email</label>
                    <Input
                      type="email"
                      value={settings.contact_email}
                      onChange={(e) => updateSetting('contact_email', e.target.value)}
                      placeholder="admin@campusconnect.edu"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">System Description</label>
                  <Textarea
                    value={settings.system_description}
                    onChange={(e) => updateSetting('system_description', e.target.value)}
                    placeholder="Comprehensive campus management system"
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-foreground">Default Language</label>
                    <Select
                      value={settings.default_language}
                      onValueChange={(value) => updateSetting('default_language', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                        <SelectItem value="hi">Hindi</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Timezone</label>
                    <Select
                      value={settings.timezone}
                      onValueChange={(value) => updateSetting('timezone', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">Eastern Time</SelectItem>
                        <SelectItem value="America/Chicago">Central Time</SelectItem>
                        <SelectItem value="America/Denver">Mountain Time</SelectItem>
                        <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                        <SelectItem value="Europe/London">London</SelectItem>
                        <SelectItem value="Asia/Kolkata">India (IST)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-foreground">Maintenance Mode</label>
                    <p className="text-xs text-muted-foreground">Put the system in maintenance mode</p>
                  </div>
                  <Switch
                    checked={settings.maintenance_mode}
                    onCheckedChange={(checked) => updateSetting('maintenance_mode', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-foreground">Allow Registrations</label>
                    <p className="text-xs text-muted-foreground">Allow new user registrations</p>
                  </div>
                  <Switch
                    checked={settings.allow_registrations}
                    onCheckedChange={(checked) => updateSetting('allow_registrations', checked)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Session Timeout (minutes)</label>
                  <Input
                    type="number"
                    value={settings.session_timeout}
                    onChange={(e) => updateSetting('session_timeout', parseInt(e.target.value))}
                    min="15"
                    max="480"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5" />
                  Notification Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-foreground">Email Notifications</label>
                    <p className="text-xs text-muted-foreground">Send email notifications to users</p>
                  </div>
                  <Switch
                    checked={settings.email_notifications}
                    onCheckedChange={(checked) => updateSetting('email_notifications', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-foreground">SMS Notifications</label>
                    <p className="text-xs text-muted-foreground">Send SMS notifications to users</p>
                  </div>
                  <Switch
                    checked={settings.sms_notifications}
                    onCheckedChange={(checked) => updateSetting('sms_notifications', checked)}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="system" className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  System Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Max File Size (MB)</label>
                  <Input
                    type="number"
                    value={settings.max_file_size}
                    onChange={(e) => updateSetting('max_file_size', parseInt(e.target.value))}
                    min="1"
                    max="100"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Support Phone</label>
                  <Input
                    value={settings.support_phone}
                    onChange={(e) => updateSetting('support_phone', e.target.value)}
                    placeholder="+1-234-567-8900"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="domains" className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5" />
                  Allowed Email Domains
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-3">
                    Only users with email addresses from these domains can register.
                  </p>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {settings.allowed_domains.map((domain) => (
                      <Badge key={domain} variant="secondary" className="gap-1">
                        {domain}
                        <button
                          onClick={() => removeAllowedDomain(domain)}
                          className="ml-1 text-muted-foreground hover:text-destructive"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <Button onClick={addAllowedDomain} variant="outline" className="gap-2">
                    <Key className="w-4 h-4" />
                    Add Domain
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Settings;
