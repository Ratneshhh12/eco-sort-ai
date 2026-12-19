import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Play,
  UploadCloud,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { SecureImage } from '../../components/ui/SecureImage';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../services/api';
import { operationsService } from '../../services/operationsService';
import { STATUS_LABELS, type ComplaintStatus } from '../../types/complaint';
import type { StaffTaskDetail } from '../../types/operations';

export function StaffTaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<StaffTaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const [progressNote, setProgressNote] = useState('');
  const [resNotes, setResNotes] = useState('');
  const [resFile, setResFile] = useState<File | null>(null);

  const [unableOpen, setUnableOpen] = useState(false);
  const [unableReason, setUnableReason] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await operationsService.getStaffTaskDetail(id);
      setTask(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load task.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (fn: () => Promise<{ message: string }>) => {
    setActing(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fn();
      setSuccess(res.message);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed.');
    } finally {
      setActing(false);
    }
  };

  const handleAddProgress = async () => {
    if (!task || progressNote.trim().length < 3) return;
    await runAction(() => operationsService.addProgressNote(task.complaint_id, progressNote));
    setProgressNote('');
  };

  const handleSubmitResolution = async () => {
    if (!task || resNotes.trim().length < 5) {
      setError('Please enter resolution notes (at least 5 characters).');
      return;
    }
    await runAction(() =>
      operationsService.submitResolution(task.complaint_id, resNotes, resFile)
    );
    setResNotes('');
    setResFile(null);
  };

  const handleUnableSubmit = async () => {
    if (!task || unableReason.trim().length < 5) return;
    await runAction(() =>
      operationsService.requestReassignment(task.complaint_id, unableReason, true)
    );
    setUnableOpen(false);
    setUnableReason('');
  };

  return (
    <DashboardLayout
      title="Task Details"
      subtitle="Field instructions, evidence photos, and resolution submission"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <Link
          to="/staff/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Tasks
        </Link>

        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        {loading ? (
          <Card className="p-8 h-48 animate-pulse bg-slate-100">
            <span className="sr-only">Loading task details...</span>
          </Card>
        ) : (
          task && (
            <>
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-emerald-700">
                      {task.complaint_number}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">{task.title}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">{task.category}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{task.description}</p>

                {task.instructions && (
                  <Alert variant="info" title="Administrator Instructions">
                    {task.instructions}
                  </Alert>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-2">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {task.address}, {task.ward}, {task.city}
                      </p>
                      {task.landmark && (
                        <p className="text-xs text-slate-500">Landmark: {task.landmark}</p>
                      )}
                    </div>
                  </div>
                  {task.latitude !== null && task.longitude !== null && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${task.latitude}&mlon=${task.longitude}#map=17/${task.latitude}/${task.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
                    >
                      Open in OpenStreetMap
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                {task.image_path && (
                  <SecureImage
                    path={task.image_path}
                    alt="Reported waste"
                    className="w-full max-h-72 object-contain rounded-xl border border-slate-200 bg-slate-50"
                  />
                )}
              </Card>

              {/* Large Mobile-First Action Controls */}
              <Card className="p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Field Actions</h3>

                <div className="grid sm:grid-cols-2 gap-3">
                  {task.status === 'assigned' && (
                    <Button
                      size="lg"
                      isLoading={acting}
                      onClick={() =>
                        void runAction(() => operationsService.acceptTask(task.complaint_id))
                      }
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Accept Assignment
                    </Button>
                  )}

                  {(task.status === 'assigned' || task.status === 'accepted') && (
                    <Button
                      size="lg"
                      variant="secondary"
                      isLoading={acting}
                      onClick={() =>
                        void runAction(() => operationsService.startTask(task.complaint_id))
                      }
                    >
                      <Play className="h-4 w-4" />
                      Start Work
                    </Button>
                  )}

                  {task.status !== 'resolved' && task.status !== 'resolution_submitted' && (
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => setUnableOpen(true)}
                    >
                      <AlertTriangle className="h-4 w-4" />
                      Unable to Resolve / Reassign
                    </Button>
                  )}
                </div>

                {/* Add Progress Note */}
                {task.status !== 'resolved' && (
                  <div className="pt-3 border-t border-slate-100 flex gap-2">
                    <input
                      type="text"
                      value={progressNote}
                      onChange={(e) => setProgressNote(e.target.value)}
                      placeholder="Add field progress note..."
                      className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                    />
                    <Button
                      variant="outline"
                      isLoading={acting}
                      onClick={handleAddProgress}
                    >
                      Save Note
                    </Button>
                  </div>
                )}

                {/* Submit Resolution */}
                {['accepted', 'in_progress', 'reopened'].includes(task.status) && (
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h4 className="text-sm font-bold text-slate-900">
                      Submit Resolution Evidence
                    </h4>
                    <textarea
                      rows={3}
                      value={resNotes}
                      onChange={(e) => setResNotes(e.target.value)}
                      placeholder="Describe cleanup completed and disposal method..."
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer border border-slate-200 rounded-xl px-3.5 py-2 hover:bg-slate-50">
                        <UploadCloud className="h-4 w-4 text-emerald-600" />
                        {resFile ? resFile.name : 'Upload Completion Photo (Optional)'}
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => setResFile(e.target.files?.[0] || null)}
                        />
                      </label>
                      <Button
                        size="lg"
                        isLoading={acting}
                        onClick={handleSubmitResolution}
                      >
                        Submit Resolution
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

              {/* History */}
              <Card className="p-6 space-y-3">
                <h3 className="text-base font-bold text-slate-900">Task History</h3>
                <ol className="space-y-3">
                  {task.history.map((h) => (
                    <li key={h.id} className="border-l-2 border-emerald-300 pl-3 text-xs">
                      <p className="font-bold text-slate-900">
                        {STATUS_LABELS[h.new_status as ComplaintStatus] || h.new_status}
                      </p>
                      {h.notes && <p className="text-slate-600">{h.notes}</p>}
                      <p className="text-[11px] text-slate-400">
                        {new Date(h.created_at).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ol>
              </Card>
            </>
          )
        )}
      </div>

      <Modal
        open={unableOpen}
        onClose={() => setUnableOpen(false)}
        title="Report Unable to Resolve / Request Reassignment"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={unableReason}
            onChange={(e) => setUnableReason(e.target.value)}
            placeholder="Explain why this task cannot be completed or requires heavy equipment/reassignment..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <Button
            className="w-full"
            variant="danger"
            disabled={unableReason.trim().length < 5}
            isLoading={acting}
            onClick={handleUnableSubmit}
          >
            Submit Reassignment Request
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
