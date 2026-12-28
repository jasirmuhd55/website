import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Flower2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, isAdmin, loading: authLoading, login, sendOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from || '/';

  // 'otp' (default customer email OTP login) | 'admin' (admin email + password)
  const [authView, setAuthView] = useState('otp');

  // Email OTP state
  const [email, setEmail] = useState('');
  const [verificationId, setVerificationId] = useState(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sandboxCode, setSandboxCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Admin password state
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((sec) => sec - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  if (!authLoading && user) {
    return <Navigate to={isAdmin ? '/admin' : redirectTarget} replace />;
  }

  const resetOtpFlow = () => {
    setVerificationId(null);
    setMaskedEmail('');
    setOtpCode('');
    setSandboxCode('');
    setResendCooldown(0);
    setNotice('');
    setError('');
  };

  const switchView = (nextView) => {
    setAuthView(nextView);
    setError('');
    setNotice('');
    setAdminPassword('');
    if (nextView === 'admin') {
      setOtpCode('');
    }
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await sendOtp(cleanEmail);
      setVerificationId(res.verificationId);
      setMaskedEmail(res.maskedEmail || cleanEmail);
      setOtpCode('');
      setSandboxCode(res.sandboxCode || '');
      setResendCooldown(30);
      setNotice(
        res.deliveryMode === 'sandbox'
          ? `Sandbox mode: preview code generated for ${res.maskedEmail || cleanEmail}.`
          : `We sent a 6-digit login code to ${res.maskedEmail || cleanEmail}.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');

    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter the 6-digit code sent to your email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyOtp({
        verificationId,
        email: email.trim().toLowerCase(),
        code: cleanCode
      });
      if (res.isNewCustomer) {
        navigate(redirectTarget === '/' ? '/profile' : redirectTarget, { replace: true });
      } else {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email.trim(), adminPassword);
      if (res.accountType === 'admin') {
        navigate('/admin', { replace: true });
      } else {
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
                <Sparkles size={14} /> Passwordless Sign-In
              </div>
              <h1
                className="font-serif"
                style={{ fontSize: 42, lineHeight: 1.08, margin: '14px 0 12px', color: '#fff' }}
              >
                Natural Rituals,
                <br />
                Simple Access.
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: '#dfd7c9', lineHeight: 1.65 }}>
                No password or signup form needed. Enter your email to receive a one-time 6-digit code and sign in securely.
              </p>
            </div>

            <div className="auth-perks">
              <div className="auth-perk-item">
                <span className="auth-perk-dot" />
                <span>Fast one-time email code — no passwords to remember</span>
              </div>
              <div className="auth-perk-item">
                <span className="auth-perk-dot" />
                <span>Saved delivery address &amp; live order tracking</span>
              </div>
              <div className="auth-perk-item">
                <span className="auth-perk-dot" />
                <span>Encrypted sessions &amp; secure Razorpay checkout</span>
              </div>
            </div>
          </div>

          {/* Auth Form Column */}
          <div className="auth-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <span className="brand-mark">
                {authView === 'admin' ? <ShieldCheck size={18} /> : <Flower2 size={18} />}
              </span>
              <div>
                <h2 className="font-serif" style={{ margin: 0, fontSize: 28, lineHeight: 1.1 }}>
                  {authView === 'admin'
                    ? 'Admin Sign In'
                    : verificationId
                    ? 'Enter Login Code'
                    : 'Sign In with Email'}
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--pg-muted)' }}>
                  {authView === 'admin'
                    ? 'Sign in with your admin email and password.'
                    : verificationId
                    ? `Check your inbox (${maskedEmail}) for the 6-digit code.`
                    : 'We will email you a one-time 6-digit verification code.'}
                </p>
              </div>
            </div>

            {error && <div className="alert-box alert-error">{error}</div>}
            {notice && <div className="alert-box alert-success">{notice}</div>}

            {authView === 'otp' ? (
              !verificationId ? (
                <form onSubmit={handleSendOtp}>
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
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: 6 }}
                    disabled={submitting}
                  >
                    {submitting ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
                    {submitting ? 'Sending Code...' : 'Send Login Code'}
                    {!submitting && <ArrowRight size={16} />}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp}>
                  <div className="field-group">
                    <label htmlFor="auth-otp">6-Digit Verification Code *</label>
                    <input
                      id="auth-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      autoFocus
                      className="input-control"
                      placeholder="••••••"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      style={{
                        textAlign: 'center',
                        letterSpacing: '0.35em',
                        fontSize: 22,
                        fontWeight: 700,
                        padding: '12px 14px'
                      }}
                    />
                  </div>

                  {sandboxCode && (
                    <div
                      style={{
                        background: 'var(--pg-cream)',
                        border: '1px solid var(--pg-border)',
                        borderRadius: 10,
                        padding: '10px 12px',
                        fontSize: 12.5,
                        color: 'var(--pg-olive-deep)',
                        marginBottom: 14,
                        textAlign: 'center'
                      }}
                    >
                      Local sandbox code (add <code>RESEND_API_KEY</code> to send real emails):{' '}
                      <strong style={{ letterSpacing: '0.12em' }}>{sandboxCode}</strong>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: 4 }}
                    disabled={submitting || otpCode.length !== 6}
                  >
                    {submitting && <Loader2 size={16} className="spin" />}
                    {submitting ? 'Verifying...' : 'Verify & Sign In'}
                    {!submitting && <ArrowRight size={16} />}
                  </button>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginTop: 14,
                      fontSize: 13
                    }}
                  >
                    <button type="button" className="text-link-btn" onClick={resetOtpFlow}>
                      <ArrowLeft size={13} style={{ display: 'inline', verticalAlign: 'middle' }} /> Change email
                    </button>
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={handleSendOtp}
                      disabled={submitting || resendCooldown > 0}
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                    </button>
                  </div>
                </form>
              )
            ) : (
              <form onSubmit={handleAdminLogin}>
                <div className="field-group">
                  <label htmlFor="admin-email">Admin Email *</label>
                  <div className="input-icon-wrap">
                    <Mail size={16} className="input-icon" />
                    <input
                      id="admin-email"
                      type="email"
                      className="input-control input-with-icon"
                      placeholder="admin@pureglow.com"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="admin-password">Password *</label>
                  <div className="input-icon-wrap">
                    <Lock size={16} className="input-icon" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      className="input-control input-with-icon input-with-right-btn"
                      placeholder="Enter password"
                      autoComplete="current-password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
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

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 6 }}
                  disabled={submitting}
                >
                  {submitting && <Loader2 size={16} className="spin" />}
                  {submitting ? 'Signing In...' : 'Sign In as Admin'}
                  {!submitting && <ArrowRight size={16} />}
                </button>
              </form>
            )}

            <div className="auth-footer-switch">
              {authView === 'otp' ? (
                <button type="button" className="text-link-btn" onClick={() => switchView('admin')}>
                  Admin Sign In
                </button>
              ) : (
                <button type="button" className="text-link-btn" onClick={() => switchView('otp')}>
                  ← Back to Customer Email OTP Login
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
