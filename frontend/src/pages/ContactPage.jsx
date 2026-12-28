import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { api } from '../api/client';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: ''
};

export default function ContactPage() {
  const [customerCare, setCustomerCare] = useState({ email: '', phone: '' });
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    api
      .getCustomerCare()
      .then((res) => {
        if (active && res?.customerCare) {
          setCustomerCare({
            email: res.customerCare.email || '',
            phone: res.customerCare.phone || ''
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    const cleanEmail = form.email.trim();
    const cleanMessage = form.message.trim();

    if (cleanName.length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanMessage.length < 10) {
      setError('Please enter a message (at least 10 characters).');
      return;
    }

    setError('');
    setSubmitted(true);
    setForm(EMPTY_FORM);
  };

  return (
    <main className="section-block" style={{ paddingTop: 34 }}>
      <div className="container">
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 13, color: 'var(--pg-sage)', marginBottom: 6 }}>
            <Link to="/">Home</Link> / <span>Contact</span>
          </div>
          <h1 className="font-serif" style={{ fontSize: 42, margin: '0 0 6px', lineHeight: 1.1 }}>
            Get in Touch
          </h1>
          <p style={{ color: 'var(--pg-muted)', margin: 0, maxWidth: 560, fontSize: 15 }}>
            Have a question about your order, skincare routine, or botanical ingredients? Our team is happy to help.
          </p>
        </div>

        <div className="contact-layout">
          {/* Contact Details Column */}
          <aside className="contact-info-stack">
            {customerCare.email && (
              <div className="panel-card contact-info-card">
                <div className="contact-icon-wrap">
                  <Mail size={19} />
                </div>
                <div>
                  <h2 className="contact-info-title">Email Us</h2>
                  <a href={`mailto:${customerCare.email}`} className="contact-info-link">
                    {customerCare.email}
                  </a>
                </div>
              </div>
            )}

            {customerCare.phone && (
              <div className="panel-card contact-info-card">
                <div className="contact-icon-wrap">
                  <Phone size={19} />
                </div>
                <div>
                  <h2 className="contact-info-title">Call or WhatsApp</h2>
                  <a
                    href={`tel:${customerCare.phone.replace(/[^\d+]/g, '')}`}
                    className="contact-info-link"
                  >
                    {customerCare.phone}
                  </a>
                </div>
              </div>
            )}

            <div className="panel-card contact-info-card">
              <div className="contact-icon-wrap">
                <Clock size={19} />
              </div>
              <div>
                <h2 className="contact-info-title">Support Hours</h2>
                <p className="contact-info-text">Monday – Saturday · 9:00 AM – 7:00 PM IST</p>
              </div>
            </div>

            <div className="panel-card contact-info-card">
              <div className="contact-icon-wrap">
                <MapPin size={19} />
              </div>
              <div>
                <h2 className="contact-info-title">PureGlow Customer Care</h2>
                <p className="contact-info-text">
                  Online support across India. Track your orders anytime from{' '}
                  <Link to="/orders" style={{ color: 'var(--pg-olive-deep)', fontWeight: 600, textDecoration: 'underline' }}>
                    My Orders
                  </Link>
                  .
                </p>
              </div>
            </div>
          </aside>

          {/* Contact Form Column */}
          <section className="panel-card contact-form-card">
            {submitted ? (
              <div style={{ textAlign: 'center', padding: '36px 16px' }}>
                <CheckCircle2 size={48} color="#2f6d43" style={{ margin: '0 auto 12px' }} />
                <h2 className="font-serif" style={{ fontSize: 30, margin: '0 0 8px' }}>
                  Message Received
                </h2>
                <p style={{ color: 'var(--pg-muted)', margin: '0 auto 22px', maxWidth: 420 }}>
                  Thank you for reaching out to PureGlow.
                  {customerCare.email ? (
                    <>
                      {' '}For urgent order help, you can also email us directly at{' '}
                      <a href={`mailto:${customerCare.email}`} style={{ color: 'var(--pg-olive-deep)', fontWeight: 600 }}>
                        {customerCare.email}
                      </a>.
                    </>
                  ) : null}
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setSubmitted(false)}
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <h2 className="font-serif" style={{ fontSize: 28, margin: '0 0 18px' }}>
                  Send Us a Message
                </h2>

                {error && <div className="alert-box alert-error">{error}</div>}

                <div className="form-grid-2">
                  <div className="field-group">
                    <label htmlFor="contact-name">Full Name *</label>
                    <input
                      id="contact-name"
                      className="input-control"
                      required
                      placeholder="Your name"
                      value={form.name}
                      onChange={(e) => handleChange('name', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="contact-email">Email Address *</label>
                    <input
                      id="contact-email"
                      type="email"
                      className="input-control"
                      required
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field-group">
                    <label htmlFor="contact-phone">Phone Number (Optional)</label>
                    <input
                      id="contact-phone"
                      className="input-control"
                      placeholder="+91 98765 43210"
                      value={form.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="contact-subject">Subject (Optional)</label>
                    <input
                      id="contact-subject"
                      className="input-control"
                      placeholder="Order help, product question..."
                      value={form.subject}
                      onChange={(e) => handleChange('subject', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="contact-message">Message *</label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    className="input-control"
                    required
                    placeholder="How can we help you?"
                    value={form.message}
                    onChange={(e) => handleChange('message', e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ marginTop: 4 }}>
                  <Send size={15} /> Send Message
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
