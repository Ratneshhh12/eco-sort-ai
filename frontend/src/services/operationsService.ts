import { apiRequest, getStoredToken } from './api';
import type { AccountStatus } from '../types/auth';
import type { ComplaintPriority, ComplaintStatus } from '../types/complaint';
import type {
  AdminComplaintDetail,
  AdminComplaintListResponse,
  AdminDashboardData,
  AssignmentHistoryItem,
  AssignmentItem,
  MapComplaintsResponse,
  NotificationsResponse,
  StaffDashboardData,
  StaffMember,
  StaffTask,
  StaffTaskDetail,
  Ward,
} from '../types/operations';

export const operationsService = {
  // Notifications
  getNotifications(): Promise<NotificationsResponse> {
    return apiRequest<NotificationsResponse>('/notifications');
  },
  markNotificationRead(id: string): Promise<void> {
    return apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
  },
  markAllNotificationsRead(): Promise<void> {
    return apiRequest('/notifications/read-all', { method: 'POST' });
  },

  // Admin Dashboard & Complaints
  getAdminDashboard(trendRange: 'daily' | 'weekly' | 'monthly' = 'daily'): Promise<AdminDashboardData> {
    return apiRequest<AdminDashboardData>(`/admin/dashboard?trend_range=${trendRange}`);
  },
  getAdminComplaints(params: {
    search?: string;
    status?: string;
    category?: string;
    ward?: string;
    priority?: string;
    date_from?: string;
    date_to?: string;
    sort_by?: string;
    sort_dir?: string;
    page?: number;
  } = {}): Promise<AdminComplaintListResponse> {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return apiRequest<AdminComplaintListResponse>(`/admin/complaints${qs ? `?${qs}` : ''}`);
  },
  getAdminComplaintDetail(id: string): Promise<AdminComplaintDetail> {
    return apiRequest<AdminComplaintDetail>(`/admin/complaints/${encodeURIComponent(id)}`);
  },
  reviewComplaint(
    id: string,
    payload: {
      status?: ComplaintStatus;
      priority?: ComplaintPriority;
      category?: string;
      admin_notes?: string;
    }
  ): Promise<{ message: string; status: string }> {
    return apiRequest(`/admin/complaints/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  verifyResolution(
    id: string,
    decision: 'approve' | 'reject' | 'request_evidence',
    reason?: string
  ): Promise<{ message: string; status: string }> {
    return apiRequest(`/admin/complaints/${id}/verify-resolution`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    });
  },

  // Staff Management
  listStaff(): Promise<StaffMember[]> {
    return apiRequest<StaffMember[]>('/admin/staff');
  },
  createStaff(payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    ward_id?: string;
    availability?: string;
  }): Promise<StaffMember> {
    return apiRequest<StaffMember>('/admin/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateStaff(
    userId: string,
    payload: {
      full_name?: string;
      phone?: string;
      ward_id?: string;
      account_status?: AccountStatus;
      availability?: string;
    }
  ): Promise<StaffMember> {
    return apiRequest<StaffMember>(`/admin/staff/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Wards
  listWards(): Promise<Ward[]> {
    return apiRequest<Ward[]>('/admin/wards');
  },
  createWard(payload: {
    ward_number: string;
    name: string;
    city: string;
    description?: string;
    boundary_geojson?: string;
    is_active?: boolean;
  }): Promise<Ward> {
    return apiRequest<Ward>('/admin/wards', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateWard(
    wardId: string,
    payload: {
      ward_number?: string;
      name?: string;
      city?: string;
      description?: string;
      boundary_geojson?: string;
      is_active?: boolean;
    }
  ): Promise<Ward> {
    return apiRequest<Ward>(`/admin/wards/${wardId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Assignments
  listAssignments(): Promise<AssignmentItem[]> {
    return apiRequest<AssignmentItem[]>('/admin/assignments');
  },
  createAssignment(payload: {
    complaint_id: string;
    staff_id: string;
    deadline?: string;
    priority?: ComplaintPriority;
    instructions?: string;
  }): Promise<{ message: string; workload_warning: string | null; assignment: AssignmentItem }> {
    return apiRequest('/admin/assignments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  reassignTask(
    assignmentId: string,
    payload: {
      staff_id: string;
      deadline?: string;
      priority?: ComplaintPriority;
      instructions?: string;
      reason?: string;
    }
  ): Promise<{ message: string; assignment: AssignmentItem }> {
    return apiRequest(`/admin/assignments/${assignmentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getAssignmentHistory(assignmentId: string): Promise<AssignmentHistoryItem[]> {
    return apiRequest<AssignmentHistoryItem[]>(`/admin/assignments/${assignmentId}/history`);
  },

  // Map
  getMapComplaints(params: {
    status?: string;
    category?: string;
    ward?: string;
    priority?: string;
    search?: string;
  } = {}): Promise<MapComplaintsResponse> {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    const qs = q.toString();
    return apiRequest<MapComplaintsResponse>(`/admin/map/complaints${qs ? `?${qs}` : ''}`);
  },
  updateComplaintCoordinates(
    complaintId: string,
    latitude: number,
    longitude: number
  ): Promise<{ message: string }> {
    return apiRequest(
      `/admin/complaints/${complaintId}/location?latitude=${latitude}&longitude=${longitude}`,
      { method: 'PATCH' }
    );
  },

  // Staff Portal
  getStaffDashboard(): Promise<StaffDashboardData> {
    return apiRequest<StaffDashboardData>('/staff/dashboard');
  },
  getStaffTasks(filterBy = 'all'): Promise<StaffTask[]> {
    return apiRequest<StaffTask[]>(`/staff/tasks?filter_by=${filterBy}`);
  },
  getStaffTaskDetail(complaintId: string): Promise<StaffTaskDetail> {
    return apiRequest<StaffTaskDetail>(`/staff/tasks/${complaintId}`);
  },
  acceptTask(complaintId: string): Promise<{ message: string; status: string }> {
    return apiRequest(`/staff/tasks/${complaintId}/accept`, { method: 'POST' });
  },
  startTask(complaintId: string): Promise<{ message: string; status: string }> {
    return apiRequest(`/staff/tasks/${complaintId}/start`, { method: 'POST' });
  },
  addProgressNote(complaintId: string, notes: string): Promise<{ message: string }> {
    const fd = new FormData();
    fd.append('notes', notes);
    return apiRequest(`/staff/tasks/${complaintId}/progress`, { method: 'POST', body: fd });
  },
  submitResolution(
    complaintId: string,
    notes: string,
    image?: File | null
  ): Promise<{ message: string; status: string }> {
    const fd = new FormData();
    fd.append('notes', notes);
    if (image) fd.append('image', image);
    return apiRequest(`/staff/tasks/${complaintId}/resolution`, { method: 'POST', body: fd });
  },
  requestReassignment(
    complaintId: string,
    reason: string,
    requestReassignmentFlag = true
  ): Promise<{ message: string }> {
    return apiRequest(`/staff/tasks/${complaintId}/reassignment-request`, {
      method: 'POST',
      body: JSON.stringify({ reason, request_reassignment: requestReassignmentFlag }),
    });
  },

  // Phase 4: Notifications delete & filter
  getFilteredNotifications(category?: string, unreadOnly = false) {
    const q = new URLSearchParams();
    if (category) q.set('category', category);
    if (unreadOnly) q.set('unread_only', 'true');
    const qs = q.toString();
    return apiRequest(`/notifications${qs ? `?${qs}` : ''}`);
  },
  deleteNotification(id: string): Promise<{ message: string }> {
    return apiRequest(`/notifications/${id}`, { method: 'DELETE' });
  },

  // Phase 4: Analytics & Reports
  getAnalytics(params: Record<string, string> = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    const qs = q.toString();
    return apiRequest(`/admin/analytics${qs ? `?${qs}` : ''}`);
  },
  getReport(params: Record<string, string> = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    const qs = q.toString();
    return apiRequest(`/admin/reports${qs ? `?${qs}` : ''}`);
  },
  async downloadReportCsv(params: Record<string, string> = {}): Promise<void> {
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    const token = getStoredToken();
    const res = await fetch(`${base}/admin/reports/export?${q.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export CSV report.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecosort-${params.report_type || 'municipal'}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // Phase 4: Profile & Settings
  updateProfile(full_name: string, phone: string) {
    return apiRequest('/profile', {
      method: 'PATCH',
      body: JSON.stringify({ full_name, phone }),
    });
  },
  changePassword(current_password: string, new_password: string): Promise<{ message: string }> {
    return apiRequest('/profile/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    });
  },
  getNotificationPrefs() {
    return apiRequest('/profile/notifications');
  },
  updateNotificationPrefs(payload: Record<string, boolean>) {
    return apiRequest('/profile/notifications', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getAdminSettings() {
    return apiRequest('/admin/settings');
  },
  updateAdminSettings(payload: Record<string, string | number>) {
    return apiRequest('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
