import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, PlusCircle, Search, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { citizenService } from '../../services/citizenService';
import {
  COMPLAINT_CATEGORIES,
  type PaginatedComplaints,
} from '../../types/complaint';

const STATUS_TABS = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Assigned', value: 'assigned' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Resolved', value: 'resolved' },
];

export function ComplaintsListPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedComplaints | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await citizenService.getMyComplaints({
        search: search.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        date_from: dateFrom || undefined,
        page,
        page_size: 10,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaints.');
    } finally {
      setLoading(false);
    }
  }, [search, status, category, dateFrom, page]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  return (
    <DashboardLayout
      title="My Complaints"
      subtitle="Search, filter, and track every waste report you have submitted"
    >
      <div className="space-y-5">
        {error && <Alert variant="error">{error}</Alert>}

        {/* Filter & Search Bar */}
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setStatus(tab.value);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    status === tab.value
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link to="/citizen/report">
              <Button size="sm">
                <PlusCircle className="h-4 w-4" />
                New Report
              </Button>
            </Link>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by Complaint ID or Title..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="relative">
              <Calendar className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                aria-label="Filter from date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>
        </Card>

        {/* Complaints Table / List */}
        <Card className="p-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (data?.items ?? []).length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                <Trash2 className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                No matching waste complaints found
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Try clearing your search filters or submit a new waste report.
              </p>
              <div className="mt-4">
                <Link to="/citizen/report">
                  <Button>Submit Your First Report</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data!.items.map((c) => (
                <Link
                  key={c.id}
                  to={`/citizen/complaints/${c.id}`}
                  className="block py-4 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-emerald-700">
                          {c.complaint_number}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600">{c.category}</span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-500">
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1">{c.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {c.ward}, {c.city}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {data && data.total_pages > 1 && (
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {data.page} of {data.total_pages} ({data.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
