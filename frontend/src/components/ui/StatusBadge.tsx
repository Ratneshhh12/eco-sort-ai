import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../../types/complaint';

const statusStyles: Record<ComplaintStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  under_review: 'bg-sky-50 text-sky-800 border-sky-200',
  assigned: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  accepted: 'bg-violet-50 text-violet-800 border-violet-200',
  in_progress: 'bg-blue-50 text-blue-800 border-blue-200',
  resolution_submitted: 'bg-teal-50 text-teal-800 border-teal-200',
  resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
  reopened: 'bg-orange-50 text-orange-800 border-orange-200',
};

const priorityStyles: Record<ComplaintPriority, string> = {
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  medium: 'bg-sky-50 text-sky-700 border-sky-200',
  high: 'bg-orange-50 text-orange-800 border-orange-200',
  critical: 'bg-red-50 text-red-800 border-red-200',
};

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        statusStyles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: ComplaintPriority }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        priorityStyles[priority] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {PRIORITY_LABELS[priority] || priority}
    </span>
  );
}
