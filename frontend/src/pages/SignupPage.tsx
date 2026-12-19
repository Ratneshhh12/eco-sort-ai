import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  User as UserIcon,
} from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import { authService } from '../services/authService';
import {
  evaluatePasswordStrength,
  getDashboardPathForRole,
} from '../utils/auth';
import type { UserRole } from '../types/auth';

const signupSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name is too long.'),
    email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(7, 'Enter a valid phone number.')
      .max(30, 'Phone number is too long.'),
    role: z.enum(['citizen', 'staff', 'admin']),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/\d/, 'Include at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
    confirm_password: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type SignupFormValues = z.infer<typeof signupSchema>;

const roleOptions: { value: UserRole; label: string; hint: string }[] = [
  {
    value: 'citizen',
    label: 'Citizen',
    hint: 'Report waste issues & track resolution progress',
  },
  {
    value: 'staff',
    label: 'Sanitation Staff',
    hint: 'Requires administrator approval before sign-in',
  },
  {
    value: 'admin',
    label: 'Municipal Administrator',
    hint: 'Restricted — cannot be created via public signup',
  },
];

export function SignupPage() {
  const { isAuthenticated, user } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    requiresApproval: boolean;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      role: 'citizen',
      password: '',
      confirm_password: '',
    },
  });

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
  }

  const selectedRole = watch('role');
  const passwordValue = watch('password') || '';
  const strength = evaluatePasswordStrength(passwordValue);

  const onSubmit = async (values: SignupFormValues) => {
    setServerError(null);
    setSuccessInfo(null);

    if (values.role === 'admin') {
      setServerError(
        'Administrator accounts cannot be created through public signup. Please contact your municipal system administrator.'
      );
      return;
    }

    try {
      const res = await authService.register({
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        role: values.role,
      });
      setSuccessInfo({
        message: res.message,
        requiresApproval: res.requires_approval,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('An unexpected error occurred during registration.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center space-y-3">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Create your EcoSort AI account</h1>
        <p className="text-sm text-slate-600">
          Join your community in building cleaner, smarter wards
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <Card className="p-6 sm:p-8">
          {successInfo ? (
            <div className="space-y-5">
              <Alert
                variant={successInfo.requiresApproval ? 'warning' : 'success'}
                title={
                  successInfo.requiresApproval
                    ? 'Account Created — Pending Approval'
                    : 'Registration Successful'
                }
              >
                {successInfo.message}
              </Alert>
              <Link to="/login" className="block">
                <Button className="w-full" size="lg">
                  Proceed to Login
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              {serverError && <Alert variant="error">{serverError}</Alert>}

              {/* Full Name */}
              <div>
                <label
                  htmlFor="full_name"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Full name
                </label>
                <div className="relative">
                  <UserIcon className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="full_name"
                    type="text"
                    placeholder="Aarav Sharma"
                    className={`w-full rounded-xl border bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      errors.full_name
                        ? 'border-red-400 focus:ring-red-200'
                        : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                    }`}
                    {...register('full_name')}
                  />
                </div>
                {errors.full_name && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.full_name.message}
                  </p>
                )}
              </div>

              {/* Email & Phone */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      className={`w-full rounded-xl border bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        errors.email
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                      }`}
                      {...register('email')}
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Phone number
                  </label>
                  <div className="relative">
                    <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="phone"
                      type="tel"
                      placeholder="+1 555 019 2834"
                      className={`w-full rounded-xl border bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        errors.phone
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                      }`}
                      {...register('phone')}
                    />
                  </div>
                  {errors.phone && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Role Selector */}
              <div>
                <label
                  htmlFor="role"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Account role
                </label>
                <select
                  id="role"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:border-emerald-500 focus:ring-emerald-500/20"
                  {...register('role')}
                >
                  {roleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.hint}
                    </option>
                  ))}
                </select>

                {selectedRole === 'admin' && (
                  <Alert variant="warning" className="mt-3" title="Administrator Access Restricted">
                    Public signup cannot grant Municipal Administrator privileges. Admin
                    accounts are provisioned securely via initial system configuration or
                    an authorized administrator.
                  </Alert>
                )}

                {selectedRole === 'staff' && (
                  <Alert variant="info" className="mt-3">
                    Sanitation Staff accounts are created with{' '}
                    <strong>Pending Approval</strong> status and must be authorized by a
                    Municipal Administrator before signing in.
                  </Alert>
                )}
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a strong password"
                    className={`w-full rounded-xl border bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      errors.password
                        ? 'border-red-400 focus:ring-red-200'
                        : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                    }`}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Password Strength Meter */}
                {passwordValue.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Password strength</span>
                      <span className="font-semibold text-slate-800">{strength.label}</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full transition-colors ${
                            idx <= strength.score ? strength.colorClass : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Check
                          className={`h-3 w-3 ${
                            strength.checks.length ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        8+ characters
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check
                          className={`h-3 w-3 ${
                            strength.checks.upper ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        Uppercase letter
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check
                          className={`h-3 w-3 ${
                            strength.checks.lower ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        Lowercase letter
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check
                          className={`h-3 w-3 ${
                            strength.checks.number ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        Number
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check
                          className={`h-3 w-3 ${
                            strength.checks.special ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        Special character
                      </span>
                    </div>
                  </div>
                )}

                {errors.password && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirm_password"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="confirm_password"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="Re-enter your password"
                    className={`w-full rounded-xl border bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      errors.confirm_password
                        ? 'border-red-400 focus:ring-red-200'
                        : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                    }`}
                    {...register('confirm_password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.confirm_password && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.confirm_password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isSubmitting}
                disabled={selectedRole === 'admin'}
              >
                {selectedRole === 'admin' ? (
                  <>
                    <ShieldAlert className="h-4 w-4" />
                    Admin Signup Disabled
                  </>
                ) : (
                  'Create Account'
                )}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
