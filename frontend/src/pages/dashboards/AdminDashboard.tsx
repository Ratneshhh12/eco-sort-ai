import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Map as MapIcon,
  Percent,
  RefreshCw,
  Timer,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { operationsService } from '../../services/operationsService';
import type { AdminDashboardData } from '../../types/operations';

export function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [trendRange, setTrendRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await operationsService.getAdminDashboard(trendRange);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [trendRange]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleExportReport = () => {
    if (!data) return;
    const rows = [
      ['Complaint ID', 'Title', 'Category', 'Ward', 'Priority', 'Status', 'Assigned Staff', 'Created At'],
      ...data.recent_complaints.map((c) => [
        c.complaint_number,
        `"${c.title.replace(/"/g, '""')}"`,
        c.category,
        c.ward,
        c.priority,
        c.status,
        c.assigned_staff_name || 'Unassigned',
        c.created_at,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecosort-municipal-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const m = data?.metrics ?? {
    total_complaints: 0,
    pending_complaints: 0,
    assigned_complaints: 0,
    in_progress: 0,
    resolved_complaints: 0,
    overdue_complaints: 0,
    avg_resolution_hours: 0,
    resolution_rate: 0,
  };

  const statCards = [
    { label: 'Total Complaints', value: m.total_complaints, icon: ClipboardList },
    { label: 'Pending', value: m.pending_complaints, icon: Clock },
    { label: 'Assigned', value: m.assigned_complaints, icon: UserCheck },
    { label: 'In Progress', value: m.in_progress, icon: RefreshCw },
    { label: 'Resolved', value: m.resolved_complaints, icon: CheckCircle2 },
    { label: 'Overdue', value: m.overdue_complaints, icon: AlertTriangle },
    { label: 'Avg Resolution', value: `${m.avg_resolution_hours}h`, icon: Timer },
    { label: 'Resolution Rate', value: `${m.resolution_rate}%`, icon: Percent },
  ];

  return (
    <DashboardLayout
      title="Municipal Admin Command"
      subtitle="Live complaints, ward performance, staff workload, and verification queues"
    >
      <div className="space-y-6">
        {error && (
          <Alert variant="error" title="Dashboard Load Error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {/* Quick Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/complaints">
              <Button size="sm">View All Complaints</Button>
            </Link>
            <Link to="/admin/assignments">
              <Button size="sm" variant="outline">
                <UserCheck className="h-4 w-4" />
                Assign Staff
              </Button>
            </Link>
            <Link to="/admin/wards">
              <Button size="sm" variant="outline">
                <Building2 className="h-4 w-4" />
                Manage Wards
              </Button>
            </Link>
            <Link to="/admin/staff">
              <Button size="sm" variant="outline">
                <Users className="h-4 w-4" />
                Manage Staff
              </Button>
            </Link>
            <Link to="/admin/map">
              <Button size="sm" variant="outline">
                <MapIcon className="h-4 w-4" />
                View Map
              </Button>
            </Link>
          </div>
          <Button size="sm" variant="secondary" onClick={handleExportReport} disabled={!data}>
            <Download className="h-4 w-4" />
            Generate Report (CSV)
          </Button>
        </div>

        {/* 8 Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{item.label}</p>
                  {loading ? (
                    <div className="h-7 w-14 mt-1.5 rounded bg-slate-200 animate-pulse" />
                  ) : (
                    <p className="text-2xl font-bold text-slate-900 mt-1">{item.value}</p>
                  )}
                </div>
                <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
              </Card>
            );
          })}
        </div>

        {/* Operational Monitoring & Recommendations */}
        {data && (data.monitoring.recommendations.length > 0 || data.monitoring.awaiting_verification_count > 0) && (
          <Alert variant="warning" title="Operational Monitoring Attention">
            <ul className="list-disc pl-4 space-y-1 text-xs">
              {data.monitoring.recommendations.map((rec) => (
                <li key={rec}>{rec}</li>
              ))}
            </ul>
          </Alert>
        )}

        {/* Charts Row */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Complaint Trends</h3>
                <p className="text-xs text-slate-500">Actual submission volume over time</p>
              </div>
              <select
                aria-label="Trend range"
                value={trendRange}
                onChange={(e) => setTrendRange(e.target.value as 'daily' | 'weekly' | 'monthly')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            {(data?.complaint_trends ?? []).length === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
                No complaint trend data recorded yet.
              </div>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data!.complaint_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="#059669"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-6">
            <div className="mb-4">
              <h3 className="text-base font-bold text-slate-900">Waste Category Breakdown</h3>
              <p className="text-xs text-slate-500">Complaints grouped by waste stream</p>
            </div>
            {(data?.waste_category_chart ?? []).length === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
                No category data recorded yet.
              </div>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data!.waste_category_chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        {/* Priority Breakdown & Ward Performance */}
        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Priority Complaints</h3>
            <div className="space-y-2.5 text-sm">
              {[
                { label: 'Urgent (Critical)', count: data?.priority_counts.urgent ?? 0, color: 'bg-red-500' },
                { label: 'High', count: data?.priority_counts.high ?? 0, color: 'bg-orange-500' },
                { label: 'Medium', count: data?.priority_counts.medium ?? 0, color: 'bg-sky-500' },
                { label: 'Low', count: data?.priority_counts.low ?? 0, color: 'bg-slate-400' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                  <div className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${row.color}`} />
                    <span className="font-medium text-slate-700">{row.label}</span>
                  </div>
                  <span className="font-bold text-slate-900">{row.count}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Ward Performance</h3>
              <Link to="/admin/wards" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
                Manage Wards →
              </Link>
            </div>
            {(data?.ward_performance ?? []).length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-xl">
                No ward complaint data available yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-3">Ward</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2 pr-3">Pending</th>
                      <th className="py-2 pr-3">Resolved</th>
                      <th className="py-2 text-right">Resolution Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data!.ward_performance.map((w) => (
                      <tr key={w.ward}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{w.ward}</td>
                        <td className="py-2.5 pr-3">{w.total}</td>
                        <td className="py-2.5 pr-3">{w.pending}</td>
                        <td className="py-2.5 pr-3">{w.resolved}</td>
                        <td className="py-2.5 text-right font-semibold text-emerald-700">
                          {w.resolution_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Recent Complaints */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Complaints</h3>
            <Link to="/admin/complaints" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
              View all →
            </Link>
          </div>
          {(data?.recent_complaints ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-xl">
              No complaints submitted yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-3">ID</th>
                    <th className="py-2.5 pr-3">Title</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3">Ward</th>
                    <th className="py-2.5 pr-3">Priority</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3">Assigned Staff</th>
                    <th className="py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data!.recent_complaints.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono text-xs font-bold text-emerald-700">
                        <Link to={`/admin/complaints/${c.id}`}>{c.complaint_number}</Link>
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-900">
                        <Link to={`/admin/complaints/${c.id}`} className="hover:text-emerald-700">
                          {c.title}
                        </Link>
                      </td>
                      <td className="py-3 pr-3 text-slate-600">{c.category}</td>
                      <td className="py-3 pr-3 text-slate-600">{c.ward}</td>
                      <td className="py-3 pr-3">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        {c.assigned_staff_name || 'Unassigned'}
                      </td>
                      <td className="py-3 text-right text-xs text-slate-500">
                        {new Date(c.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
