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
import './Login.css';
import './LoginPremium.css';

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
    <div className="o2a-login-card o2a-register-card">
      <div className="o2a-login-card2">
        <div className="o2a-register-surface">
          <nav className="o2a-auth-tabs" aria-label="Authentication">
            <Link to="/login" className="o2a-auth-tab">
              Sign in
            </Link>
            <Link to="/signup" className="o2a-auth-tab o2a-auth-tab--active" aria-current="page">
              Create account
            </Link>
          </nav>

          <div className="o2a-login-intro o2a-register-intro">
            <p className="o2a-login-kicker">Secure workspace</p>
            <h1 className="o2a-login-heading">Create your account</h1>
            <p className="o2a-login-subtitle">Set up your O2A workspace access in a few details.</p>
          </div>

          {serverError && (
            <div role="alert" className="o2a-auth-alert">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="o2a-register-form" noValidate>
            <div>
              <label htmlFor="name" className="o2a-login-label">Full name</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Karthik Subramanian"
                className={`o2a-auth-input ${errors.name ? 'o2a-auth-input--error' : ''}`}
                {...register('name')}
              />
              {errors.name?.message && <p className="o2a-auth-error">{errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="o2a-login-label">Work email</label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  className={`o2a-auth-input ${errors.email ? 'o2a-auth-input--error' : ''}`}
                  {...register('email')}
                />
                {errors.email?.message && <p className="o2a-auth-error">{errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="phone" className="o2a-login-label">Phone <span>(optional)</span></label>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="9876543210"
                  className={`o2a-auth-input ${errors.phone ? 'o2a-auth-input--error' : ''}`}
                  {...register('phone')}
                />
                {errors.phone?.message && <p className="o2a-auth-error">{errors.phone.message}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="o2a-login-label">Password</label>
              <div className="o2a-auth-password-field">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 6 characters"
                  className={`o2a-auth-input o2a-auth-input--password ${errors.password ? 'o2a-auth-input--error' : ''}`}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="o2a-auth-eye-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordVal && (
                <div className="o2a-password-strength">
                  <div className="grid grid-cols-4 gap-1.5" aria-label={`Password strength: ${strength.label}`}>
                    {[1, 2, 3, 4].map((step) => (
                      <div key={step} className={`h-1 rounded ${step <= strength.score ? strength.color : 'bg-slate-200'}`} />
                    ))}
                  </div>
                  <p>Password strength: <span>{strength.label}</span></p>
                </div>
              )}
              {errors.password?.message && <p className="o2a-auth-error">{errors.password.message}</p>}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="o2a-login-label">Confirm password</label>
              <div className="o2a-auth-password-field">
                <input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  className={`o2a-auth-input o2a-auth-input--password ${errors.confirmPassword ? 'o2a-auth-input--error' : ''}`}
                  {...register('confirmPassword')}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="o2a-auth-eye-btn"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {errors.confirmPassword?.message && <p className="o2a-auth-error">{errors.confirmPassword.message}</p>}
            </div>

            <div className="o2a-register-notice">
              New registrations receive standard <strong>SALESMAN</strong> permissions. Role upgrades are assigned in User Management.
            </div>

            <Button type="submit" size="lg" loading={isSubmitting} disabled={googleLoading} className="o2a-auth-action w-full">
              Create account
            </Button>
          </form>

          <div className="o2a-auth-divider"><span>or continue with</span></div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={googleLoading}
            disabled={isSubmitting}
            onClick={() => void handleGoogleSignUp()}
            className="o2a-auth-google-button w-full"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            Sign up with Google
          </Button>
        </div>
      </div>
    </div>
  );
}
