import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flower2, Mail } from 'lucide-react';
import { api } from '../api/client';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      const res = await api.subscribeNewsletter(email.trim());
      setStatusMsg(res.message);
      setEmail('');
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  return (
    <>
      <section className="newsletter-bar">
        <div className="container newsletter-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Mail size={30} strokeWidth={1.5} color="#EAD4A6" />
            <div>
              <h3 className="font-serif" style={{ margin: 0, fontSize: 26, fontWeight: 600 }}>
                Subscribe to Our Newsletter
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#dfd7c9' }}>
                Get exclusive beauty tips, new botanical arrivals &amp; 15% off with GLOW15.
              </p>
            </div>
          </div>

          <div>
            <form className="newsletter-form" onSubmit={handleSubscribe}>
              <input
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <button type="submit">Subscribe</button>
            </form>
            {statusMsg && (
              <div style={{ fontSize: 12.5, color: '#EAD4A6', marginTop: 6 }}>{statusMsg}</div>
            )}
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <div className="brand-logo" style={{ marginBottom: 10 }}>
              <span className="brand-mark">
                <Flower2 size={20} />
              </span>
              <span className="brand-text-wrap">
                <span className="brand-name">PureGlow</span>
                <span className="brand-sub">Beauty &amp; Skincare</span>
              </span>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--pg-muted)', margin: 0 }}>
              Natural Care. Timeless Beauty. Small-batch botanical skincare crafted with clean plant actives.
            </p>
          </div>

          <div>
            <h4 className="footer-heading">Quick Links</h4>
            <ul className="footer-links">
              <li><Link to="/">Home</Link></li>
              <li><a href="/#shop-catalog">Shop Collection</a></li>
              <li><a href="/#beauty-story">Our Story</a></li>
              <li><a href="/#beauty-blog">Beauty Journal</a></li>
              <li><Link to="/login">Customer Login</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Customer Care</h4>
            <ul className="footer-links">
              <li><Link to="/track-order">Track Your Order</Link></li>
              <li><Link to="/checkout">Express Checkout</Link></li>
              <li><a href="/#trust-strip">Free Shipping $50+</a></li>
              <li><a href="/#trust-strip">Secure Online Payment</a></li>
              <li><a href="/#trust-strip">30-Day Easy Returns</a></li>
            </ul>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h4 className="footer-heading">Promo Offers</h4>
              <p style={{ fontSize: 13, color: 'var(--pg-muted)', margin: 0 }}>
                Use <strong>GLOW15</strong> for 15% off any order, or <strong>GLOW40</strong> for 40% off orders $100+.
              </p>
            </div>
            <div className="script-accent" style={{ fontSize: 28, marginTop: 18 }}>
              Be Confident, Be Beautiful ♡
            </div>
          </div>
        </div>
      </footer>

      <div className="footer-bottom">
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <span>© 2026 PureGlow Beauty &amp; Skincare. All Rights Reserved.</span>
          <span>Home | Shop | Track Order | Checkout | Login</span>
        </div>
      </div>
    </>
  );
}
