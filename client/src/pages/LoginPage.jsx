import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import {
  AlertCircleIcon,
  BrandMark,
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
} from '../components/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import './Auth.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const redirectPath = location.state?.from?.pathname || '/dashboard';

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const validate = () => {
    const errors = {};
    if (!formData.email.trim()) {
      errors.email = 'Enter your email address.';
    } else if (!EMAIL_PATTERN.test(formData.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!formData.password) {
      errors.password = 'Enter your password.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setApiError('');

    try {
      await login({
        email: formData.email.trim(),
        password: formData.password,
      });
      toast.success('Welcome back.');
      navigate(redirectPath, { replace: true });
    } catch (error) {
      setApiError(error.message || 'Could not sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-section">
      <div className="container">
        <div className="auth-shell">
          <aside className="auth-aside">
            <div>
              <Link to="/" className="brand brand--inverse">
                <BrandMark />
                <span>FoundIt</span>
              </Link>
              <h2 className="auth-aside__title">Welcome back</h2>
              <p className="auth-aside__body">
                Sign in to manage your lost and found reports, review suggested
                matches, and follow active claims.
              </p>
            </div>

            <ul className="auth-aside__list">
              <li>
                <CheckCircleIcon size={18} />
                Post lost and found reports with photos
              </li>
              <li>
                <CheckCircleIcon size={18} />
                Review suggested matches in one place
              </li>
              <li>
                <CheckCircleIcon size={18} />
                Keep contact details private until verified
              </li>
            </ul>
          </aside>

          <div className="auth-card">
            <div className="auth-card__header">
              <h1 className="auth-card__title">Sign in</h1>
              <p className="auth-card__subtitle">
                Enter your email and password to continue.
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {apiError ? (
                <div className="form-alert" role="alert">
                  <AlertCircleIcon />
                  <span>{apiError}</span>
                </div>
              ) : null}

              <div className="form-field">
                <label htmlFor="login-email" className="form-label">
                  Email address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className={`form-input ${fieldErrors.email ? 'form-input--error' : ''}`}
                  value={formData.email}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.email ? (
                  <span className="form-error">{fieldErrors.email}</span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor="login-password" className="form-label">
                  Password
                </label>
                <div className="form-input-wrap">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className={`form-input form-input--with-toggle ${fieldErrors.password ? 'form-input--error' : ''}`}
                    value={formData.password}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <span className="form-error">{fieldErrors.password}</span>
                ) : null}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="auth-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  'Sign in'
                )}
              </Button>
            </form>

            <p className="auth-switch">
              New to FoundIt?{' '}
              <Link to="/register" className="auth-switch__link">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
