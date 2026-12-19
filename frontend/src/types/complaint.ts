export type ComplaintStatus =
  | 'pending'
  | 'under_review'
  | 'assigned'
  | 'accepted'
  | 'in_progress'
  | 'resolution_submitted'
  | 'resolved'
  | 'rejected'
  | 'reopened';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical';

export const COMPLAINT_CATEGORIES = [
  'Garbage Overflow',
  'Illegal Dumping',
  'Missed Collection',
  'Roadside Waste',
  'Plastic Waste',
  'Organic Waste',
  'Construction Waste',
  'Electronic Waste',
  'Other',
] as const;

export const WASTE_CATEGORIES = [
  'Plastic',
  'Paper',
  'Cardboard',
  'Metal',
  'Glass',
  'Organic Waste',
  'E-Waste',
  'Construction Waste',
  'Mixed Waste',
  'Unknown',
] as const;

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  pending: 'Pending',
  under_review: 'Under Review',
  assigned: 'Assigned',
  accepted: 'Accepted',
  in_progress: 'In Progress',
  resolution_submitted: 'Resolution Submitted',
  resolved: 'Resolved',
  rejected: 'Rejected',
  reopened: 'Reopened',
};

export const PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export interface ComplaintHistoryItem {
  id: string;
  complaint_id: string;
  previous_status: string | null;
  new_status: string;
  updated_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface Complaint {
  id: string;
  complaint_number: string;
  citizen_id: string;
  assigned_staff_id: string | null;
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
  resolution_notes: string | null;
  resolution_image_path: string | null;
  ai_predicted_category: string | null;
  ai_confidence: number | null;
  created_at: string;
  updated_at: string;
}

export interface ComplaintDetail extends Complaint {
  assigned_staff: {
    id: string;
    full_name: string;
    phone: string;
  } | null;
  history: ComplaintHistoryItem[];
}

export interface PaginatedComplaints {
  items: Complaint[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CitizenDashboardData {
  role: string;
  phase: string;
  user_name: string;
  stats: {
    total_reports: number;
    pending_reports: number;
    in_progress: number;
    resolved: number;
  };
  recent_reports: Complaint[];
  recent_activity: ComplaintHistoryItem[];
}

export interface AIClassifyResponse {
  id: string;
  image_path: string;
  predicted_category: string;
  confidence: number;
  confidence_tier: 'high' | 'moderate' | 'low';
  model_version: string;
  is_demo_mode: boolean;
  mode_notice: string;
  handling_instructions: string;
  recycling_recommendation: string;
  hazard_warning: string | null;
  created_at: string;
}

export interface AIFeedbackResponse {
  id: string;
  predicted_category: string;
  user_correction: string;
  feedback_notes: string | null;
  message: string;
}
