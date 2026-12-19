import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  Camera,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  PlusCircle,
  ScanLine,
  Settings,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { operationsService } from '../services/operationsService';
import type { NotificationItem } from '../types/operations';
import { formatRoleLabel, getDashboardPathForRole } from '../utils/auth';

interface DashboardLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function DashboardLayout({ title, subtitle, children }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await operationsService.getNotifications();
      setNotifications(res.items);
      setUnreadCount(res.unread_count);
    } catch {
      // Ignore silent background notification poll failure
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (note: NotificationItem) => {
    if (!note.is_read) {
      await operationsService.markNotificationRead(note.id).catch(() => undefined);
      setNotifications((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setNotificationsOpen(false);
    if (note.related_complaint_id && user) {
      if (user.role === 'admin') {
        navigate(`/admin/complaints/${note.related_complaint_id}`);
      } else if (user.role === 'staff') {
        navigate(`/staff/tasks/${note.related_complaint_id}`);
      } else {
        navigate(`/citizen/complaints/${note.related_complaint_id}`);
      }
    }
  };

  const handleMarkAllRead = async () => {
    await operationsService.markAllNotificationsRead().catch(() => undefined);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const dashboardHome = user ? getDashboardPathForRole(user.role) : '/';
  const isCitizen = user?.role === 'citizen';
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';

  const citizenNav = [
    { label: 'Dashboard', to: '/citizen/dashboard', icon: LayoutDashboard },
    { label: 'Report Waste', to: '/citizen/report', icon: Camera },
    { label: 'AI Waste Scanner', to: '/citizen/ai-scanner', icon: ScanLine },
    { label: 'My Complaints', to: '/citizen/complaints', icon: ClipboardList },
    { label: 'Notifications', to: '/notifications', icon: Bell },
    { label: 'Settings', to: '/citizen/settings', icon: Settings },
  ];

  const adminNav = [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Complaints', to: '/admin/complaints', icon: ClipboardList },
    { label: 'Staff Management', to: '/admin/staff', icon: Users },
    { label: 'Assignments', to: '/admin/assignments', icon: UserCheck },
    { label: 'Wards', to: '/admin/wards', icon: Building2 },
    { label: 'Municipal Map', to: '/admin/map', icon: MapIcon },
    { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Reports', to: '/admin/reports', icon: FileSpreadsheet },
    { label: 'Notifications', to: '/notifications', icon: Bell },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ];

  const staffNav = [
    { label: 'My Tasks', to: '/staff/dashboard', icon: ClipboardCheck },
    { label: 'Notifications', to: '/notifications', icon: Bell },
    { label: 'Settings', to: '/staff/settings', icon: Settings },
  ];

  const navItems = isAdmin ? adminNav : isStaff ? staffNav : citizenNav;

  const isActive = (path: string) =>
    location.pathname === path ||
    (path === '/citizen/complaints' && location.pathname.startsWith('/citizen/complaints/')) ||
    (path === '/admin/complaints' && location.pathname.startsWith('/admin/complaints/')) ||
    (path === '/staff/dashboard' && location.pathname.startsWith('/staff/tasks/'));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-white w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
        <Logo to={dashboardHome} size="sm" dark />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-4 flex-1 space-y-1.5 overflow-y-auto">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {isAdmin ? 'Municipal Operations' : isStaff ? 'Field Operations' : 'Citizen Workspace'}
        </p>

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-colors ${
                active
                  ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/25'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}

        <div className="pt-3 mt-3 border-t border-slate-800/80">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 font-medium text-sm transition-colors"
          >
            <Home className="h-4 w-4" />
            Public Landing Page
          </Link>
        </div>
      </div>

      <div className="p-4 border-t border-slate-800 space-y-3">
        <div className="rounded-xl bg-slate-800/70 p-3 text-xs space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Phase 3 Operations
          </div>
          <p className="text-slate-400 leading-relaxed">
            Role-protected municipal &amp; field workflow active.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex pb-16 lg:pb-0">
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {title}
              </h1>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isCitizen && (
              <Link to="/citizen/report" className="hidden sm:inline-flex">
                <Button size="sm">
                  <PlusCircle className="h-4 w-4" />
                  Report Waste
                </Button>
              </Link>
            )}

            {/* Live Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  void loadNotifications();
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-lg p-3 z-20 space-y-2">
                    <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void handleMarkRead(n)}
                            className={`w-full text-left p-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                              n.is_read
                                ? 'bg-white hover:bg-slate-50 text-slate-600'
                                : 'bg-emerald-50/70 hover:bg-emerald-50 text-slate-900 border border-emerald-100'
                            }`}
                          >
                            <p className="font-semibold">{n.title}</p>
                            <p className="mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {new Date(n.created_at).toLocaleString()}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="h-7 w-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <UserIcon className="h-4 w-4" />
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-slate-900 leading-none">
                    {user?.full_name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {user ? formatRoleLabel(user.role) : ''}
                  </p>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {profileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setProfileOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-lg p-3 z-20 space-y-2">
                    <div className="px-2.5 py-2 border-b border-slate-100">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {user?.full_name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                      <span className="inline-flex mt-1.5 items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {user ? formatRoleLabel(user.role) : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {(isCitizen || isAdmin) && (
        <nav
          aria-label="Mobile navigation"
          className={`fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white border-t border-slate-200 grid h-16 ${
            isAdmin ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {(isAdmin ? adminNav.slice(0, 5) : citizenNav).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  active ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-full px-1">{item.label.split(' ')[0]}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
