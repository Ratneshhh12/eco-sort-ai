import { useCallback, useEffect, useState } from 'react';
import { History, UserCheck } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { PriorityBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../services/api';
import { operationsService } from '../../services/operationsService';
import type {
  AdminComplaintListItem,
  AssignmentHistoryItem,
  AssignmentItem,
  StaffMember,
} from '../../types/operations';

export function AdminAssignmentsPage() {
  const [complaints, setComplaints] = useState<AdminComplaintListItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const [selectedComplaintId, setSelectedComplaintId] = useState('');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<AssignmentHistoryItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [compRes, staffRes, assignRes] = await Promise.all([
        operationsService.getAdminComplaints({ page: 1 }),
        operationsService.listStaff(),
        operationsService.listAssignments(),
      ]);
      setComplaints(
        compRes.items.filter(
          (c) => !['resolved', 'rejected'].includes(c.status)
        )
      );
      setStaff(staffRes.filter((s) => s.account_status === 'active'));
      setAssignments(assignRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assignment data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAssign = async () => {
    if (!selectedComplaintId || !selectedStaffId) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    setWarning(null);
    try {
      const res = await operationsService.createAssignment({
        complaint_id: selectedComplaintId,
        staff_id: selectedStaffId,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        instructions: instructions.trim() || undefined,
      });
      setSuccess(res.message);
      setWarning(res.workload_warning);
      setSelectedComplaintId('');
      setInstructions('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Assignment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const openHistory = async (assignmentId: string) => {
    try {
      const items = await operationsService.getAssignmentHistory(assignmentId);
      setHistoryItems(items);
      setHistoryOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history.');
    }
  };

  return (
    <DashboardLayout
      title="Staff Assignment System"
      subtitle="Dispatch complaints to eligible ward staff, set deadlines, and track assignment history"
    >
      <div className="space-y-6">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}
        {warning && <Alert variant="warning">{warning}</Alert>}

        {/* Assignment Form */}
        <Card className="p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            Create / Reassign Task
          </h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Complaint
              </label>
              <select
                value={selectedComplaintId}
                onChange={(e) => setSelectedComplaintId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Choose complaint --</option>
                {complaints.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.complaint_number} — {c.title} ({c.ward}) [{c.status}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Active Staff
              </label>
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Choose staff --</option>
                {staff.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.full_name} ({s.ward_name || 'No ward'}) — Active:{' '}
                    {s.workload.active_tasks + s.workload.pending_tasks}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deadline (optional)
              </label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Assignment instructions for sanitation staff..."
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <Button
              disabled={!selectedComplaintId || !selectedStaffId}
              isLoading={submitting}
              onClick={handleAssign}
            >
              <UserCheck className="h-4 w-4" />
              Assign Task
            </Button>
          </div>
        </Card>

        {/* Assignments Table */}
        <Card className="p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            Active &amp; Historical Assignments
          </h3>
          {loading ? (
            <div className="h-28 bg-slate-100 rounded-xl animate-pulse" />
          ) : assignments.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No assignments created yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Complaint</th>
                    <th className="py-2.5 pr-3">Staff</th>
                    <th className="py-2.5 pr-3">Priority</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3">Deadline</th>
                    <th className="py-2.5 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pr-3">
                        <div className="font-mono text-xs font-bold text-emerald-700">
                          {a.complaint_number}
                        </div>
                        <div className="text-xs text-slate-600">{a.complaint_title}</div>
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-900">
                        {a.staff_name}
                        {a.reassignment_requested && (
                          <span className="ml-2 text-[11px] font-semibold text-red-600">
                            (Reassignment Requested)
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <PriorityBadge priority={a.priority} />
                      </td>
                      <td className="py-3 pr-3 text-xs font-semibold text-slate-700">
                        {a.status}
                        {a.is_overdue && (
                          <span className="ml-1.5 text-red-600 font-bold">OVERDUE</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500">
                        {a.deadline ? new Date(a.deadline).toLocaleString() : 'None'}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openHistory(a.id)}
                        >
                          <History className="h-3.5 w-3.5" />
                          History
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
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Assignment Audit History"
      >
        {historyItems.length === 0 ? (
          <p className="text-sm text-slate-500">No history entries.</p>
        ) : (
          <ol className="space-y-3">
            {historyItems.map((h) => (
              <li key={h.id} className="border-l-2 border-emerald-300 pl-3 text-xs">
                <p className="font-semibold text-slate-900">{h.reason || 'Assigned'}</p>
                <p className="text-slate-500">
                  {new Date(h.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Modal>
    </DashboardLayout>
  );
}
