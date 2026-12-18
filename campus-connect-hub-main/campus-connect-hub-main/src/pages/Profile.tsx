import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { User, Mail, Phone, MapPin, Building, Calendar, Save, Loader2, Hash, Copy, Check, Lock } from 'lucide-react';
import { getTable, putTable, postTable } from '@/lib/api';

const Profile = () => {
  const { user, profile, role, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    address: '',
    department: '',
    year: '',
    student_id: '',
    user_id: '',
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || profile.fullName || '',
        phone: profile.phone || '',
        address: profile.address || '',
        department: profile.department || '',
        year: profile.year || '',
        student_id: profile.student_id || profile.studentId || '',
        user_id: profile.email || user?.email || '',
      });
    } else if (user?.email) {
      // Fallback: prefill full name/email from user when profile is not yet loaded
      setFormData((prev) => ({
        ...prev,
        full_name: prev.full_name || user.email,
        user_id: user.email,
      }));
    }
  }, [profile, user]);

  const handleSave = async () => {
    if (!user) return;

    setIsSaving(true);
    try {
      // Look up profile row by email and update it via backend API
      const { data, error: getError } = await getTable('profiles', { email: user.email });
      if (getError) {
        throw new Error(getError.message || 'Failed to load profile');
      }
      const existing = (data || [])[0];

      const profilePayload: any = {
        email: user.email,
        fullName: formData.full_name || user.email,
        phone: formData.phone,
        address: formData.address,
        department: formData.department,
        studentId: formData.student_id,
      };

      // Students/parents: keep year assigned by admin (and prevent client-side tampering)
      if (!(role === 'student' || role === 'parent')) {
        profilePayload.year = formData.year;
      }

      if (!existing) {
        // Create a new profile row if one doesn't exist yet
        const { error: createError } = await postTable('profiles', profilePayload);

        if (createError) {
          console.error('Profile creation error:', createError);
          throw new Error(createError.message || 'Failed to create profile');
        }
      } else {
        const { error: updateError } = await putTable('profiles', String(existing.id), profilePayload);

        if (updateError) {
          console.error('Profile update error:', updateError);
          throw new Error(updateError.message || 'Failed to update profile');
        }
      }

      await refreshProfile();
      setIsEditing(false);
      toast({
        title: 'Success',
        description: 'Your profile has been successfully updated.',
      });
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update profile. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const getRoleColor = () => {
    const colors: Record<string, string> = {
      student: 'bg-primary text-primary-foreground',
      teacher: 'bg-accent text-accent-foreground',
      admin: 'bg-warning text-warning-foreground',
      parent: 'bg-success text-success-foreground',
    };
    return colors[role || 'student'] || 'bg-primary text-primary-foreground';
  };

  return (
    <DashboardLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl gradient-primary flex items-center justify-center text-primary-foreground text-2xl font-bold">
                {profile?.full_name?.charAt(0) || 'U'}
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-foreground">
                  {profile?.full_name || 'User'}
                </h1>
                <p className="text-muted-foreground">{profile?.email}</p>
                <span className={`inline-block mt-2 text-xs px-3 py-1 rounded-full ${getRoleColor()}`}>
                  {role?.charAt(0).toUpperCase() + role?.slice(1) || 'User'}
                </span>
              </div>
            </div>
            <Button
              variant={isEditing ? 'outline' : 'default'}
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? 'Cancel' : 'Edit Profile'}
            </Button>
          </div>
        </div>

        {/* Profile Form */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <h2 className="font-display text-lg font-semibold text-foreground mb-6">Profile Information</h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="full_name" className="flex items-center gap-2 text-foreground">
                <User className="w-4 h-4" />
                Full Name
              </Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                disabled={!isEditing}
                className="h-12"
              />
            </div>

            {/* Email (read-only) */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-foreground">
                <Mail className="w-4 h-4" />
                Email
              </Label>
              <Input
                value={profile?.email || user.email || ''}
                disabled
                className="h-12 bg-muted"
              />
            </div>

            {/* User ID / Email (read-only) */}
            <div className="space-y-2">
              <Label htmlFor="user_id" className="flex items-center gap-2 text-foreground">
                <Lock className="w-4 h-4" />
                User ID
              </Label>
              <Input
                id="user_id"
                value={formData.user_id}
                disabled
                className="h-12 bg-muted cursor-not-allowed"
                title="User ID cannot be changed"
              />
              <p className="text-xs text-muted-foreground">Your unique identifier cannot be changed</p>
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-2 text-foreground">
                <Phone className="w-4 h-4" />
                Phone Number
              </Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                disabled={!isEditing}
                placeholder="Enter phone number"
                className="h-12"
              />
            </div>

            {/* Department */}
            <div className="space-y-2">
              <Label htmlFor="department" className="flex items-center gap-2 text-foreground">
                <Building className="w-4 h-4" />
                Department
              </Label>
              <Input
                id="department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                disabled={!isEditing}
                placeholder="e.g., Computer Science"
                className="h-12"
              />
            </div>

            {/* Year (students/parents cannot edit) */}
            <div className="space-y-2">
              <Label htmlFor="year" className="flex items-center gap-2 text-foreground">
                <Calendar className="w-4 h-4" />
                Year / Batch
              </Label>
              <Input
                id="year"
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                disabled={!isEditing || role === 'student' || role === 'parent'}
                placeholder="e.g., 3rd Year"
                className="h-12"
              />
              {(role === 'student' || role === 'parent') && (
                <p className="text-xs text-muted-foreground">Year is assigned by admin and cannot be changed.</p>
              )}
            </div>

            {/* Section (read-only, assigned by admin) */}
            <div className="space-y-2">
              <Label htmlFor="section" className="flex items-center gap-2 text-foreground">
                <Calendar className="w-4 h-4" />
                Section
              </Label>
              <Input
                id="section"
                value={(profile as any)?.section || (profile as any)?.class_section || ''}
                disabled
                className="h-12 bg-muted"
              />
              {(role === 'student' || role === 'parent') && !(profile as any)?.section && (
                <p className="text-xs text-muted-foreground">Section will appear once admin assigns your class.</p>
              )}
            </div>

            {/* Student Code (for students - share with parents) */}
            {role === 'student' && profile?.student_code && (
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-foreground">
                  <Hash className="w-4 h-4" />
                  Student Code (Share with Parent)
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={profile.student_code}
                    disabled
                    className="h-12 bg-primary/5 font-mono text-lg font-bold"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12"
                    onClick={() => {
                      navigator.clipboard.writeText(profile.student_code || '');
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Share this code with your parent so they can link their account to yours.
                </p>
              </div>
            )}

            {/* Student ID (for students) */}
            {(role === 'student' || role === 'parent') && (
              <div className="space-y-2">
                <Label htmlFor="student_id" className="flex items-center gap-2 text-foreground">
                  <User className="w-4 h-4" />
                  Student ID / Roll Number
                </Label>
                <Input
                  id="student_id"
                  value={formData.student_id}
                  onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                  disabled={!isEditing}
                  placeholder="e.g., CS2021045"
                  className="h-12"
                />
              </div>
            )}

            {/* Address */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="address" className="flex items-center gap-2 text-foreground">
                <MapPin className="w-4 h-4" />
                Address
              </Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                disabled={!isEditing}
                placeholder="Enter your address"
                className="h-12"
              />
            </div>
          </div>

          {/* Save Button */}
          {isEditing && (
            <div className="mt-6 flex justify-end">
              <Button
                variant="hero"
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Account Info */}
        <div className="bg-card rounded-2xl p-6 border border-border">
          <h2 className="font-display text-lg font-semibold text-foreground mb-4">Account Information</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-border">
              <span className="text-muted-foreground">Account Created</span>
              <span className="text-foreground">
                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-border">
              <span className="text-muted-foreground">Last Updated</span>
              <span className="text-foreground">
                {profile?.updated_at ? new Date(profile.updated_at).toLocaleDateString() : 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-muted-foreground">Role</span>
              <span className={`px-3 py-1 rounded-full text-xs ${getRoleColor()}`}>
                {role?.charAt(0).toUpperCase() + role?.slice(1) || 'User'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Profile;
