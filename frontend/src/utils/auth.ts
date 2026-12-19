import type { UserRole } from '../types/auth';

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'staff':
      return '/staff/dashboard';
    case 'citizen':
    default:
      return '/citizen/dashboard';
  }
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Municipal Administrator';
    case 'staff':
      return 'Sanitation Staff';
    case 'citizen':
    default:
      return 'Citizen';
  }
}

export interface PasswordStrengthResult {
  score: number; // 0 to 5
  label: 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  colorClass: string;
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;

  if (score <= 1) {
    return { score, label: 'Very Weak', colorClass: 'bg-red-500', checks };
  }
  if (score === 2) {
    return { score, label: 'Weak', colorClass: 'bg-orange-500', checks };
  }
  if (score === 3 || score === 4) {
    return { score, label: 'Fair', colorClass: 'bg-amber-500', checks };
  }
  return { score, label: 'Very Strong', colorClass: 'bg-emerald-600', checks };
}
