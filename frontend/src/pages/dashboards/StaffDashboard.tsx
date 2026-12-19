import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { operationsService } from '../../services/operationsService';
import type { StaffDashboardData, StaffTask } from '../../types/operations';

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'New Assignments', value: 'new' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Completed', value: 'completed' },
  { label: 'Urgent', value: 'urgent' },
] as const;

export function StaffDashboard() {
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [filterBy, setFilterBy] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, t] = await Promise.all([
        operationsService.getStaffDashboard(),
        operationsService.getStaffTasks(filterBy),
      ]);
      setDash(d);
      setTasks(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff tasks.');
    } finally {
      setLoading(false);
    }
  }, [filterBy]);

  useEffect(() => {
    void load();
  }, [load]);

  const s = dash?.stats ?? {
    today_assigned: 0,
    pending_tasks: 0,
    in_progress: 0,
    completed: 0,
    urgent_tasks: 0,
  };

  const statCards = [
    { label: "Today's Assigned", value: s.today_assigned, icon: ClipboardCheck },
    { label: 'Pending', value: s.pending_tasks, icon: Clock },
    { label: 'In Progress', value: s.in_progress, icon: Wrench },
    { label: 'Completed', value: s.completed, icon: CheckCircle2 },
    { label: 'Urgent', value: s.urgent_tasks, icon: AlertTriangle },
  ];

  return (
    <DashboardLayout
      title="Field Staff Portal"
      subtitle="View assigned tasks, update work status, and upload completion evidence"
    >
      <div className="space-y-5">
        {error && (
          <Alert variant="error">
            <div className="flex items-center justify-between gap-2">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={() => void load()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {/* Mobile-friendly Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {statCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                  <p className="text-xl font-bold text-slate-900 mt-0.5">{item.value}</p>
                </div>
                <Icon className="h-5 w-5 text-emerald-600 shrink-0" />
              </Card>
            );
          })}
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilterBy(f.value)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                filterBy === f.value
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Task Cards */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <Card className="p-10 text-center text-sm text-slate-500">
            No tasks found for the selected filter.
          </Card>
        ) : (
          <div className="space-y-3">
            {tasks.map((t) => (
              <Link
                key={t.complaint_id}
                to={`/staff/tasks/${t.complaint_id}`}
                className="block"
              >
                <Card className="p-5 hover:border-emerald-300 transition-all space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-emerald-700">
                          {t.complaint_number}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600">{t.category}</span>
                        {t.is_overdue && (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[10px]">
                            OVERDUE
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1">{t.title}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {t.address}, {t.ward}
                    </span>
                    <span>
                      {t.deadline
                        ? `Deadline: ${new Date(t.deadline).toLocaleString()}`
                        : `Assigned: ${t.assigned_at ? new Date(t.assigned_at).toLocaleDateString() : 'Recently'}`}
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
