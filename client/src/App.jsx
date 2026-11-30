import { Route, Routes, Navigate } from "react-router-dom";
import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from "./components/ProtectedRoute";
import AppLayout from "./layouts/AppLayout";
import Dashboard from "./pages/Dashboard";
import Departments from "./pages/Departments";
import EmployeeProfile from "./pages/EmployeeProfile";
import Employees from "./pages/Employees";
import Attendance from "./pages/Attendance";
import Leaves from "./pages/Leaves";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";
import Projects from "./pages/Projects";
import Reports from "./pages/Reports";
import Tasks from "./pages/Tasks";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/leaves" element={<Leaves />} />
          <Route path="/employees/me" element={<EmployeeProfile />} />
          <Route path="/employees/:id" element={<EmployeeProfile />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/profile" element={<Profile />} />
          <Route element={<RoleRoute roles={["admin", "manager"]} />}>
            <Route path="/employees" element={<Employees />} />
            <Route path="/reports" element={<Reports />} />
          </Route>
          <Route element={<RoleRoute roles={["admin"]} />}>
            <Route path="/departments" element={<Departments />} />
          </Route>
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
