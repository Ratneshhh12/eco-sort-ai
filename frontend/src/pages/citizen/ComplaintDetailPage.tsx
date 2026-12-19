import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, MapPin, User as UserIcon } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { SecureImage } from '../../components/ui/SecureImage';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { citizenService } from '../../services/citizenService';
import {
  STATUS_LABELS,
  type ComplaintDetail,
  type ComplaintStatus,
} from '../../types/complaint';

const TIMELINE_STAGES: { status: ComplaintStatus; label: string }[] = [
  { status: 'pending', label: 'Submitted' },
  { status: 'under_review', label: 'Under Review' },
  { status: 'assigned', label: 'Assigned' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'resolution_submitted', label: 'Resolution Submitted' },
  { status: 'resolved', label: 'Resolved' },
];

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    citizenService
      .getComplaintDetail(id)
      .then(setDetail)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const currentStageIdx = detail
    ? TIMELINE_STAGES.findIndex((s) => s.status === detail.status)
    : 0;

  return (
    <DashboardLayout
      title="Complaint Details"
      subtitle="Full tracking timeline, evidence photograph, and status history"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <Link
          to="/citizen/complaints"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Complaints
        </Link>

        {error && <Alert variant="error">{error}</Alert>}

        {loading ? (
          <Card className="p-8 space-y-4">
            <div className="h-6 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="h-32 bg-slate-100 rounded-xl animate-pulse" />
          </Card>
        ) : (
          detail && (
            <>
              {/* Header Card */}
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-sm font-bold text-emerald-700">
                      {detail.complaint_number}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">
                      {detail.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Submitted {new Date(detail.created_at).toLocaleString()} • Category:{' '}
                      <strong>{detail.category}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={detail.priority} />
                    <StatusBadge status={detail.status} />
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed pt-2 border-t border-slate-100">
                  {detail.description}
                </p>

                <div className="grid sm:grid-cols-2 gap-4 pt-2 text-sm">
                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                    <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-slate-500">Location</p>
                      <p className="font-medium text-slate-900">
                        {detail.address}, {detail.ward}, {detail.city}
                      </p>
                      {detail.landmark && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          Landmark: {detail.landmark}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                    <UserIcon className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-slate-500">Assigned Sanitation Staff</p>
                      <p className="font-medium text-slate-900">
                        {detail.assigned_staff
                          ? `${detail.assigned_staff.full_name} (${detail.assigned_staff.phone})`
                          : 'Awaiting municipal assignment'}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Progress Stepper */}
              <Card className="p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  Resolution Progress
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                  {TIMELINE_STAGES.map((stage, idx) => {
                    const completed = idx <= currentStageIdx;
                    return (
                      <div
                        key={stage.status}
                        className={`rounded-xl border p-3 text-center ${
                          completed
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                            : 'border-slate-200 bg-slate-50/50 text-slate-400'
                        }`}
                      >
                        <div className="flex justify-center mb-1.5">
                          {completed ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <Clock className="h-5 w-5 text-slate-300" />
                          )}
                        </div>
                        <p className="text-xs font-semibold">{stage.label}</p>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Photos & History */}
              <div className="grid lg:grid-cols-2 gap-6">
                <Card className="p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Submitted Photograph
                  </h3>
                  {detail.image_path ? (
                    <SecureImage
                      path={detail.image_path}
                      alt={`Waste report ${detail.complaint_number}`}
                      className="w-full max-h-72 object-contain rounded-xl border border-slate-200 bg-slate-50"
                    />
                  ) : (
                    <p className="text-sm text-slate-500 py-8 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
                      No photograph was attached to this complaint.
                    </p>
                  )}

                  {detail.resolution_image_path && (
                    <div className="pt-4 border-t border-slate-100 space-y-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        Resolution Photograph
                      </h4>
                      <SecureImage
                        path={detail.resolution_image_path}
                        alt="Resolution evidence"
                        className="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                  )}
                </Card>

                <Card className="p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Status History Log
                  </h3>
                  <ol className="space-y-4">
                    {detail.history.map((h) => (
                      <li
                        key={h.id}
                        className="border-l-2 border-emerald-300 pl-4 space-y-1"
                      >
                        <p className="text-sm font-bold text-slate-900">
                          {STATUS_LABELS[h.new_status as ComplaintStatus] || h.new_status}
                        </p>
                        {h.notes && <p className="text-xs text-slate-600">{h.notes}</p>}
                        <p className="text-[11px] text-slate-400">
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
    </DashboardLayout>
  );
}
