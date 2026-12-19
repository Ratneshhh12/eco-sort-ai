export type UserRole = 'citizen' | 'admin' | 'staff';

export type AccountStatus = 'active' | 'inactive' | 'pending_approval';

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
}

export interface RegisterResponse {
  message: string;
  requires_approval: boolean;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember_me: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface ForgotPasswordResponse {
  email_configured: boolean;
  message: string;
  dev_reset_token: string | null;
  dev_only_notice: string | null;
}

export interface DashboardOverviewResponse {
  role: UserRole;
  phase: string;
  user_name: string;
  summary: Record<string, number>;
  notice: string;
}
