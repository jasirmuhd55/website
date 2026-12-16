import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Flower2, Lock, Mail, Phone, Sparkles, User, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export default function LoginPage() {
  const { user, isAdmin, loading: authLoading, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from || '/';

  const [mode, setMode] = useState(location.state?.mode === 'register' ? 'register' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [emailNotice, setEmailNotice] = useState('');

  if (!authLoading && user) {
    return <Navigate to={isAdmin ? '/admin' : redirectTarget} replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setEmailNotice('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleEmailBlur = async () => {
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailNotice('');
      return;
    }

    if (mode === 'register') {
      try {
        const res = await api.checkEmail(trimmed);
        if (res.exists) {
          setEmailNotice('An account with this email already exists. You can sign in instead.');
        } else {
          setEmailNotice('');
        }
      } catch {
        setEmailNotice('');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const res = await login(email.trim(), password);
        if (res.accountType === 'admin') {
          navigate('/admin', { replace: true });
        } else {
          navigate(redirectTarget, { replace: true });
        }
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password
        });
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="section-block">
      <div className="container" style={{ maxWidth: 960 }}>
        <div className="auth-shell">
          {/* Brand Editorial Column */}
          <div className="auth-aside">
            <div>
              <div className="auth-badge">
                <Sparkles size={14} /> PureGlow Member Portal
              </div>
              <h1 className="font-serif" style={{ fontSize: 42, lineHeight: 1.08, margin: '14px 0 12px', color: '#fff' }}>
                Natural Rituals,
                <br />
                Personal Care.
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: '#dfd7c9', lineHeight: 1.65 }}>
                Sign in to enjoy faster checkout, track your botanical skincare deliveries, and manage your PureGlow orders in one place.
              </p>
            </div>

            <div className="auth-perks">
              <div className="auth-perk-item">
                <span className="auth-perk-dot" />
                <span>Express shipping address pre-fill at checkout</span>
              </div>
              <div className="auth-perk-item">
                <span className="auth-perk-dot" />
                <span>Live order history &amp; delivery tracking</span>
              </div>
              <div className="auth-perk-item">
                <span className="auth-perk-dot" />
                <span>Encrypted authentication &amp; secure online payments</span>
              </div>
            </div>
          </div>

          {/* Auth Form Column */}
          <div className="auth-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <span className="brand-mark">
                <Flower2 size={18} />
              </span>
              <div>
                <h2 className="font-serif" style={{ margin: 0, fontSize: 28, lineHeight: 1.1 }}>
                  {mode === 'signin' ? 'Welcome Back' : 'Create Your Account'}
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--pg-muted)' }}>
                  {mode === 'signin'
                    ? 'Sign in with your email and password.'
                    : 'Join PureGlow in seconds for seamless shopping.'}
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="auth-tabs" role="tablist" aria-label="Account mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
                onClick={() => switchMode('signin')}
              >
                <Lock size={14} />
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
                onClick={() => switchMode('register')}
              >
                <UserPlus size={14} />
                Create Account
              </button>
            </div>

            {error && <div className="alert-box alert-error">{error}</div>}
            {emailNotice && !error && (
              <div
                className="alert-box"
                style={{
                  background: '#fdf7e7',
                  color: '#7c5815',
                  border: '1px solid #eed9a8',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <span>{emailNotice}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  style={{ padding: '4px 12px', fontSize: 12, flexShrink: 0 }}
                  onClick={() => switchMode('signin')}
                >
                  Sign In
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {mode === 'register' && (
                <div className="field-group">
                  <label htmlFor="auth-name">Full Name *</label>
                  <div className="input-icon-wrap">
                    <User size={16} className="input-icon" />
                    <input
                      id="auth-name"
                      type="text"
                      className="input-control input-with-icon"
                      placeholder="Sophia Bennett"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="field-group">
                <label htmlFor="auth-email">Email Address *</label>
                <div className="input-icon-wrap">
                  <Mail size={16} className="input-icon" />
                  <input
                    id="auth-email"
                    type="email"
                    className="input-control input-with-icon"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailNotice('');
                    }}
                    onBlur={handleEmailBlur}
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div className="field-group">
                  <label htmlFor="auth-phone">Phone Number (Optional)</label>
                  <div className="input-icon-wrap">
                    <Phone size={16} className="input-icon" />
                    <input
                      id="auth-phone"
                      type="tel"
                      className="input-control input-with-icon"
                      placeholder="+1 (555) 234-5678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="field-group">
                <label htmlFor="auth-password">Password *</label>
                <div className="input-icon-wrap">
                  <Lock size={16} className="input-icon" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    className="input-control input-with-icon input-with-right-btn"
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="input-right-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="field-group">
                  <label htmlFor="auth-confirm-password">Confirm Password *</label>
                  <div className="input-icon-wrap">
                    <Lock size={16} className="input-icon" />
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      className="input-control input-with-icon"
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 6 }}
                disabled={submitting}
              >
                {submitting
                  ? mode === 'signin'
                    ? 'Signing In...'
                    : 'Creating Account...'
                  : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
                {!submitting && <ArrowRight size={16} />}
              </button>
            </form>

            <div className="auth-footer-switch">
              {mode === 'signin' ? (
                <>
                  New to PureGlow?{' '}
                  <button type="button" className="text-link-btn" onClick={() => switchMode('register')}>
                    Create a customer account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" className="text-link-btn" onClick={() => switchMode('signin')}>
                    Sign in here
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
