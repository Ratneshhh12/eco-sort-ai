import { apiRequest } from './api';
import type {
  AccountStatus,
  DashboardOverviewResponse,
  ForgotPasswordResponse,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  TokenResponse,
  User,
} from '../types/auth';

export const authService = {
  register(payload: RegisterPayload): Promise<RegisterResponse> {
    return apiRequest<RegisterResponse>('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    });
  },

  login(payload: LoginPayload): Promise<TokenResponse> {
    return apiRequest<TokenResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },

  getCurrentUser(): Promise<User> {
    return apiRequest<User>('/auth/me');
  },

  forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    return apiRequest<ForgotPasswordResponse>('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ token, new_password: newPassword }),
    });
  },

  getCitizenOverview(): Promise<DashboardOverviewResponse> {
    return apiRequest<DashboardOverviewResponse>('/citizen/overview');
  },

  getAdminOverview(): Promise<DashboardOverviewResponse> {
    return apiRequest<DashboardOverviewResponse>('/admin/overview');
  },

  getStaffOverview(): Promise<DashboardOverviewResponse> {
    return apiRequest<DashboardOverviewResponse>('/staff/overview');
  },

  listAdminUsers(): Promise<User[]> {
    return apiRequest<User[]>('/admin/users');
  },

  updateUserStatus(userId: string, account_status: AccountStatus): Promise<User> {
    return apiRequest<User>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ account_status }),
    });
  },
};
