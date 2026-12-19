import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { ApiError } from '../services/api';
import { authService } from '../services/authService';
import type { ForgotPasswordResponse } from '../types/auth';

const requestSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
});

const resetSchema = z.object({
  token: z.string().trim().min(10, 'Enter the reset token.'),
  new_password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/\d/, 'Include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
});

type RequestValues = z.infer<typeof requestSchema>;
type ResetValues = z.infer<typeof resetSchema>;

export function ForgotPasswordPage() {
  const [requestResult, setRequestResult] = useState<ForgotPasswordResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  const requestForm = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: '' },
  });

  const resetForm = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: '', new_password: '' },
  });

  const handleRequest = async (values: RequestValues) => {
    setRequestError(null);
    setRequestResult(null);
    try {
      const res = await authService.forgotPassword(values.email);
      setRequestResult(res);
      if (res.dev_reset_token) {
        resetForm.setValue('token', res.dev_reset_token);
      }
    } catch (err) {
      setRequestError(
        err instanceof ApiError ? err.message : 'Unable to process reset request.'
      );
    }
  };

  const handleReset = async (values: ResetValues) => {
    setResetError(null);
    setResetSuccess(null);
    try {
      const res = await authService.resetPassword(values.token, values.new_password);
      setResetSuccess(res.message);
    } catch (err) {
      setResetError(
        err instanceof ApiError ? err.message : 'Unable to reset password.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Reset your password</h1>
        <p className="text-sm text-slate-600">
          Enter your registered email address to begin password recovery
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md space-y-5">
        <Card className="p-6 sm:p-8 space-y-5">
          {requestError && <Alert variant="error">{requestError}</Alert>}

          <form
            onSubmit={requestForm.handleSubmit(handleRequest)}
            noValidate
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="reset-email"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reset-email"
                  type="email"
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:border-emerald-500 focus:ring-emerald-500/20"
                  {...requestForm.register('email')}
                />
              </div>
              {requestForm.formState.errors.email && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  {requestForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              isLoading={requestForm.formState.isSubmitting}
            >
              Request Password Reset
            </Button>
          </form>

          {requestResult && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <Alert
                variant={requestResult.email_configured ? 'success' : 'warning'}
                title={
                  requestResult.email_configured
                    ? 'Reset Instructions Sent'
                    : 'Email Service Not Configured'
                }
              >
                {requestResult.message}
              </Alert>

              {requestResult.dev_only_notice && (
                <Alert variant="info" title="Development-Only Reset Workflow">
                  <p>{requestResult.dev_only_notice}</p>
                  {requestResult.dev_reset_token ? (
                    <p className="mt-2 font-mono text-xs break-all bg-white/80 p-2 rounded-lg border border-sky-200">
                      Token: {requestResult.dev_reset_token}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs">
                      No matching user account was found for that email.
                    </p>
                  )}
                </Alert>
              )}

              {requestResult.dev_reset_token && !resetSuccess && (
                <form
                  onSubmit={resetForm.handleSubmit(handleReset)}
                  noValidate
                  className="space-y-3.5 pt-2"
                >
                  {resetError && <Alert variant="error">{resetError}</Alert>}

                  <div>
                    <label
                      htmlFor="reset-token"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Development Reset Token
                    </label>
                    <div className="relative">
                      <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-token"
                        type="text"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs font-mono text-slate-900"
                        {...resetForm.register('token')}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="new-password"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      New Strong Password
                    </label>
                    <div className="relative">
                      <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="new-password"
                        type="password"
                        placeholder="Min 8 chars, upper, lower, digit, special"
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900"
                        {...resetForm.register('new_password')}
                      />
                    </div>
                    {resetForm.formState.errors.new_password && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {resetForm.formState.errors.new_password.message}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full"
                    isLoading={resetForm.formState.isSubmitting}
                  >
                    Complete Password Reset
                  </Button>
                </form>
              )}

              {resetSuccess && <Alert variant="success">{resetSuccess}</Alert>}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Login
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
