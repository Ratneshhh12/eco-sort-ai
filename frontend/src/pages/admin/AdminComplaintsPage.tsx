import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { operationsService } from '../../services/operationsService';
import {
  COMPLAINT_CATEGORIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../../types/complaint';
import type { AdminComplaintListResponse } from '../../types/operations';

export function AdminComplaintsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [ward, setWard] = useState('');
  const [priority, setPriority] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminComplaintListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await operationsService.getAdminComplaints({
        search: search.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        ward: ward.trim() || undefined,
        priority: priority || undefined,
        sort_by: sortBy,
        sort_dir: 'desc',
        page,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaints.');
    } finally {
      setLoading(false);
    }
  }, [search, status, category, ward, priority, sortBy, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <DashboardLayout
      title="Complaint Management"
      subtitle="Search, review, prioritize, assign, and verify municipal waste complaints"
    >
      <div className="space-y-5">
        {error && <Alert variant="error">{error}</Alert>}

        <Card className="p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search Complaint ID or Title..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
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
            aria-label="Filter category"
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

          <select
            aria-label="Filter priority"
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Priorities</option>
            {(Object.keys(PRIORITY_LABELS) as ComplaintPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              value={ward}
              onChange={(e) => {
                setWard(e.target.value);
                setPage(1);
              }}
              placeholder="Ward..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs"
            >
              <option value="created_at">Newest</option>
              <option value="priority">Priority</option>
              <option value="status">Status</option>
            </select>
          </div>
        </Card>

        <Card className="p-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (data?.items ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">
              No complaints match your filters.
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
                    <th className="py-2.5 pr-3">Assigned</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data!.items.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono text-xs font-bold text-emerald-700">
                        {c.complaint_number}
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-900">{c.title}</td>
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
                      <td className="py-3 text-right">
                        <Link to={`/admin/complaints/${c.id}`}>
                          <Button size="sm" variant="outline">
                            Manage
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && data.total_pages > 1 && (
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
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
