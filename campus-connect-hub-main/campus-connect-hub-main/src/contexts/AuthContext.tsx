import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { loginUser, registerUser, getTable } from "@/lib/api";

export type UserRole = "student" | "teacher" | "admin" | "parent";

interface AuthUser {
  email: string;
  role: UserRole;
  token: string;
  id?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  role: UserRole | null;
  profile: any | null;
  loading: boolean;
  signUp: (email: string, password: string, role: UserRole, extra?: Record<string, any>) => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ email: string; role: UserRole; token: string }>;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const token = localStorage.getItem("token");
      const email = localStorage.getItem("email");
      const r = localStorage.getItem("role") as UserRole | null;
      if (token && email && r) return { email, role: r, token };
    } catch (e) {
      // ignore
    }
    return null;
  });

  const [role, setRole] = useState<UserRole | null>(() => {
    try { const r = localStorage.getItem("role"); return (r as UserRole) || null; } catch (e) { return null; }
  });

  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  const signUp = async (email: string, password: string, role: UserRole, extra?: Record<string, any>) => {
    setLoading(true);
    try {
      await registerUser({ email, password, role, ...(extra || {}) });
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await loginUser({ email, password });

      setUser({
        email: response.email,
        role: response.role,
        token: response.token,
      });

      setRole(response.role);

      localStorage.setItem("token", response.token);
      localStorage.setItem("role", response.role);
      localStorage.setItem("email", response.email);

      // load profile from backend
      try {
        const { data, error } = await getTable('profiles', { email: response.email });
        if (!error && data && data.length > 0) {
          const profileData = data[0];
          setProfile(profileData);
          // Update user with id from profile
          setUser(prev => prev ? { ...prev, id: profileData?.id } : null);
        }
      } catch (err) {
        // ignore
      }

      return response;
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (!user?.email) return;
    setLoading(true);
    try {
      // Base profile
      const { data: profilesData, error: profilesError } = await getTable('profiles', { email: user.email });
      if (profilesError) return;
      if (!profilesData || profilesData.length === 0) return;

      const baseProfile = profilesData[0];

      // Attach student assignment (class/year/section) so student portal + timetable react
      // immediately after admin assigns class.
      let studentAssignment: any = null;
      try {
        const { data: scData } = await getTable('student_classes');
        const myStudentClasses = Array.isArray(scData)
          ? scData.filter((sc: any) => String(sc.student_id) === String(baseProfile.id))
          : [];

        if (myStudentClasses.length > 0) {
          const { data: classesData } = await getTable('classes');
          const myClass = Array.isArray(classesData)
            ? classesData.find((c: any) => String(c.id) === String(myStudentClasses[0].class_id))
            : null;

          if (myClass) {
            studentAssignment = {
              class_id: myClass.id,
              year: myClass.year ?? null,
              department: myClass.department ?? null,
              section: myClass.section ? String(myClass.section).toUpperCase() : null,
            };
          }
        }
      } catch {
        // keep baseProfile if assignment fetch fails
      }

      setProfile({
        ...baseProfile,
        ...(studentAssignment || {}),
        // keep year consistent for Timetable filtering
        year: studentAssignment?.year ?? baseProfile.year ?? null,
        department: studentAssignment?.department ?? baseProfile.department ?? null,
        section: studentAssignment?.section ?? (baseProfile as any)?.section ?? null,
      });
    } catch (err) {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  // Ensure that when the app loads (or page is refreshed) any existing token stored in
  // localStorage is used to restore the current user and profile so the user remains
  // signed in across page reloads.
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (user?.email) {
        // Try to load profile if not present
        if (!profile) {
          try {
            await refreshProfile();
          } catch (e) {
            // ignore
          }
        }
      }
    };

    init();
    return () => { mounted = false; };
  }, [user]);

  const signOut = () => {
    setUser(null);
    setRole(null);
    localStorage.clear();
  };

  return (
    <AuthContext.Provider value={{ user, role, profile, loading, signUp, signIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
