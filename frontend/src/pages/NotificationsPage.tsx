import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { useAuth } from '../context/AuthContext';
import { operationsService } from '../services/operationsService';
import type { NotificationItem, NotificationsResponse } from '../types/operations';

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = (await operationsService.getFilteredNotifications(
        category || undefined,
        unreadOnly
      )) as NotificationsResponse;
      setItems(res.items);
      setUnreadCount(res.unread_count);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [category, unreadOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    await operationsService.markNotificationRead(id).catch(() => undefined);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await operationsService.markAllNotificationsRead().catch(() => undefined);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const handleDelete = async (id: string) => {
    await operationsService.deleteNotification(id).catch(() => undefined);
    setItems((prev) => prev.filter((n) => n.id !== id));
  };

  const getLink = (complaintId: string | null) => {
    if (!complaintId || !user) return null;
    if (user.role === 'admin') return `/admin/complaints/${complaintId}`;
    if (user.role === 'staff') return `/staff/tasks/${complaintId}`;
    return `/citizen/complaints/${complaintId}`;
  };

  return (
    <DashboardLayout
      title="Notification Center"
      subtitle="Stay updated on complaint progress, assignments, and verification alerts"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {error && <Alert variant="error">{error}</Alert>}

        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by notification category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              <option value="new_complaint">New Complaints</option>
              <option value="urgent_complaint">Urgent Alerts</option>
              <option value="assignment">Assignments</option>
              <option value="status_update">Status Updates</option>
              <option value="resolution">Resolutions</option>
            </select>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              Unread only ({unreadCount})
            </label>
          </div>

          <Button
            size="sm"
            variant="outline"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        </Card>

        <Card className="p-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-500">
              <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              No notifications match your current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((n) => {
                const target = getLink(n.related_complaint_id);
                return (
                  <div
                    key={n.id}
                    className={`py-4 flex flex-wrap items-start justify-between gap-3 ${
                      !n.is_read ? 'bg-emerald-50/40 -mx-3 px-3 rounded-xl' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {!n.is_read && (
                          <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0" />
                        )}
                        <p className="text-sm font-bold text-slate-900">{n.title}</p>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {n.category}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{n.message}</p>
                      <p className="text-xs text-slate-400">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {target && (
                        <Link to={target}>
                          <Button size="sm" variant="outline">
                            Open
                          </Button>
                        </Link>
                      )}
                      {!n.is_read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleMarkRead(n.id)}
                        >
                          Mark Read
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete notification"
                        onClick={() => void handleDelete(n.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
