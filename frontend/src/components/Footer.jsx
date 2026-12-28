import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flower2, Mail, Phone } from 'lucide-react';
import { api } from '../api/client';

export default function Footer() {
  const [customerCare, setCustomerCare] = useState({ email: '', phone: '' });

  useEffect(() => {
    let active = true;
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
      .catch(() => { });

    const handleUpdated = (event) => {
      if (event?.detail) {
        setCustomerCare({
          email: event.detail.email || '',
          phone: event.detail.phone || ''
        });
      }
    };

    window.addEventListener('pureglow:customer-care-updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener('pureglow:customer-care-updated', handleUpdated);
    };
  }, []);
  return (
    <>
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
              <li><Link to="/products">All Products</Link></li>
              <li><a href="/#beauty-story">Our Story</a></li>
              <li><a href="/#beauty-blog">Beauty Journal</a></li>
              <li><Link to="/contact">Contact Us</Link></li>
              <li><Link to="/login">Customer Login</Link></li>
              <li><Link to="/orders">My Orders</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Customer Care</h4>
            <ul className="footer-links">
              <li><Link to="/checkout">Express Checkout</Link></li>
              <li><a href="/#trust-strip">30-Day Easy Returns</a></li>
              {customerCare.email && (
                <li>
                  <a
                    href={`mailto:${customerCare.email}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Mail size={14} /> {customerCare.email}
                  </a>
                </li>
              )}
              {customerCare.phone && (
                <li>
                  <a
                    href={`tel:${customerCare.phone.replace(/[^\d+]/g, '')}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Phone size={14} /> {customerCare.phone}
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
            <div className="script-accent" style={{ fontSize: 26 }}>
              Be Confident, Be Beautiful ♡
            </div>
          </div>
        </div>
      </footer>

      <div className="footer-bottom">
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <span>© 2026 PureGlow Beauty &amp; Skincare. All Rights Reserved.</span>
          <span>Home | Shop | Checkout | Login</span>
        </div>
      </div>
    </>
  );
}
