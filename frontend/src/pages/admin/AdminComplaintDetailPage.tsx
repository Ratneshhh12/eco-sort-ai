import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, ShieldAlert, UserCheck, XCircle } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { SecureImage } from '../../components/ui/SecureImage';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../services/api';
import { operationsService } from '../../services/operationsService';
import {
  COMPLAINT_CATEGORIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../../types/complaint';
import type { AdminComplaintDetail, StaffMember } from '../../types/operations';

export function AdminComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<AdminComplaintDetail | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Review state
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('pending');
  const [nextPriority, setNextPriority] = useState<ComplaintPriority>('medium');
  const [nextCategory, setNextCategory] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Assign modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [workloadWarning, setWorkloadWarning] = useState<string | null>(null);

  // Verification
  const [verifyReason, setVerifyReason] = useState('');
  const [verifying, setVerifying] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [d, staff] = await Promise.all([
        operationsService.getAdminComplaintDetail(id),
        operationsService.listStaff(),
      ]);
      setDetail(d);
      setStaffList(staff.filter((s) => s.account_status === 'active'));
      setNextStatus(d.status);
      setNextPriority(d.priority);
      setNextCategory(d.category);
      setAdminNotes(d.admin_notes || '');
      if (d.assigned_staff) {
        setSelectedStaffId(d.assigned_staff.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaint details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveReview = async () => {
    if (!detail) return;
    setSavingReview(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await operationsService.reviewComplaint(detail.id, {
        status: nextStatus,
        priority: nextPriority,
        category: nextCategory,
        admin_notes: adminNotes,
      });
      setSuccess(res.message);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update complaint.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleAssignStaff = async () => {
    if (!detail || !selectedStaffId) return;
    setAssigning(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await operationsService.createAssignment({
        complaint_id: detail.id,
        staff_id: selectedStaffId,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        priority: nextPriority,
        instructions: instructions.trim() || undefined,
      });
      setWorkloadWarning(res.workload_warning);
      setSuccess(res.message);
      setAssignModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to assign staff.');
    } finally {
      setAssigning(false);
    }
  };

  const handleVerify = async (decision: 'approve' | 'reject' | 'request_evidence') => {
    if (!detail) return;
    setVerifying(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await operationsService.verifyResolution(
        detail.id,
        decision,
        verifyReason.trim() || undefined
      );
      setSuccess(res.message);
      setVerifyReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <DashboardLayout
      title="Admin Complaint Detail"
      subtitle="Review evidence, assign sanitation staff, and verify resolutions"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <Link
          to="/admin/complaints"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Complaints
        </Link>

        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}
        {workloadWarning && <Alert variant="warning">{workloadWarning}</Alert>}

        {loading ? (
          <Card className="p-8 h-48 animate-pulse bg-slate-100">
            <span className="sr-only">Loading complaint details...</span>
          </Card>
        ) : (
          detail && (
            <>
              {/* Overview Header */}
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-sm font-bold text-emerald-700">
                      {detail.complaint_number}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">{detail.title}</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Submitted by <strong>{detail.citizen?.full_name || 'Citizen'}</strong> •{' '}
                      {new Date(detail.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={detail.priority} />
                    <StatusBadge status={detail.status} />
                    <Button size="sm" onClick={() => setAssignModalOpen(true)}>
                      <UserCheck className="h-4 w-4" />
                      {detail.assigned_staff ? 'Reassign Staff' : 'Assign Staff'}
                    </Button>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed pt-3 border-t border-slate-100">
                  {detail.description}
                </p>

                <div className="grid sm:grid-cols-3 gap-4 text-xs pt-2">
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100 flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-slate-500 block">Location</span>
                      <span className="font-semibold text-slate-900">
                        {detail.address}, {detail.ward}, {detail.city}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <span className="text-slate-500 block">AI Classification</span>
                    <span className="font-semibold text-slate-900">
                      {detail.ai_predicted_category
                        ? `${detail.ai_predicted_category} (${Math.round((detail.ai_confidence ?? 0) * 100)}%)`
                        : 'Not scanned'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <span className="text-slate-500 block">Assigned Staff</span>
                    <span className="font-semibold text-slate-900">
                      {detail.assigned_staff
                        ? `${detail.assigned_staff.full_name} (${detail.assigned_staff.phone})`
                        : 'Unassigned'}
                    </span>
                  </div>
                </div>
              </Card>

              {/* Resolution Verification Section */}
              {detail.status === 'resolution_submitted' && (
                <Card className="p-6 border-teal-200 bg-teal-50/40 space-y-4">
                  <div className="flex items-center gap-2 text-teal-900 font-bold text-base">
                    <ShieldAlert className="h-5 w-5 text-teal-700" />
                    Resolution Verification Required
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-semibold text-slate-600 mb-1.5">
                        Before Photograph
                      </p>
                      {detail.image_path ? (
                        <SecureImage
                          path={detail.image_path}
                          alt="Before"
                          className="w-full max-h-60 object-contain rounded-xl border border-slate-200 bg-white"
                        />
                      ) : (
                        <p className="text-xs text-slate-500 p-4 rounded-xl bg-white border">
                          No initial photo submitted.
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-600 mb-1.5">
                        After / Completion Photograph
                      </p>
                      {detail.resolution_image_path ? (
                        <SecureImage
                          path={detail.resolution_image_path}
                          alt="After completion"
                          className="w-full max-h-60 object-contain rounded-xl border border-slate-200 bg-white"
                        />
                      ) : (
                        <p className="text-xs text-slate-500 p-4 rounded-xl bg-white border">
                          No completion photo attached.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-4 text-sm">
                    <p className="text-xs font-semibold text-slate-500">Staff Resolution Notes</p>
                    <p className="text-slate-800 mt-1">{detail.resolution_notes}</p>
                  </div>
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={verifyReason}
                      onChange={(e) => setVerifyReason(e.target.value)}
                      placeholder="Verification comment or rejection reason (required if rejecting)..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <Button
                        isLoading={verifying}
                        onClick={() => void handleVerify('approve')}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve Resolution
                      </Button>
                      <Button
                        variant="danger"
                        isLoading={verifying}
                        onClick={() => void handleVerify('reject')}
                      >
                        <XCircle className="h-4 w-4" />
                        Reject Resolution
                      </Button>
                      <Button
                        variant="outline"
                        isLoading={verifying}
                        onClick={() => void handleVerify('request_evidence')}
                      >
                        Request Additional Evidence
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {/* Admin Controls & Photos/History */}
              <div className="grid lg:grid-cols-2 gap-6">
                <Card className="p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Administrative Review &amp; Status Control
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Status
                      </label>
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Priority
                      </label>
                      <select
                        value={nextPriority}
                        onChange={(e) => setNextPriority(e.target.value as ComplaintPriority)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        {(Object.keys(PRIORITY_LABELS) as ComplaintPriority[]).map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_LABELS[p]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Category
                      </label>
                      <select
                        value={nextCategory}
                        onChange={(e) => setNextCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        {COMPLAINT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Internal Administrative Notes
                    </label>
                    <textarea
                      rows={3}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <Button isLoading={savingReview} onClick={handleSaveReview}>
                    Save Review Changes
                  </Button>
                </Card>

                <Card className="p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Evidence &amp; Status History
                  </h3>
                  {detail.image_path && (
                    <SecureImage
                      path={detail.image_path}
                      alt="Complaint evidence"
                      className="w-full max-h-52 object-contain rounded-xl border border-slate-200 bg-slate-50"
                    />
                  )}
                  <ol className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {detail.history.map((h) => (
                      <li key={h.id} className="border-l-2 border-emerald-300 pl-3 text-xs">
                        <p className="font-bold text-slate-900">
                          {STATUS_LABELS[h.new_status as ComplaintStatus] || h.new_status}
                        </p>
                        {h.notes && <p className="text-slate-600 mt-0.5">{h.notes}</p>}
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(h.created_at).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ol>
                </Card>
              </div>
            </>
          )
        )}
      </div>

      {/* Assign Staff Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Sanitation Staff"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Active Staff Member (Ward: {detail?.ward})
            </label>
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Choose staff --</option>
              {staffList.map((s) => (
                <option key={s.user_id} value={s.user_id}>
                  {s.full_name} ({s.staff_code}) —{' '}
                  {s.ward_name ? `Ward: ${s.ward_name}` : 'No ward'} — Active:{' '}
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
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Instructions
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Field cleanup instructions..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <Button
            className="w-full"
            disabled={!selectedStaffId}
            isLoading={assigning}
            onClick={handleAssignStaff}
          >
            Confirm Assignment
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
