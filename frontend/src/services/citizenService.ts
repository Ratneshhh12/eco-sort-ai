import { apiRequest } from './api';
import type {
  AIClassifyResponse,
  AIFeedbackResponse,
  CitizenDashboardData,
  Complaint,
  ComplaintDetail,
  ComplaintHistoryItem,
  PaginatedComplaints,
} from '../types/complaint';

export interface ComplaintQueryParams {
  search?: string;
  status?: string;
  category?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export const citizenService = {
  getDashboard(): Promise<CitizenDashboardData> {
    return apiRequest<CitizenDashboardData>('/citizen/dashboard');
  },

  createComplaint(formData: FormData): Promise<Complaint> {
    return apiRequest<Complaint>('/complaints', {
      method: 'POST',
      body: formData,
    });
  },

  getMyComplaints(params: ComplaintQueryParams = {}): Promise<PaginatedComplaints> {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.status) query.set('status', params.status);
    if (params.category) query.set('category', params.category);
    if (params.date_from) query.set('date_from', params.date_from);
    if (params.date_to) query.set('date_to', params.date_to);
    if (params.page) query.set('page', String(params.page));
    if (params.page_size) query.set('page_size', String(params.page_size));
    const qs = query.toString();
    return apiRequest<PaginatedComplaints>(`/complaints/my${qs ? `?${qs}` : ''}`);
  },

  getComplaintDetail(complaintId: string): Promise<ComplaintDetail> {
    return apiRequest<ComplaintDetail>(`/complaints/${encodeURIComponent(complaintId)}`);
  },

  getComplaintHistory(complaintId: string): Promise<ComplaintHistoryItem[]> {
    return apiRequest<ComplaintHistoryItem[]>(
      `/complaints/${encodeURIComponent(complaintId)}/history`
    );
  },

  classifyWaste(image: File): Promise<AIClassifyResponse> {
    const formData = new FormData();
    formData.append('image', image);
    return apiRequest<AIClassifyResponse>('/ai/classify', {
      method: 'POST',
      body: formData,
    });
  },

  submitAiFeedback(payload: {
    classification_id: string;
    corrected_category: string;
    feedback_notes?: string;
  }): Promise<AIFeedbackResponse> {
    return apiRequest<AIFeedbackResponse>('/ai/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
