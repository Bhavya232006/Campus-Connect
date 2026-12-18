import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { GraduationCap, Mail, Lock, User, Eye, EyeOff, ArrowLeft, Hash, AlertTriangle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { registerUser, loginUser, getTable } from "@/lib/api";


type UserRole = 'student' | 'teacher' | 'admin' | 'parent';

const roleDashboardMap: Record<UserRole, string> = {
  admin: "/dashboard/admin",
  teacher: "/dashboard/teacher",
  student: "/dashboard/student",
  parent: "/dashboard/parent",
};

const emailSchema = z.string().email('Please enter a valid email address');
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');
const nameSchema = z.string().min(2, 'Name must be at least 2 characters');


const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [classId, setClassId] = useState('');
  const [year, setYear] = useState('');
  const [section, setSection] = useState('');
  const [department, setDepartment] = useState('');
  const [registrationId, setRegistrationId] = useState('');
  const [classesList, setClassesList] = useState<any[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string; classId?: string; year?: string; registrationId?: string }>({});
  const [allowedRole, setAllowedRole] = useState<UserRole | null>(null);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [roleMismatchDialog, setRoleMismatchDialog] = useState(false);
  const [actualRole, setActualRole] = useState<UserRole | null>(null);

  const { signIn, signUp, user, signOut, role } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!isLogin && selectedRole) {
      setAllowedRole(selectedRole);
    }
  }, [selectedRole, isLogin]);

  // When registering as a student, fetch available classes to populate selection
  useEffect(() => {
    let mounted = true;
    const fetchClasses = async () => {
      if (selectedRole !== 'student') return;
      try {
        const res = await getTable('classes');
        if (mounted) setClassesList(res?.data || []);
      } catch (e) {
        if (mounted) setClassesList([]);
      }
    };
    fetchClasses();
    return () => { mounted = false; };
  }, [selectedRole]);

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  // 🔹 Backend connectivity check (safe, beginner-friendly)

  // Admin email that can register without being in allowed_emails
  const ADMIN_EMAIL = 'bhavya239n@gmail.com';

  // When on signup, check whether the entered email is authorized for the selected role
  useEffect(() => {
    let mounted = true;

    const check = async () => {
      if (isLogin) return;
      if (!email) {
        if (mounted) setAllowedRole(null);
        return;
      }

      setCheckingEmail(true);

      try {
        if (email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
          if (mounted) setAllowedRole('admin');
        } else {
          const res = await getTable('allowed_emails', { email: email.toLowerCase() });
          if (mounted) {
            if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
              setAllowedRole(res.data[0].role);
            } else {
              setAllowedRole(null);
            }
          }
        }
      } catch (e) {
        if (mounted) setAllowedRole(null);
      } finally {
        if (mounted) setCheckingEmail(false);
      }
    };

    check();

    return () => {
      mounted = false;
      setCheckingEmail(false);
    };
  }, [email, isLogin]);
  const validateForm = () => {
    const newErrors: { email?: string; password?: string; name?: string; classId?: string; year?: string; registrationId?: string } = {};
    
    try {
      emailSchema.parse(email);
    } catch (e) {
      if (e instanceof z.ZodError) {
        newErrors.email = e.errors[0].message;
      }
    }

    try {
      passwordSchema.parse(password);
    } catch (e) {
      if (e instanceof z.ZodError) {
        newErrors.password = e.errors[0].message;
      }
    }

    if (!isLogin) {
      try {
        nameSchema.parse(fullName);
      } catch (e) {
        if (e instanceof z.ZodError) {
          newErrors.name = e.errors[0].message;
        }
      }

      if (allowedRole === 'student') {
        if (!classId) {
          newErrors.classId = 'Please select a class and section for the student.';
        }
        if (!year) {
          newErrors.year = 'Please enter the student year.';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setIsLoading(true);

    try {
      if (isLogin) {
        try {
          // For students, verify registration ID before login
          if (selectedRole === 'student') {
            const allowedEmailRes = await getTable('allowed_emails', { email: email.toLowerCase() });
            if (allowedEmailRes?.data && Array.isArray(allowedEmailRes.data) && allowedEmailRes.data.length > 0) {
              const allowedRecord = allowedEmailRes.data[0];
              if (allowedRecord.registration_id && allowedRecord.registration_id !== registrationId) {
                toast({
                  title: "Registration ID Mismatch",
                  description: "The registration ID you entered does not match our records.",
                  variant: "destructive",
                });
                return;
              }
            }
          }

          // use AuthContext signIn to populate context user
          const loginResponse = await signIn(email, password);

          // Check if the logged-in user's role matches the selected role
          if (loginResponse.role !== selectedRole) {
            // Sign out immediately since role doesn't match
            signOut();

            // Show role mismatch dialog
            setActualRole(loginResponse.role);
            setRoleMismatchDialog(true);

            // Reset the form and stay on the same page
            setEmail('');
            setPassword('');
            return;
          }

          toast({
            title: "Welcome back!",
            description: "You have successfully logged in.",
          });

          navigate("/dashboard");
        } catch (err: any) {
          const desc = err?.message || (err?.status ? `Status ${err.status}` : "Invalid email or password.");
          const detail = err?.body ? (typeof err.body === 'string' ? err.body : JSON.stringify(err.body)) : undefined;
          toast({
            title: "Login Failed",
            description: desc + (detail ? ` — ${detail}` : ''),
            variant: "destructive",
          });
        }
      } else {
        try {
          // Register via context helper (which calls backend API)
          await signUp(email, password, allowedRole!, {
            full_name: fullName,
            profile: {
              class_id: classId ? Number(classId) : undefined,
              year: year || undefined,
              section: section || undefined,
              department: department || undefined,
              registration_id: registrationId || undefined,
            }
          });

          // After successful registration, do NOT auto-login.
          // Show a success popup and redirect user to Sign In mode.
          toast({
            title: "Registered",
            description: "Your account has been created. Please sign in to continue.",
          });

          setIsLogin(true);
          setPassword("");
          navigate("/auth");
        } catch (err: any) {
          // Handle duplicate email more gracefully: ask user to sign in instead of auto-login
          const msg = err?.message || "Registration failed. Please try again.";
          const code = err?.code || null;

          if (code === "EMAIL_EXISTS" || /duplicate|already/i.test(msg)) {
            toast({
              title: "Account exists",
              description: "This email is already registered. Please sign in.",
              variant: "destructive",
            });
            setIsLogin(true);
            setPassword("");
            navigate("/auth");
            return;
          }

          const extDetail = err?.body ? (typeof err.body === 'string' ? err.body : JSON.stringify(err.body)) : undefined;
          toast({
            title: "Error",
            description: msg + (extDetail ? ` — ${extDetail}` : ''),
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const roles: { value: UserRole; label: string; description: string; icon: string; color: string }[] = [
    { value: 'admin', label: 'Administrator', description: 'Full campus management access', icon: '🛡️', color: 'border-red-500 bg-red-500/10' },
    { value: 'teacher', label: 'Teacher', description: 'Manage classes & upload materials', icon: '👨‍🏫', color: 'border-blue-500 bg-blue-500/10' },
    { value: 'student', label: 'Student', description: 'Access courses, grades & attendance', icon: '🎓', color: 'border-green-500 bg-green-500/10' },
    { value: 'parent', label: 'Parent', description: "Track your child's progress", icon: '👨‍👩‍👧', color: 'border-purple-500 bg-purple-500/10' },
  ];

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setEmail('');
    setPassword('');
    setFullName('');
    setClassId('');
    setYear('');
    setSection('');
    setDepartment('');
    setRegistrationId('');
    setAllowedRole(null);
    setErrors({});
  };

  const handleBack = () => {
    setSelectedRole(null);
    setEmail('');
    setPassword('');
    setFullName('');
    setClassId('');
    setYear('');
    setSection('');
    setDepartment('');
    setRegistrationId('');
    setAllowedRole(null);
    setErrors({});
  };

  const handleClassSelection = (value: string) => {
    setClassId(value);
    const selected = classesList.find((c: any) => String(c.id) === value);
    if (selected) {
      setYear(selected.year || '');
      setDepartment(selected.department || '');
      setSection(selected.section ? String(selected.section).toUpperCase() : '');
    } else {
      setSection('');
    }
  };

  // Role selection screen
  if (!selectedRole) {
    return (
      <div className="min-h-screen gradient-hero flex items-center justify-center p-4">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-10 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />
        </div>

        <div className="w-full max-w-lg relative">
          {/* Back to home */}
          <a 
            href="/" 
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </a>

          {/* Role selection card */}
          <div className="bg-card rounded-2xl shadow-elevated border border-border p-8">
            {/* Logo */}
            <div className="flex items-center justify-center gap-2 mb-8">
              <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center shadow-soft">
                <GraduationCap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-2xl text-foreground">
                Campus<span className="text-gradient">Connect</span>
              </span>
            </div>

            {/* Title */}
            <h1 className="font-display text-2xl font-bold text-center text-foreground mb-2">
              Who are you?
            </h1>
            <p className="text-center text-muted-foreground mb-8">
              Select your role to continue
            </p>

            {/* Role cards */}
            <div className="grid grid-cols-2 gap-4">
              {roles.map((role) => (
                <button
                  key={role.value}
                  onClick={() => handleRoleSelect(role.value)}
                  className={`p-4 rounded-xl border-2 transition-all hover:scale-105 hover:shadow-lg text-left ${role.color}`}
                >
                  <span className="text-3xl mb-2 block">{role.icon}</span>
                  <span className="font-semibold text-foreground block">{role.label}</span>
                  <span className="text-xs text-muted-foreground">{role.description}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentRoleInfo = roles.find(r => r.value === selectedRole);

  return (
    <div className="min-h-screen gradient-hero flex items-center justify-center p-4">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative">
        {/* Back to role selection */}
        <button 
          onClick={handleBack}
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Choose different role
        </button>

        {/* Auth card */}
        <div className="bg-card rounded-2xl shadow-elevated border border-border p-8">
          {/* Logo */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center shadow-soft">
              <GraduationCap className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-2xl text-foreground">
              Campus<span className="text-gradient">Connect</span>
            </span>
          </div>

          {/* Role badge */}
          <div className={`mx-auto w-fit px-4 py-2 rounded-full border-2 mb-6 ${currentRoleInfo?.color}`}>
            <span className="text-lg mr-2">{currentRoleInfo?.icon}</span>
            <span className="font-medium text-foreground">{currentRoleInfo?.label} Portal</span>
          </div>

          {/* Title */}
          <h1 className="font-display text-2xl font-bold text-center text-foreground mb-2">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p className="text-center text-muted-foreground mb-8">
            {isLogin ? `Sign in as ${selectedRole}` : `Register as ${selectedRole}`}
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Name field (signup only) */}
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-foreground">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-10 h-12"
                  />
                </div>
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>
            )}

            {/* Email field */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-12"
                />
              </div>
              {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
              {!isLogin && email && !checkingEmail && (
                <p className={`text-sm ${allowedRole ? 'text-green-600' : 'text-amber-600'}`}>
                  {allowedRole 
                    ? `✓ Email approved as ${allowedRole}` 
                    : 'Email not authorized. Contact administrator.'}
                </p>
              )}
              {!isLogin && allowedRole && allowedRole !== selectedRole && (
                <p className="text-sm text-destructive">
                  ⚠️ Your email is registered as {allowedRole}, not {selectedRole}. Please select the correct role.
                </p>
              )}
              {checkingEmail && (
                <p className="text-sm text-muted-foreground">Checking email...</p>
              )}
            </div>

            {/* Password field */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10 h-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
            </div>

            {/* Registration ID field for students */}
            {selectedRole === 'student' && (
              <div className="space-y-2">
                <Label htmlFor="registrationId" className="text-foreground">Registration ID</Label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="registrationId"
                    type="text"
                    placeholder="Enter your registration ID"
                    value={registrationId}
                    onChange={(e) => setRegistrationId(e.target.value)}
                    className="pl-10 h-12"
                  />
                </div>
                {errors.registrationId && <p className="text-sm text-destructive">{errors.registrationId}</p>}
              </div>
            )}

            {/* Additional student fields */}
            {!isLogin && allowedRole === 'student' && (
              <div className="space-y-2">
                <Label className="text-foreground">Class</Label>
                <div>
                  <select value={classId} onChange={(e) => handleClassSelection(e.target.value)} className="w-full p-2 border rounded">
                    <option value="">Select class</option>
                    {classesList.map((c: any) => (
                      <option key={c.id} value={String(c.id)}>{c.name} - {c.department} ({c.year}) {c.section ? `• ${String(c.section).toUpperCase()}` : ''}</option>
                    ))}
                  </select>
                </div>
                {errors.classId && <p className="text-sm text-destructive">{errors.classId}</p>}

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-foreground">Year</Label>
                    <Input value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g., 3" />
                    {errors.year && <p className="text-sm text-destructive">{errors.year}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-foreground">Section</Label>
                    <Input value={section} readOnly placeholder="A, B, C, D" />
                  </div>
                </div>

                <Label className="text-foreground">Department (optional)</Label>
                <Input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g., Computer Science" />
              </div>
            )}

            {/* Submit button */}
            <Button
              type="submit"
              variant="hero"
              size="lg"
              className="w-full"
              disabled={isLoading || (!isLogin && (!allowedRole || allowedRole !== selectedRole))}
            >
              {isLoading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
            </Button>
          </form>

          {/* Toggle auth mode */}
          <p className="text-center text-muted-foreground mt-6">
            {isLogin ? "Don't have an account?" : 'Already have an account?'}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setErrors({});
                setAllowedRole(null);
              }}
              className="text-primary font-medium ml-1 hover:underline"
            >
              {isLogin ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </div>
      </div>

      {/* Role Mismatch Dialog */}
      <Dialog open={roleMismatchDialog} onOpenChange={setRoleMismatchDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              Incorrect Portal Selected
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-muted-foreground">
              Your account is registered as <strong className="text-foreground capitalize">{actualRole}</strong>,
              but you're trying to sign in to the <strong className="text-foreground capitalize">{selectedRole}</strong> portal.
            </p>
            <p className="text-sm text-muted-foreground">
              Please sign in using the correct role for your account.
            </p>
            <div className="flex gap-2 pt-4">
              <Button
                variant="default"
                onClick={() => {
                  setRoleMismatchDialog(false);
                  setSelectedRole(actualRole);
                  setEmail('');
                  setPassword('');
                  setErrors({});
                }}
                className="flex-1"
              >
                Sign in as {actualRole}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setRoleMismatchDialog(false);
                  setEmail('');
                  setPassword('');
                }}
                className="flex-1"
              >
                Try Different Credentials
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Auth;
