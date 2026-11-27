/*
 * From Uiverse.io by yashasvi9199 - https://uiverse.io/yashasvi9199/silent-liger-75
 * MIT License, Copyright (c) Praashoo7 (Prashant), yashasvi9199 (Yash Haldiya)
 */

import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { loginSchema } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ChevronDownIcon, EyeIcon, EyeOffIcon } from '@/components/ui/Icons';
import './Login.css';
import './LoginPremium.css';

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@o2a.com', password: 'password123' },
  { label: 'Salesman', email: 'sales@o2a.com', password: 'password123' },
  { label: 'Production', email: 'production@o2a.com', password: 'password123' },
  { label: 'Accountant', email: 'accountant@o2a.com', password: 'password123' },
  { label: 'Owner', email: 'owner@o2a.com', password: 'password123' },
  { label: 'Auditor', email: 'auditor@o2a.com', password: 'password123' },
];

export default function Login() {
  const { isAuthenticated, login, loginWithGoogle, sendPasswordReset } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      toast.success('Signed in to O2A');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Invalid email or password'));
    }
  };

  const handleGoogleSignIn = async () => {
    setServerError(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle(false);
      toast.success('Signed in with Google');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Google sign-in failed'));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = resetEmail.trim();
    if (!targetEmail) {
      setServerError('Please enter your email address');
      return;
    }
    setServerError(null);
    setResetLoading(true);
    try {
      await sendPasswordReset(targetEmail);
      setResetSent(true);
      toast.success(`Reset link sent to ${targetEmail}`);
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Failed to send password reset email'));
    } finally {
      setResetLoading(false);
    }
  };

  const fillDemo = (email: string, password: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
    setServerError(null);
  };

  if (forgotMode) {
    return (
      <div className="space-y-4">
        <div className="o2a-login-card">
          <div className="o2a-login-card2">
            <form onSubmit={handlePasswordReset} className="o2a-login-form">
              <div className="o2a-login-intro">
                <p className="o2a-login-kicker">Account recovery</p>
                <h1 className="o2a-login-heading">Reset your password</h1>
                <p className="o2a-login-subtitle">We’ll send a secure reset link to your work email.</p>
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs font-medium"
                >
                  {serverError}
                </div>
              )}

              {resetSent ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs space-y-1">
                  <p className="font-semibold">Reset email sent</p>
                  <p className="text-emerald-800">
                    Check <span className="font-semibold">{resetEmail}</span> for a password reset link.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="o2a-login-label" htmlFor="reset-email">Work email</label>
                  <div className="o2a-login-field">
                    <svg
                      viewBox="0 0 16 16"
                      fill="currentColor"
                      height="16"
                      width="16"
                      xmlns="http://www.w3.org/2000/svg"
                      className="o2a-login-input-icon"
                      aria-hidden="true"
                    >
                      <path d="M13.106 7.222c0-2.967-2.249-5.032-5.482-5.032-3.35 0-5.646 2.318-5.646 5.702 0 3.493 2.235 5.708 5.762 5.708.862 0 1.689-.123 2.304-.335v-.862c-.43.199-1.354.328-2.29.328-2.926 0-4.813-1.88-4.813-4.798 0-2.844 1.921-4.881 4.594-4.881 2.735 0 4.608 1.688 4.608 4.156 0 1.682-.554 2.769-1.416 2.769-.492 0-.772-.28-.772-.76V5.206H8.923v.834h-.11c-.266-.595-.881-.964-1.6-.964-1.4 0-2.378 1.162-2.378 2.823 0 1.737.957 2.906 2.379 2.906.8 0 1.415-.39 1.709-1.087h.11c.081.67.703 1.148 1.503 1.148 1.572 0 2.57-1.415 2.57-3.643zm-7.177.704c0-1.197.54-1.907 1.456-1.907.93 0 1.524.738 1.524 1.907S8.308 9.84 7.371 9.84c-.895 0-1.442-.725-1.442-1.914z" />
                    </svg>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@company.com"
                      autoComplete="email"
                      className="o2a-login-input-field"
                    />
                  </div>
                </div>
              )}

              <div className="o2a-login-btn-row">
                {!resetSent && (
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="o2a-login-button1"
                  >
                    {resetLoading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setResetSent(false);
                    setServerError(null);
                  }}
                  className="o2a-login-button2"
                >
                  Back to Login
                </button>
              </div>
              <div className="mb-8" />
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="o2a-login-card">
        <div className="o2a-login-card2">
          <form onSubmit={handleSubmit(onSubmit)} className="o2a-login-form" noValidate>
            <div className="o2a-login-intro">
              <p className="o2a-login-kicker">Secure workspace</p>
              <h1 className="o2a-login-heading">Welcome back</h1>
              <p className="o2a-login-subtitle">Sign in to manage your operations with confidence.</p>
            </div>

            {serverError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs font-medium"
              >
                {serverError}
              </div>
            )}

            <div>
              <label className="o2a-login-label" htmlFor="email">Work email</label>
              <div className={`o2a-login-field ${errors.email ? 'o2a-login-field--error' : ''}`}>
                <svg
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  height="16"
                  width="16"
                  xmlns="http://www.w3.org/2000/svg"
                  className="o2a-login-input-icon"
                  aria-hidden="true"
                >
                  <path d="M13.106 7.222c0-2.967-2.249-5.032-5.482-5.032-3.35 0-5.646 2.318-5.646 5.702 0 3.493 2.235 5.708 5.762 5.708.862 0 1.689-.123 2.304-.335v-.862c-.43.199-1.354.328-2.29.328-2.926 0-4.813-1.88-4.813-4.798 0-2.844 1.921-4.881 4.594-4.881 2.735 0 4.608 1.688 4.608 4.156 0 1.682-.554 2.769-1.416 2.769-.492 0-.772-.28-.772-.76V5.206H8.923v.834h-.11c-.266-.595-.881-.964-1.6-.964-1.4 0-2.378 1.162-2.378 2.823 0 1.737.957 2.906 2.379 2.906.8 0 1.415-.39 1.709-1.087h.11c.081.67.703 1.148 1.503 1.148 1.572 0 2.57-1.415 2.57-3.643zm-7.177.704c0-1.197.54-1.907 1.456-1.907.93 0 1.524.738 1.524 1.907S8.308 9.84 7.371 9.84c-.895 0-1.442-.725-1.442-1.914z" />
                </svg>
                <input
                  id="email"
                  type="email"
                  placeholder="you@company.com"
                  autoComplete="email"
                  className="o2a-login-input-field"
                  {...register('email')}
                />
              </div>
              {errors.email?.message && (
                <p className="mt-1 px-3 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="o2a-login-label" htmlFor="password">Password</label>
              <div className={`o2a-login-field ${errors.password ? 'o2a-login-field--error' : ''}`}>
                <svg
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  height="16"
                  width="16"
                  xmlns="http://www.w3.org/2000/svg"
                  className="o2a-login-input-icon"
                  aria-hidden="true"
                >
                  <path d="M8 1a2 2 0 0 1 2 2v4H6V3a2 2 0 0 1 2-2zm3 6V3a3 3 0 0 0-6 0v4a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
                </svg>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="o2a-login-input-field"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="o2a-login-eye-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
              {errors.password?.message && (
                <p className="mt-1 px-3 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div className="o2a-login-btn-row">
              <button
                type="submit"
                disabled={isSubmitting || googleLoading}
                className="o2a-login-button1"
              >
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </button>
              <button
                type="button"
                disabled={isSubmitting || googleLoading}
                onClick={() => navigate('/signup')}
                className="o2a-login-button2"
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setResetEmail(getValues('email') || '');
                setServerError(null);
                setForgotMode(true);
              }}
              className="o2a-login-button3"
            >
              Forgot password?
            </button>
          </form>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-3.5 space-y-2.5">
        <Button
          type="button"
          variant="secondary"
          loading={googleLoading}
          disabled={isSubmitting}
          onClick={() => void handleGoogleSignIn()}
          className="w-full"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
          </svg>
          Continue with Google
        </Button>

        <div className="pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setShowDemo((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs text-slate-600 hover:text-slate-900 py-0.5"
          >
            <span>Role Quick-Fill (Demo Environments)</span>
            <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${showDemo ? 'rotate-180' : ''}`} />
          </button>
          {showDemo && (
            <div className="mt-2 grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.label}
                  type="button"
                  onClick={() => fillDemo(acc.email, acc.password)}
                  className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-brand-50 hover:border-brand-200 hover:text-brand-700 text-xs font-medium text-slate-700"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
