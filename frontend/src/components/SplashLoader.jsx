import React, { useEffect, useState } from 'react';
import { Flower2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function SplashLoader({ minDurationMs = 1100 }) {
  const { loading: authLoading } = useAuth();
  const [minElapsed, setMinElapsed] = useState(false);
  const [fading, setFading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), minDurationMs);
    return () => clearTimeout(timer);
  }, [minDurationMs]);

  useEffect(() => {
    if (!minElapsed || authLoading || fading || done) return undefined;
    setFading(true);
    const removeTimer = setTimeout(() => setDone(true), 420);
    return () => clearTimeout(removeTimer);
  }, [minElapsed, authLoading, fading, done]);

  if (done) return null;

  return (
    <div
      className={`splash-overlay ${fading ? 'splash-fade-out' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading PureGlow"
    >
      <div className="splash-content">
        <div className="splash-logo-wrap">
          <span className="splash-ring" aria-hidden="true" />
          <span className="splash-logo-mark">
            <Flower2 size={32} strokeWidth={1.65} />
          </span>
        </div>

        <h1 className="splash-title">PureGlow</h1>
        <p className="splash-sub">Beauty &amp; Skincare</p>

        <div className="splash-bar-track" aria-hidden="true">
          <span className="splash-bar-fill" />
        </div>
      </div>
    </div>
  );
}
