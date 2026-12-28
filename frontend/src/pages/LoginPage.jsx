import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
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

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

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
          : `An OTP has been sent to ${res.maskedEmail || cleanEmail}.`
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
      setError('Please enter the 6-digit OTP sent to your email.');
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
    <main className="minimal-auth-page">
      <div className="minimal-auth-box">
        <h1 className="minimal-auth-title">
          {authView === 'admin' ? 'Admin Login' : 'Login'}
        </h1>
        <div className="minimal-auth-rule" />

        {error && <div className="minimal-auth-alert error">{error}</div>}
        {notice && <div className="minimal-auth-alert success">{notice}</div>}

        {authView === 'otp' ? (
          !verificationId ? (
            <form onSubmit={handleSendOtp} className="minimal-auth-form">
              <div className="minimal-auth-field">
                <label htmlFor="auth-email">
                  EMAIL <span className="minimal-auth-req">*</span>
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="minimal-auth-input"
                  placeholder="Enter your email address"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="minimal-auth-btn"
                disabled={submitting || !isEmailValid}
              >
                {submitting && <Loader2 size={15} className="spin" />}
                {submitting ? 'SENDING OTP...' : 'GET OTP'}
              </button>

              <p className="minimal-auth-hint">
                An OTP will be sent to your email address for verification
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="minimal-auth-form">
              <div className="minimal-auth-field">
                <label htmlFor="auth-otp">
                  OTP CODE <span className="minimal-auth-req">*</span>
                </label>
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  autoFocus
                  className="minimal-auth-input minimal-auth-otp-input"
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>

              {sandboxCode && (
                <div className="minimal-auth-sandbox">
                  Local sandbox code: <strong>{sandboxCode}</strong>
                </div>
              )}

              <button
                type="submit"
                className="minimal-auth-btn"
                disabled={submitting || otpCode.length !== 6}
              >
                {submitting && <Loader2 size={15} className="spin" />}
                {submitting ? 'VERIFYING...' : 'VERIFY & LOGIN'}
              </button>

              <div className="minimal-auth-links">
                <button type="button" className="text-link-btn" onClick={resetOtpFlow}>
                  Change email
                </button>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={handleSendOtp}
                  disabled={submitting || resendCooldown > 0}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>

              <p className="minimal-auth-hint">
                Enter the 6-digit OTP sent to {maskedEmail}
              </p>
            </form>
          )
        ) : (
          <form onSubmit={handleAdminLogin} className="minimal-auth-form">
            <div className="minimal-auth-field">
              <label htmlFor="admin-email">
                EMAIL <span className="minimal-auth-req">*</span>
              </label>
              <input
                id="admin-email"
                type="email"
                className="minimal-auth-input"
                placeholder="admin@example.com"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="minimal-auth-field">
              <label htmlFor="admin-password">
                PASSWORD <span className="minimal-auth-req">*</span>
              </label>
              <div className="minimal-auth-pw-wrap">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="minimal-auth-input"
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
              className="minimal-auth-btn"
              disabled={submitting || !isEmailValid || !adminPassword}
            >
              {submitting && <Loader2 size={15} className="spin" />}
              {submitting ? 'SIGNING IN...' : 'LOGIN'}
            </button>
          </form>
        )}

        <div className="minimal-auth-footer">
          {authView === 'otp' ? (
            <button type="button" className="text-link-btn" onClick={() => switchView('admin')}>
              Admin Login
            </button>
          ) : (
            <button type="button" className="text-link-btn" onClick={() => switchView('otp')}>
              Back to Email OTP Login
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
