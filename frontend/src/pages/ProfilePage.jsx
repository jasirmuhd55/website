import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CheckCircle2, Loader2, MapPin, Package, Save, ShieldCheck, User } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

function buildFormFromUser(user) {
  return {
    name: user?.name || '',
    phone: user?.phone || '',
    address_line1: user?.address_line1 || '',
    address_line2: user?.address_line2 || '',
    city: user?.city || '',
    state: user?.state || '',
    postal_code: user?.postal_code || '',
    country: user?.country || 'India'
  };
}

export default function ProfilePage() {
  const { user, isAdmin, loading: authLoading, updateSession } = useAuth();
  const [form, setForm] = useState(() => buildFormFromUser(user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setForm(buildFormFromUser(user));
    }
  }, [user]);

  if (authLoading) {
    return (
      <main className="section-block">
        <div className="container">
          <div className="panel-card" style={{ textAlign: 'center', padding: 48 }}>
            <Loader2 size={24} className="spin" color="var(--pg-olive-deep)" style={{ margin: '0 auto 10px' }} />
            <div style={{ color: 'var(--pg-muted)' }}>Loading your profile...</div>
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: '/profile' }} />;
  }

  if (isAdmin) {
    return (
      <main className="section-block">
        <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
          <div className="panel-card" style={{ padding: 42 }}>
            <ShieldCheck size={42} color="var(--pg-olive-deep)" style={{ margin: '0 auto 12px' }} />
            <h1 className="font-serif" style={{ fontSize: 34, margin: '0 0 8px' }}>
              Admin Account
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 22px' }}>
              Manage your admin email and password from the Admin Dashboard settings.
            </p>
            <Link to="/admin" className="btn btn-primary">
              Go to Admin Panel
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const res = await api.updateProfile({
        name: form.name,
        phone: form.phone || null,
        address_line1: form.address_line1 || null,
        address_line2: form.address_line2 || null,
        city: form.city || null,
        state: form.state || null,
        postal_code: form.postal_code || null,
        country: form.country || 'India'
      });
      if (res.user) {
        updateSession(res.user);
      }
      setSuccess('Your profile and delivery address have been saved.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="section-block" style={{ paddingTop: 34 }}>
      <div className="container" style={{ maxWidth: 880 }}>
        <div className="profile-header">
          <div>
            <div style={{ fontSize: 13, color: 'var(--pg-sage)', marginBottom: 6 }}>
              <Link to="/">Home</Link> / <span>Edit Profile &amp; Address</span>
            </div>
            <h1 className="font-serif" style={{ fontSize: 38, margin: 0, lineHeight: 1.1 }}>
              My Account
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '6px 0 0', fontSize: 14.5 }}>
              Update your personal details and default delivery address for faster checkout.
            </p>
          </div>

          <Link to="/orders" className="btn btn-outline btn-sm">
            <Package size={15} /> View My Orders
          </Link>
        </div>

        {error && <div className="alert-box alert-error">{error}</div>}
        {success && (
          <div className="alert-box alert-success" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={17} /> {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="profile-form-stack">
          {/* Personal Info Card */}
          <section className="panel-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <User size={20} color="var(--pg-olive-deep)" />
              <h2 className="font-serif" style={{ margin: 0, fontSize: 26 }}>
                Profile Details
              </h2>
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="profile-name">Full Name *</label>
                <input
                  id="profile-name"
                  className="input-control"
                  required
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  placeholder="Your full name"
                />
              </div>

              <div className="field-group">
                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  className="input-control"
                  value={user.email}
                  disabled
                  style={{ opacity: 0.72, cursor: 'not-allowed', background: 'var(--pg-cream)' }}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="profile-phone">Phone Number</label>
                <input
                  id="profile-phone"
                  className="input-control"
                  value={form.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
          </section>

          {/* Saved Delivery Address Card */}
          <section className="panel-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <MapPin size={20} color="var(--pg-olive-deep)" />
              <h2 className="font-serif" style={{ margin: 0, fontSize: 26 }}>
                Saved Delivery Address
              </h2>
            </div>

            <div className="field-group">
              <label htmlFor="profile-address1">Street Address</label>
              <input
                id="profile-address1"
                className="input-control"
                value={form.address_line1}
                onChange={(e) => handleChange('address_line1', e.target.value)}
                placeholder="House / Flat No., Street Name"
              />
            </div>

            <div className="field-group">
              <label htmlFor="profile-address2">Apartment, Suite, Landmark (Optional)</label>
              <input
                id="profile-address2"
                className="input-control"
                value={form.address_line2}
                onChange={(e) => handleChange('address_line2', e.target.value)}
                placeholder="Apt 4B, Near Botanical Park"
              />
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="profile-city">City</label>
                <input
                  id="profile-city"
                  className="input-control"
                  value={form.city}
                  onChange={(e) => handleChange('city', e.target.value)}
                  placeholder="City"
                />
              </div>

              <div className="field-group">
                <label htmlFor="profile-state">State / Province</label>
                <input
                  id="profile-state"
                  className="input-control"
                  value={form.state}
                  onChange={(e) => handleChange('state', e.target.value)}
                  placeholder="State"
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="profile-postal">Postal / ZIP Code</label>
                <input
                  id="profile-postal"
                  className="input-control"
                  value={form.postal_code}
                  onChange={(e) => handleChange('postal_code', e.target.value)}
                  placeholder="676108"
                />
              </div>

              <div className="field-group">
                <label htmlFor="profile-country">Country</label>
                <input
                  id="profile-country"
                  className="input-control"
                  value={form.country}
                  onChange={(e) => handleChange('country', e.target.value)}
                  placeholder="India"
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Profile & Address'}
              </button>
            </div>
          </section>
        </form>
      </div>
    </main>
  );
}
