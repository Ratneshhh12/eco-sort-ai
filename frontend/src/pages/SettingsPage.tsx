import { useEffect, useState } from 'react';
import { Bell, Lock, LogOut, Settings as SettingsIcon, User as UserIcon } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import { operationsService } from '../services/operationsService';
import { formatRoleLabel } from '../utils/auth';

interface NotifPrefs {
  in_app_enabled: boolean;
  email_enabled: boolean;
  urgent_alerts: boolean;
  assignment_alerts: boolean;
  status_updates: boolean;
  smtp_configured: boolean;
}

interface AdminSysSettings {
  organization_name: string;
  contact_email: string;
  contact_phone: string;
  default_priority: string;
  overdue_threshold_hours: number;
  repeated_ward_threshold: number;
}

export function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();

  // Profile
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Notification preferences
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Admin system settings
  const [sys, setSys] = useState<AdminSysSettings | null>(null);
  const [savingSys, setSavingSys] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone);
    }
    operationsService
      .getNotificationPrefs()
      .then((res) => setPrefs(res as NotifPrefs))
      .catch(() => undefined);

    if (user?.role === 'admin') {
      operationsService
        .getAdminSettings()
        .then((res) => setSys(res as AdminSysSettings))
        .catch(() => undefined);
    }
  }, [user]);

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setError(null);
    setSuccess(null);
    try {
      await operationsService.updateProfile(fullName, phone);
      await refreshUser();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    setError(null);
    setSuccess(null);
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await operationsService.changePassword(currentPassword, newPassword);
      setSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePrefs = async () => {
    if (!prefs) return;
    setSavingPrefs(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = (await operationsService.updateNotificationPrefs({
        in_app_enabled: prefs.in_app_enabled,
        email_enabled: prefs.email_enabled,
        urgent_alerts: prefs.urgent_alerts,
        assignment_alerts: prefs.assignment_alerts,
        status_updates: prefs.status_updates,
      })) as NotifPrefs;
      setPrefs(updated);
      setSuccess('Notification preferences saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveSys = async () => {
    if (!sys) return;
    setSavingSys(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = (await operationsService.updateAdminSettings({
        organization_name: sys.organization_name,
        contact_email: sys.contact_email,
        contact_phone: sys.contact_phone,
        default_priority: sys.default_priority,
        overdue_threshold_hours: Number(sys.overdue_threshold_hours),
        repeated_ward_threshold: Number(sys.repeated_ward_threshold),
      })) as AdminSysSettings;
      setSys(updated);
      setSuccess('Municipal system settings updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update system settings.');
    } finally {
      setSavingSys(false);
    }
  };

  return (
    <DashboardLayout
      title="Profile & Settings"
      subtitle="Manage your account details, security, and notification preferences"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        {/* Profile Information */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
              <UserIcon className="h-4 w-4 text-emerald-600" />
              Account Profile
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {user ? formatRoleLabel(user.role) : ''}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Status
              </label>
              <input
                type="text"
                disabled
                value={user?.account_status || ''}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button isLoading={savingProfile} onClick={handleSaveProfile}>
              Save Profile
            </Button>
            <Button variant="outline" onClick={() => void logout()}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </Card>

        {/* Change Password */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
            <Lock className="h-4 w-4 text-emerald-600" />
            Change Password
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <input
              type="password"
              placeholder="Current Password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="password"
              placeholder="New Strong Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="password"
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <Button
            variant="secondary"
            isLoading={savingPassword}
            onClick={handleChangePassword}
          >
            Update Password
          </Button>
        </Card>

        {/* Notification Preferences */}
        {prefs && (
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
              <Bell className="h-4 w-4 text-emerald-600" />
              Notification Preferences
            </div>
            {!prefs.smtp_configured && (
              <Alert variant="info">
                SMTP email delivery is not configured in this environment. In-app
                notifications remain active.
              </Alert>
            )}
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              {[
                { key: 'in_app_enabled', label: 'In-app notifications' },
                { key: 'email_enabled', label: 'Email notifications (when SMTP configured)' },
                { key: 'urgent_alerts', label: 'Urgent complaint alerts' },
                { key: 'assignment_alerts', label: 'Task assignment alerts' },
                { key: 'status_updates', label: 'Complaint status updates' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[item.key as keyof NotifPrefs])}
                    onChange={(e) =>
                      setPrefs({ ...prefs, [item.key]: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            <Button isLoading={savingPrefs} onClick={handleSavePrefs}>
              Save Notification Preferences
            </Button>
          </Card>
        )}

        {/* Admin-Only Municipal Organization Settings */}
        {user?.role === 'admin' && sys && (
          <Card className="p-6 space-y-4 border-emerald-200">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
              <SettingsIcon className="h-4 w-4 text-emerald-600" />
              Municipal Organization &amp; Operations Settings (Admin Only)
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={sys.organization_name}
                  onChange={(e) => setSys({ ...sys, organization_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Operations Contact Email
                </label>
                <input
                  type="email"
                  value={sys.contact_email}
                  onChange={(e) => setSys({ ...sys, contact_email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Complaint Priority
                </label>
                <select
                  value={sys.default_priority}
                  onChange={(e) => setSys({ ...sys, default_priority: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Overdue Threshold (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={sys.overdue_threshold_hours}
                  onChange={(e) =>
                    setSys({ ...sys, overdue_threshold_hours: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <Button isLoading={savingSys} onClick={handleSaveSys}>
              Save Municipal Settings
            </Button>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
