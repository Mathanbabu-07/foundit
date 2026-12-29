import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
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

export default function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const validate = () => {
    const errors = {};
    if (!formData.name.trim()) {
      errors.name = 'Enter your name.';
    }
    if (!formData.email.trim()) {
      errors.email = 'Enter your email address.';
    } else if (!EMAIL_PATTERN.test(formData.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!formData.password) {
      errors.password = 'Create a password.';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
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
      await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });
      toast.success('Account created.');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      if (Array.isArray(error.details) && error.details.length > 0) {
        const nextFieldErrors = {};
        error.details.forEach((detail) => {
          if (detail.field) {
            nextFieldErrors[detail.field] = detail.message;
          }
        });
        setFieldErrors(nextFieldErrors);
      }
      setApiError(
        error.message || 'Could not create your account. Please try again.',
      );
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
              <h2 className="auth-aside__title">Create your account</h2>
              <p className="auth-aside__body">
                Start reporting lost or found items, get automatic match
                suggestions, and verify ownership safely.
              </p>
            </div>

            <ul className="auth-aside__list">
              <li>
                <CheckCircleIcon size={18} />
                Report items in under a minute
              </li>
              <li>
                <CheckCircleIcon size={18} />
                Automatic photo descriptions
              </li>
              <li>
                <CheckCircleIcon size={18} />
                Private details stay hidden until verified
              </li>
            </ul>
          </aside>

          <div className="auth-card">
            <div className="auth-card__header">
              <h1 className="auth-card__title">Create account</h1>
              <p className="auth-card__subtitle">
                Enter your name, email, and a password to get started.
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
                <label htmlFor="register-name" className="form-label">
                  Full name
                </label>
                <input
                  id="register-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  className={`form-input ${fieldErrors.name ? 'form-input--error' : ''}`}
                  value={formData.name}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.name ? (
                  <span className="form-error">{fieldErrors.name}</span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor="register-email" className="form-label">
                  Email address
                </label>
                <input
                  id="register-email"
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
                <label htmlFor="register-password" className="form-label">
                  Password
                </label>
                <div className="form-input-wrap">
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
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
                ) : (
                  <span className="form-hint">Use at least 8 characters.</span>
                )}
              </div>

              <Button
                type="submit"
                variant="secondary"
                size="lg"
                className="auth-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Creating account...
                  </>
                ) : (
                  'Create account'
                )}
              </Button>
            </form>

            <p className="auth-switch">
              Already have an account?{' '}
              <Link to="/login" className="auth-switch__link">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
