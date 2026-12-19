import type { AccountStatus } from './auth';
import type { ComplaintHistoryItem, ComplaintPriority, ComplaintStatus } from './complaint';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  related_complaint_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationsResponse {
  unread_count: number;
  items: NotificationItem[];
}

export interface AdminDashboardData {
  metrics: {
    total_complaints: number;
    pending_complaints: number;
    assigned_complaints: number;
    in_progress: number;
    resolved_complaints: number;
    overdue_complaints: number;
    avg_resolution_hours: number;
    resolution_rate: number;
  };
  priority_counts: {
    urgent: number;
    high: number;
    medium: number;
    low: number;
  };
  ward_performance: {
    ward: string;
    total: number;
    pending: number;
    resolved: number;
    resolution_rate: number;
  }[];
  complaint_trends: { period: string; count: number }[];
  waste_category_chart: { category: string; count: number }[];
  recent_complaints: {
    id: string;
    complaint_number: string;
    title: string;
    category: string;
    ward: string;
    priority: ComplaintPriority;
    status: ComplaintStatus;
    assigned_staff_name: string | null;
    created_at: string;
  }[];
  monitoring: {
    unassigned_count: number;
    awaiting_verification_count: number;
    reopened_count: number;
    overdue_count: number;
    reassignment_requests_count: number;
    recommendations: string[];
  };
}

export interface AdminComplaintListItem {
  id: string;
  complaint_number: string;
  title: string;
  category: string;
  ward: string;
  city: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  created_at: string;
}

export interface AdminComplaintListResponse {
  items: AdminComplaintListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ResolutionRecord {
  id: string;
  complaint_id: string;
  staff_id: string | null;
  staff_name: string | null;
  notes: string;
  completion_image_path: string | null;
  submitted_at: string;
  verification_status: 'pending_review' | 'approved' | 'rejected' | 'evidence_requested';
  verified_by: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
}

export interface AdminComplaintDetail {
  id: string;
  complaint_number: string;
  title: string;
  description: string;
  category: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  quantity_estimate: string | null;
  address: string;
  city: string;
  ward: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  image_path: string | null;
  admin_notes: string | null;
  resolution_notes: string | null;
  resolution_image_path: string | null;
  ai_predicted_category: string | null;
  ai_confidence: number | null;
  created_at: string;
  updated_at: string;
  citizen: { id: string; full_name: string } | null;
  assigned_staff: { id: string; full_name: string; phone: string } | null;
  history: ComplaintHistoryItem[];
  resolutions: ResolutionRecord[];
  latest_assignment_id: string | null;
}

export interface StaffMember {
  user_id: string;
  staff_code: string;
  full_name: string;
  email: string;
  phone: string;
  ward_id: string | null;
  ward_name: string | null;
  account_status: AccountStatus;
  availability: string;
  created_at: string;
  workload: {
    total_assigned: number;
    pending_tasks: number;
    active_tasks: number;
    completed_tasks: number;
    overdue_tasks: number;
  };
}

export interface Ward {
  id: string;
  ward_number: string;
  name: string;
  city: string;
  description: string | null;
  boundary_geojson: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  total_complaints: number;
  pending_complaints: number;
  in_progress_complaints: number;
  resolved_complaints: number;
  resolution_rate: number;
  assigned_staff_count: number;
}

export interface AssignmentItem {
  id: string;
  complaint_id: string;
  complaint_number: string | null;
  complaint_title: string | null;
  complaint_ward: string | null;
  complaint_category: string | null;
  staff_id: string;
  staff_name: string | null;
  assigned_by: string | null;
  deadline: string | null;
  priority: ComplaintPriority;
  instructions: string | null;
  status: string;
  unable_reason: string | null;
  reassignment_requested: boolean;
  is_overdue: boolean;
  created_at: string;
  updated_at: string;
}

export interface AssignmentHistoryItem {
  id: string;
  assignment_id: string;
  previous_staff_id: string | null;
  new_staff_id: string | null;
  changed_by: string | null;
  reason: string | null;
  created_at: string;
}

export interface MapComplaintPoint {
  id: string;
  complaint_number: string;
  title: string;
  category: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  ward: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export interface MapComplaintsResponse {
  mappable: MapComplaintPoint[];
  missing_coordinates: MapComplaintPoint[];
  ward_boundaries: {
    id: string;
    ward_number: string;
    name: string;
    boundary_geojson: string;
  }[];
}

export interface StaffTask {
  complaint_id: string;
  complaint_number: string;
  title: string;
  description: string;
  category: string;
  address: string;
  city: string;
  ward: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  image_path: string | null;
  assignment_id: string | null;
  assignment_status: string | null;
  instructions: string | null;
  deadline: string | null;
  assigned_at: string | null;
  is_overdue: boolean;
  reassignment_requested: boolean;
  created_at: string;
}

export interface StaffTaskDetail extends StaffTask {
  resolution_notes: string | null;
  resolution_image_path: string | null;
  history: ComplaintHistoryItem[];
  resolutions: ResolutionRecord[];
}

export interface StaffDashboardData {
  role: string;
  user_name: string;
  stats: {
    today_assigned: number;
    pending_tasks: number;
    in_progress: number;
    completed: number;
    urgent_tasks: number;
  };
  tasks: StaffTask[];
}
