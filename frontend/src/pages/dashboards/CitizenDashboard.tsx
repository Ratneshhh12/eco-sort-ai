import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  FileText,
  Leaf,
  Recycle,
  RefreshCw,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { citizenService } from '../../services/citizenService';
import { STATUS_LABELS, type CitizenDashboardData, type ComplaintStatus } from '../../types/complaint';

const awarenessTopics = [
  {
    icon: Recycle,
    title: 'Waste Segregation',
    tip: 'Separate wet organic scraps from dry recyclables (paper, plastic, metal, glass) at source to prevent contamination.',
  },
  {
    icon: Leaf,
    title: 'Organic Waste & Composting',
    tip: 'Kitchen scraps and garden trimmings can be composted or routed to wet-waste collection instead of landfills.',
  },
  {
    icon: Sparkles,
    title: 'Plastic Reduction',
    tip: 'Rinse PET bottles and HDPE containers before recycling; avoid single-use bags where reusable alternatives work.',
  },
  {
    icon: Cpu,
    title: 'E-Waste Disposal',
    tip: 'Never discard batteries, chargers, or electronics in household bins. Use authorized municipal e-waste drop-offs.',
  },
];

export function CitizenDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<CitizenDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tipsModalOpen, setTipsModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await citizenService.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const stats = data?.stats ?? {
    total_reports: 0,
    pending_reports: 0,
    in_progress: 0,
    resolved: 0,
  };

  const overviewCards = [
    { label: 'Total Reports', value: stats.total_reports, icon: FileText },
    { label: 'Pending Reports', value: stats.pending_reports, icon: Clock },
    { label: 'In Progress', value: stats.in_progress, icon: ClipboardList },
    { label: 'Resolved', value: stats.resolved, icon: CheckCircle2 },
  ];

  const filteredReports = (data?.recent_reports ?? []).filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter
  );

  return (
    <DashboardLayout
      title="Citizen Portal"
      subtitle="Report waste issues, scan waste with AI, and track resolution"
    >
      <div className="space-y-6">
        {error && (
          <Alert variant="error" title="Could not load dashboard">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {/* Greeting Banner */}
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-emerald-200/80 bg-emerald-50/40">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Citizen Workspace
            </p>
            <h2 className="text-2xl font-bold text-slate-900 mt-1">
              Welcome back, {user?.full_name}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Keep your neighborhood clean by reporting waste issues and classifying
              recyclables.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to="/citizen/ai-scanner">
              <Button variant="outline">
                <ScanLine className="h-4 w-4" />
                AI Scanner
              </Button>
            </Link>
            <Link to="/citizen/report">
              <Button>
                <Camera className="h-4 w-4" />
                Report Waste
              </Button>
            </Link>
          </div>
        </Card>

        {/* Overview Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {overviewCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{item.label}</p>
                  {loading ? (
                    <div className="h-8 w-12 mt-1.5 rounded-lg bg-slate-200 animate-pulse" />
                  ) : (
                    <p className="text-2xl font-bold text-slate-900 mt-1">{item.value}</p>
                  )}
                </div>
                <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
              </Card>
            );
          })}
        </div>

        {/* Quick Actions */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/citizen/report" className="group">
            <Card className="p-4 hover:border-emerald-300 hover:shadow-sm transition-all flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  Report Waste
                </p>
                <p className="text-xs text-slate-500">Submit a new complaint</p>
              </div>
            </Card>
          </Link>

          <Link to="/citizen/ai-scanner" className="group">
            <Card className="p-4 hover:border-emerald-300 hover:shadow-sm transition-all flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <ScanLine className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  Scan Waste with AI
                </p>
                <p className="text-xs text-slate-500">Identify waste &amp; tips</p>
              </div>
            </Card>
          </Link>

          <Link to="/citizen/complaints" className="group">
            <Card className="p-4 hover:border-emerald-300 hover:shadow-sm transition-all flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Search className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  Track Complaint
                </p>
                <p className="text-xs text-slate-500">Search &amp; view timelines</p>
              </div>
            </Card>
          </Link>

          <button
            type="button"
            onClick={() => setTipsModalOpen(true)}
            className="text-left group cursor-pointer"
          >
            <Card className="p-4 hover:border-emerald-300 hover:shadow-sm transition-all flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                <Recycle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  Recycling Tips
                </p>
                <p className="text-xs text-slate-500">Segregation best practices</p>
              </div>
            </Card>
          </button>
        </div>

        {/* Recent Reports + Activity */}
        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Recent Reports</h3>
                <p className="text-xs text-slate-500">
                  Your latest submitted waste complaints
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Filter recent reports by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
                <Link
                  to="/citizen/complaints"
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : (data?.recent_reports ?? []).length === 0 ? (
              <div className="text-center py-10 px-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <Trash2 className="h-6 w-6" />
                </div>
                <h4 className="text-base font-semibold text-slate-900">
                  You haven&apos;t submitted any waste reports yet.
                </h4>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Report overflowing bins, illegal dumping, or roadside waste in your
                  ward to get started.
                </p>
                <div className="mt-4">
                  <Link to="/citizen/report">
                    <Button>Submit Your First Report</Button>
                  </Link>
                </div>
              </div>
            ) : filteredReports.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No recent reports match the selected status filter.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredReports.map((report) => (
                  <Link
                    key={report.id}
                    to={`/citizen/complaints/${report.id}`}
                    className="block py-3.5 hover:bg-slate-50/80 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-emerald-700">
                            {report.complaint_number}
                          </span>
                          <span className="text-xs text-slate-400">•</span>
                          <span className="text-xs text-slate-500">{report.category}</span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                          {report.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {report.ward}, {report.city} •{' '}
                          {new Date(report.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={report.priority} />
                        <StatusBadge status={report.status} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Reporting Activity */}
          <Card className="p-6">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Waste Reporting Activity
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Recent timeline events on your reports
            </p>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : (data?.recent_activity ?? []).length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
                Activity will appear here once you submit your first waste report.
              </p>
            ) : (
              <ol className="space-y-3.5">
                {(data?.recent_activity ?? []).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 text-xs border-l-2 border-emerald-200 pl-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        Status:{' '}
                        {STATUS_LABELS[item.new_status as ComplaintStatus] ||
                          item.new_status}
                      </p>
                      {item.notes && (
                        <p className="text-slate-600 mt-0.5">{item.notes}</p>
                      )}
                      <p className="text-slate-400 mt-1">
                        {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        {/* Waste Awareness */}
        <Card className="p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">
              Waste Awareness &amp; Segregation Guide
            </h3>
            <p className="text-xs text-slate-500">
              General best practices for cleaner neighborhoods (local municipal rules may
              differ)
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {awarenessTopics.map((topic) => {
              const Icon = topic.icon;
              return (
                <div
                  key={topic.title}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2"
                >
                  <div className="h-9 w-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{topic.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{topic.tip}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Modal
        open={tipsModalOpen}
        onClose={() => setTipsModalOpen(false)}
        title="Quick Recycling & Segregation Tips"
      >
        <ul className="space-y-2.5 text-sm text-slate-700">
          <li>
            <strong>Dry Recyclables:</strong> Keep paper, cardboard, clean plastics, and
            metal cans dry and uncontaminated.
          </li>
          <li>
            <strong>Wet / Organic Waste:</strong> Compost food scraps or place in
            designated organic collection bins.
          </li>
          <li>
            <strong>E-Waste &amp; Hazardous Items:</strong> Route batteries, electronics,
            and broken glass to authorized collection centers.
          </li>
        </ul>
      </Modal>
    </DashboardLayout>
  );
}
