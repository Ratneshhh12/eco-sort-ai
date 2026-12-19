import { useCallback, useEffect, useState } from 'react';
import { Plus, UserCheck, UserX } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { ApiError } from '../../services/api';
import { operationsService } from '../../services/operationsService';
import type { StaffMember, Ward } from '../../types/operations';

export function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [wardId, setWardId] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, w] = await Promise.all([
        operationsService.listStaff(),
        operationsService.listWards(),
      ]);
      setStaff(s);
      setWards(w);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      await operationsService.createStaff({
        full_name: fullName,
        email,
        phone,
        password,
        ward_id: wardId || undefined,
      });
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setWardId('');
      setSuccess('Staff account created securely.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create staff.');
    } finally {
      setCreating(false);
    }
  };

  const handleWardChange = async (userId: string, nextWardId: string) => {
    setError(null);
    try {
      const updated = await operationsService.updateStaff(userId, { ward_id: nextWardId });
      setStaff((prev) => prev.map((s) => (s.user_id === userId ? updated : s)));
      setSuccess(`Updated ward assignment for ${updated.full_name}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update ward.');
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    const nextStatus = member.account_status === 'active' ? 'inactive' : 'active';
    setError(null);
    try {
      const updated = await operationsService.updateStaff(member.user_id, {
        account_status: nextStatus,
      });
      setStaff((prev) => prev.map((s) => (s.user_id === member.user_id ? updated : s)));
      setSuccess(`${updated.full_name} is now ${updated.account_status}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update status.');
    }
  };

  return (
    <DashboardLayout
      title="Staff Management"
      subtitle="Create sanitation staff accounts, assign wards, and monitor workload"
    >
      <div className="space-y-5">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">{staff.length} registered sanitation staff</p>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Staff Account
          </Button>
        </div>

        <Card className="p-5">
          {loading ? (
            <div className="h-32 bg-slate-100 rounded-xl animate-pulse" />
          ) : staff.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">
              No sanitation staff accounts found. Create one to begin assigning complaints.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Staff ID</th>
                    <th className="py-2.5 pr-3">Name</th>
                    <th className="py-2.5 pr-3">Contact</th>
                    <th className="py-2.5 pr-3">Assigned Ward</th>
                    <th className="py-2.5 pr-3">Workload (P / A / C / OD)</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((s) => (
                    <tr key={s.user_id}>
                      <td className="py-3 pr-3 font-mono text-xs font-bold text-emerald-700">
                        {s.staff_code}
                      </td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">{s.full_name}</td>
                      <td className="py-3 pr-3 text-xs text-slate-600">
                        <div>{s.email}</div>
                        <div>{s.phone}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          aria-label={`Ward for ${s.full_name}`}
                          value={s.ward_id || ''}
                          onChange={(e) => void handleWardChange(s.user_id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {wards.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.ward_number} - {w.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-3 text-xs font-medium text-slate-700">
                        {s.workload.pending_tasks} / {s.workload.active_tasks} /{' '}
                        {s.workload.completed_tasks} /{' '}
                        <span className={s.workload.overdue_tasks > 0 ? 'text-red-600 font-bold' : ''}>
                          {s.workload.overdue_tasks}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            s.account_status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {s.account_status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant={s.account_status === 'active' ? 'outline' : 'primary'}
                          onClick={() => void handleToggleStatus(s)}
                        >
                          {s.account_status === 'active' ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Activate
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Sanitation Staff Account"
      >
        <div className="space-y-3.5">
          <input
            type="text"
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="tel"
            placeholder="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            placeholder="Temporary Strong Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <select
            value={wardId}
            onChange={(e) => setWardId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
          >
            <option value="">Assign Ward (Optional)</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.ward_number} - {w.name}
              </option>
            ))}
          </select>
          <Button className="w-full" isLoading={creating} onClick={handleCreate}>
            Create Active Staff Account
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
