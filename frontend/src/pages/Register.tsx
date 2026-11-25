import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { registerSchema } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { EyeIcon, EyeOffIcon } from '@/components/ui/Icons';

type RegisterFormValues = z.infer<typeof registerSchema>;

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: '', color: 'bg-slate-200' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-600' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-600' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-brand-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-700' };
}

export default function Register() {
  const { isAuthenticated, registerAccount, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const passwordVal = watch('password') || '';
  const strength = getPasswordStrength(passwordVal);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        phone: values.phone || undefined,
        password: values.password,
      });
      toast.success('Account created');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not create account'));
    }
  };

  const handleGoogleSignUp = async () => {
    setServerError(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle(true);
      toast.success('Signed up with Google');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Google sign-up failed'));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 p-1 rounded bg-slate-100 border border-slate-200">
        <Link
          to="/login"
          className="text-center py-1.5 text-xs font-medium uppercase tracking-wide rounded text-slate-600 hover:text-slate-900"
        >
          Sign In
        </Link>
        <Link
          to="/signup"
          className="text-center py-1.5 text-xs font-semibold uppercase tracking-wide rounded bg-white text-brand-700 border border-slate-300"
        >
          Create Account
        </Link>
      </div>

      <div>
        <h2 className="text-lg font-bold text-slate-900">Create O2A Account</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Register an employee account for system access
        </p>
      </div>

      {serverError && (
        <div role="alert" className="p-3 rounded bg-red-50 border border-red-300 text-red-800 text-xs font-medium">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        <div>
          <label htmlFor="name" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
            Full Name *
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Karthik Subramanian"
            className={`w-full rounded border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
              errors.name
                ? 'border-red-400 focus:border-red-600 focus:ring-red-100'
                : 'border-slate-300 focus:border-brand-600 focus:ring-brand-100'
            }`}
            {...register('name')}
          />
          {errors.name?.message && (
            <p className="mt-1 text-xs text-red-700">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
              Work Email *
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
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
            <label htmlFor="phone" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
              Phone (Optional)
            </label>
            <input
              id="phone"
              type="tel"
              autoComplete="tel"
              placeholder="9876543210"
              className={`w-full rounded border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                errors.phone
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-100'
                  : 'border-slate-300 focus:border-brand-600 focus:ring-brand-100'
              }`}
              {...register('phone')}
            />
            {errors.phone?.message && (
              <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
            Password *
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Minimum 6 characters"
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
          {passwordVal && (
            <div className="mt-2 space-y-1">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1 rounded ${
                      step <= strength.score ? strength.color : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                Password strength: <span className="font-medium text-slate-700">{strength.label}</span>
              </p>
            </div>
          )}
          {errors.password?.message && (
            <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
            Confirm Password *
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter password"
              className={`w-full rounded border pl-3 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                errors.confirmPassword
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-100'
                  : 'border-slate-300 focus:border-brand-600 focus:ring-brand-100'
              }`}
              {...register('confirmPassword')}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
            >
              {showConfirm ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
            </button>
          </div>
          {errors.confirmPassword?.message && (
            <p className="mt-1 text-xs text-red-700">{errors.confirmPassword.message}</p>
          )}
        </div>

        <div className="rounded bg-slate-100 border border-slate-200 p-2.5 text-[11px] text-slate-700">
          New registrations receive standard <strong>SALESMAN</strong> permissions. Role upgrades are assigned in User Management.
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={googleLoading}
          className="w-full"
        >
          Create Account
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
        onClick={() => void handleGoogleSignUp()}
        className="w-full"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
        </svg>
        Sign up with Google
      </Button>
    </div>
  );
}
