import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings,
  Users,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";

function NavItem({ to, label, icon: Icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
          isActive
            ? "border-brand-400 bg-white/10 text-white"
            : "border-transparent text-ink-300 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

function NavSection({ label, children }) {
  return (
    <div className="mb-1">
      <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-widest text-ink-500">{label}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

export const Logo = ({ dark = true, large = false }) => (
  <span className={`flex items-center ${large ? "gap-3" : "gap-2.5"}`}>
    <span className={`flex items-center justify-center bg-brand-600 ${large ? "h-10 w-10 rounded-xl" : "h-8 w-8 rounded-lg"}`}>
      <svg viewBox="0 0 32 32" className={large ? "h-6 w-6" : "h-5 w-5"} aria-hidden="true">
        <rect x="4" y="4" width="11" height="11" rx="2" fill="#fff" opacity=".9" />
        <rect x="17" y="4" width="11" height="11" rx="2" fill="#fff" opacity=".6" />
        <rect x="4" y="17" width="11" height="11" rx="2" fill="#fff" opacity=".6" />
        <rect x="17" y="17" width="11" height="11" rx="2" fill="#fff" opacity=".3" />
      </svg>
    </span>
    <span className={`font-display font-bold ${large ? "text-2xl" : "text-xl"} ${dark ? "text-white" : "text-ink-900"}`}>
      WorkForce
    </span>
  </span>
);

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "manager";
  const isAdminOrManager = isAdmin || isManager;

  useEffect(() => setOpen(false), [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-gradient-to-b from-ink-900 via-ink-900 to-ink-950 text-ink-300 overflow-y-auto">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Logo />
        <button
          type="button"
          className="icon-btn text-ink-300 hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-4 px-3 py-4" aria-label="Main">
        <NavSection label="Overview">
          <NavItem to="/dashboard" label="Dashboard" icon={LayoutDashboard} />
        </NavSection>

        <NavSection label="Workforce">
          {isAdminOrManager && <NavItem to="/employees" label="Employees" icon={Users} />}
          {isAdmin && <NavItem to="/departments" label="Departments" icon={Building2} />}
          <NavItem to="/attendance" label="Attendance" icon={CalendarCheck} />
          <NavItem to="/leaves" label="Leave Management" icon={CalendarClock} />
        </NavSection>

        <NavSection label="Tasks & Projects">
          <NavItem to="/projects" label="Projects" icon={FolderKanban} />
          <NavItem to="/tasks" label="Tasks" icon={ListChecks} />
        </NavSection>

        {isAdminOrManager && (
          <NavSection label="Analytics">
            <NavItem to="/reports" label="Reports" icon={BarChart3} />
          </NavSection>
        )}

        <NavSection label="Account">
          <NavItem to="/profile" label="My Profile" icon={UserRound} />
          <NavItem to="/employees/me" label="Employee Profile" icon={Users} />
        </NavSection>
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-3 px-3 py-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
            {user?.name?.[0]?.toUpperCase() || "?"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate text-xs text-ink-400 capitalize">{user?.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-pop">{sidebar}</aside>
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur lg:hidden">
        <Logo dark={false} />
        <button
          type="button"
          className="btn btn-secondary ml-auto px-3"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
        >
          <Menu className="h-5 w-5" />
          <span>Menu</span>
        </button>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
