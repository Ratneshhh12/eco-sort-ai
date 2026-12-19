import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Lightbulb, RefreshCw } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { operationsService } from '../../services/operationsService';
import {
  COMPLAINT_CATEGORIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../../types/complaint';

interface AnalyticsPayload {
  kpis: Record<string, number>;
  charts: {
    trends: { period: string; count: number }[];
    status_distribution: { status: string; count: number }[];
    category_distribution: { category: string; count: number }[];
    ward_comparison: { ward: string; total: number; resolved: number; pending: number }[];
    resolution_time_trends: { period: string; avg_hours: number }[];
    staff_performance: { staff_id: string; name: string; assigned: number; resolved: number }[];
    priority_distribution: { priority: string; count: number }[];
    reporting_sources: { source: string; count: number }[];
  };
  insights: string[];
  staff_options: { id: string; name: string }[];
}

const PIE_COLORS = ['#059669', '#0284c7', '#f59e0b', '#6366f1', '#ef4444', '#14b8a6'];

export function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trendRange, setTrendRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [ward, setWard] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [staffId, setStaffId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = (await operationsService.getAnalytics({
        trend_range: trendRange,
        date_from: dateFrom,
        date_to: dateTo,
        ward,
        category,
        status,
        priority,
        staff_id: staffId,
      })) as AnalyticsPayload;
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [trendRange, dateFrom, dateTo, ward, category, status, priority, staffId]);

  useEffect(() => {
    void load();
  }, [load]);

  const k = data?.kpis ?? {};
  const kpiCards = [
    { label: 'Total Complaints', value: k.total_complaints ?? 0 },
    { label: 'This Month', value: k.this_month_complaints ?? 0 },
    { label: 'Resolved', value: k.resolved_complaints ?? 0 },
    { label: 'Pending', value: k.pending_complaints ?? 0 },
    { label: 'In Progress', value: k.in_progress_complaints ?? 0 },
    { label: 'Overdue', value: k.overdue_complaints ?? 0 },
    { label: 'Resolution Rate', value: `${k.resolution_rate ?? 0}%` },
    { label: 'Avg Resolution', value: `${k.avg_resolution_hours ?? 0}h` },
    { label: 'Reopened', value: k.reopened_complaints ?? 0 },
    { label: 'Unassigned', value: k.unassigned_complaints ?? 0 },
  ];

  return (
    <DashboardLayout
      title="Advanced Analytics"
      subtitle="Data-driven municipal waste KPIs, trends, ward comparisons, and operational insights"
    >
      <div className="space-y-6">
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

        {/* Filter Bar */}
        <Card className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="date"
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="date"
            aria-label="Date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Filter by Ward..."
            value={ward}
            onChange={(e) => setWard(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            aria-label="Trend Range"
            value={trendRange}
            onChange={(e) => setTrendRange(e.target.value as 'daily' | 'weekly' | 'monthly')}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="daily">Daily Trend</option>
            <option value="weekly">Weekly Trend</option>
            <option value="monthly">Monthly Trend</option>
          </select>

          <select
            aria-label="Filter category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Priorities</option>
            {(Object.keys(PRIORITY_LABELS) as ComplaintPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter staff"
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Staff Members</option>
            {(data?.staff_options ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Card>

        {/* 10 KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
          {kpiCards.map((item) => (
            <Card key={item.label} className="p-4">
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              {loading ? (
                <div className="h-7 w-14 mt-1.5 rounded bg-slate-200 animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-slate-900 mt-1">{item.value}</p>
              )}
            </Card>
          ))}
        </div>

        {/* Rule-Based Insights */}
        <Card className="p-5 border-emerald-200 bg-emerald-50/40 space-y-2.5">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
            <Lightbulb className="h-4 w-4" />
            Rule-Based Operational Insights (Computed from Database)
          </div>
          {(data?.insights ?? []).length === 0 ? (
            <p className="text-xs text-slate-600">
              No operational insights available yet. Insights populate automatically as
              complaints are recorded.
            </p>
          ) : (
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
              {data!.insights.map((ins) => (
                <li key={ins}>{ins}</li>
              ))}
            </ul>
          )}
        </Card>

        {/* Charts Grid */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              1. Complaint Volume Trend ({trendRange})
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.charts.trends ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#059669" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              2. Complaint Status Distribution
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.charts.status_distribution ?? []}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {(data?.charts.status_distribution ?? []).map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              3. Waste Category Distribution
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.charts.category_distribution ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#059669" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              4. Ward-Wise Complaint Comparison
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.charts.ward_comparison ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="ward" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Total" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="resolved" name="Resolved" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              5. Resolution Time Trends (Hours)
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.charts.resolution_time_trends ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="avg_hours" stroke="#0284c7" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              6. Staff Performance (Assigned vs Resolved)
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.charts.staff_performance ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="assigned" name="Assigned" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="resolved" name="Resolved" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              7. Priority Distribution
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.charts.priority_distribution ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="priority" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#f59e0b" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              8. Reporting &amp; AI Scanner Usage
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.charts.reporting_sources ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="source" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#14b8a6" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
