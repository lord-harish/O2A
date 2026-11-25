import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { loginSchema } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ChevronDownIcon, EyeIcon, EyeOffIcon } from '@/components/ui/Icons';

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@o2a.com', password: 'password123' },
  { label: 'Salesman', email: 'sales@o2a.com', password: 'password123' },
  { label: 'Production', email: 'production@o2a.com', password: 'password123' },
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
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => {
            setForgotMode(false);
            setResetSent(false);
            setServerError(null);
          }}
          className="text-xs font-medium text-slate-600 hover:text-brand-600"
        >
          &lt; Back to Sign In
        </button>

        <div>
          <h2 className="text-lg font-bold text-slate-900">Reset Password</h2>
          <p className="text-xs text-slate-500 mt-1">
            Enter your registered work email to receive a password reset link.
          </p>
        </div>

        {serverError && (
          <div className="p-3 rounded bg-red-50 border border-red-300 text-red-800 text-xs font-medium">
            {serverError}
          </div>
        )}

        {resetSent ? (
          <div className="p-4 rounded bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm space-y-1">
            <p className="font-semibold">Reset email sent</p>
            <p className="text-xs text-emerald-800">
              Check the inbox for <span className="font-semibold">{resetEmail}</span> and follow the link to choose a new password.
            </p>
          </div>
        ) : (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <Button type="submit" loading={resetLoading} className="w-full">
              Send Password Reset Link
            </Button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 p-1 rounded bg-slate-100 border border-slate-200">
        <Link
          to="/login"
          className="text-center py-1.5 text-xs font-semibold uppercase tracking-wide rounded bg-white text-brand-700 border border-slate-300"
        >
          Sign In
        </Link>
        <Link
          to="/signup"
          className="text-center py-1.5 text-xs font-medium uppercase tracking-wide rounded text-slate-600 hover:text-slate-900"
        >
          Create Account
        </Link>
      </div>

      <div>
        <h2 className="text-lg font-bold text-slate-900">Sign in to O2A</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Authenticate with your company credentials
        </p>
      </div>

      {serverError && (
        <div role="alert" className="p-3 rounded bg-red-50 border border-red-300 text-red-800 text-xs font-medium">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="admin@o2a.com"
            className={`w-full rounded border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
              errors.email
                ? 'border-red-400 focus:border-red-600 focus:ring-red-100'
                : 'border-slate-300 focus:border-brand-600 focus:ring-brand-100'
            }`}
            {...register('email')}
          />
          {errors.email?.message && (
            <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="password" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Password
            </label>
            <button
              type="button"
              onClick={() => {
                setResetEmail(getValues('email') || '');
                setServerError(null);
                setForgotMode(true);
              }}
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter password"
              className={`w-full rounded border pl-3 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                errors.password
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-100'
                  : 'border-slate-300 focus:border-brand-600 focus:ring-brand-100'
              }`}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
            </button>
          </div>
          {errors.password?.message && (
            <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
          )}
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={googleLoading}
          className="w-full"
        >
          Sign In
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase">
          <span className="bg-white px-2.5 text-slate-400">or</span>
        </div>
      </div>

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
          className="w-full flex items-center justify-between text-xs text-slate-600 hover:text-slate-900 py-1"
        >
          <span>Role Quick-Fill (Demo Environments)</span>
          <ChevronDownIcon className={`w-3.5 h-3.5 ${showDemo ? 'rotate-180' : ''}`} />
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
  );
}
