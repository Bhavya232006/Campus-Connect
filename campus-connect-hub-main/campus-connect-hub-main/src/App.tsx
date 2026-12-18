import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";

import Index from "./pages/Index";
import Auth from "./pages/Auth.tsx";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";

import Attendance from "./pages/dashboard/Attendance";
import Announcements from "./pages/dashboard/Announcements";
import Timetable from "./pages/dashboard/Timetable";
import Notes from "./pages/dashboard/Notes";
import Results from "./pages/dashboard/Results";
import Assignments from "./pages/dashboard/Assignments";
import OnlineClasses from "./pages/dashboard/OnlineClasses";
import Fees from "./pages/dashboard/Fees";
import StudentFees from "./pages/dashboard/StudentFees";
import Events from "./pages/dashboard/Events";
import Library from "./pages/dashboard/Library";
import Analytics from "./pages/dashboard/Analytics";
import Messages from "./pages/dashboard/Messages";
import UserManagement from "./pages/dashboard/UserManagement";
import TeacherStudentManagement from "./pages/dashboard/TeacherStudentManagement";
import ClassSubjectManagement from "./pages/dashboard/ClassSubjectManagement";
import FinanceManagement from "./pages/dashboard/FinanceManagement";
import Grievances from "./pages/dashboard/Grievances";
import LostFound from "./pages/dashboard/LostFound";
import Settings from "./pages/dashboard/Settings";
import Leave from "./pages/dashboard/Leave";
import Achievements from "./pages/dashboard/Achievements";
import Support from "./pages/dashboard/Support";
import NotFound from "./pages/NotFound";


const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />

        <BrowserRouter>
          <Routes>
            {/* PUBLIC ROUTES */}
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />

            {/* PROTECTED DASHBOARD */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/attendance"
              element={
                <ProtectedRoute>
                 <Attendance />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/performance"
              element={
                <ProtectedRoute allowedRoles={["parent"]}>
                  <Analytics />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/announcements"
              element={
                <ProtectedRoute>
                  <Announcements />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/timetable"
              element={
                <ProtectedRoute>
                  <Timetable />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/notes"
              element={
                <ProtectedRoute>
                  <Notes />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/results"
              element={
                <ProtectedRoute>
                  <Results />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/assignments"
              element={
                <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                  <Assignments />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/classes"
              element={
                <ProtectedRoute>
                  <OnlineClasses />
                </ProtectedRoute>
              }
            />

            {/* PARENT ONLY */}
            <Route
              path="/dashboard/fees"
              element={
                <ProtectedRoute allowedRoles={["parent"]}>
                  <Fees />
                </ProtectedRoute>
              }
            />

            {/* STUDENT ONLY */}
            <Route
              path="/dashboard/student-fees"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentFees />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/achievements"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <Achievements />
                </ProtectedRoute>
              }
            />

            {/* COMMON */}
            <Route
              path="/dashboard/events"
              element={
                <ProtectedRoute>
                  <Events />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/messages"
              element={
                <ProtectedRoute>
                  <Messages />
                </ProtectedRoute>
              }
            />

            {/* ADMIN ONLY */}
            <Route
              path="/dashboard/analytics"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <Analytics />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/finance"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <FinanceManagement />
                </ProtectedRoute>
              }
            />

            {/* LIBRARY - available to authenticated users (students, teachers, admins) */}
            <Route
              path="/dashboard/library"
              element={
                <ProtectedRoute>
                  <Library />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/users"
              element={
                <ProtectedRoute allowedRoles={["teacher", "admin"]}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/classes-subjects"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <ClassSubjectManagement />
                </ProtectedRoute>
              }
            />

            {/* TEACHER AND ADMIN */}
            <Route
              path="/dashboard/students"
              element={
                <ProtectedRoute allowedRoles={["teacher", "admin"]}>
                  <TeacherStudentManagement />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/leave"
              element={
                <ProtectedRoute allowedRoles={["teacher", "admin"]}>
                  <Leave />
                </ProtectedRoute>
              }
            />

            {/* GRIEVANCES - available to authenticated users */}
            <Route
              path="/dashboard/grievances"
              element={
                <ProtectedRoute>
                  <Grievances />
                </ProtectedRoute>
              }
            />

            {/* LOST & FOUND - available to authenticated users */}
            <Route
              path="/dashboard/lost-found"
              element={
                <ProtectedRoute>
                  <LostFound />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/support"
              element={
                <ProtectedRoute>
                  <Support />
                </ProtectedRoute>
              }
            />

            {/* SETTINGS - admin only */}
            <Route
              path="/dashboard/settings"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                <Settings />
                </ProtectedRoute>
              }
            />

            {/* FALLBACK */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;