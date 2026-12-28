import React from 'react';
import { AlertCircle, Home, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('[UI ErrorBoundary]', error, info);
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            minHeight: '100svh',
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            background: 'var(--pg-ivory)'
          }}
        >
          <div
            className="panel-card"
            style={{ maxWidth: 460, width: '100%', textAlign: 'center', padding: 38 }}
          >
            <AlertCircle size={40} color="var(--pg-danger)" style={{ margin: '0 auto 14px' }} />
            <h1 className="font-serif" style={{ fontSize: 32, margin: '0 0 10px' }}>
              Something went wrong
            </h1>
            <p style={{ color: 'var(--pg-muted)', fontSize: 14.5, margin: '0 0 24px' }}>
              We ran into an unexpected display issue. Please reload the page or return home.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={this.handleReload}>
                <RefreshCw size={15} /> Reload Page
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={this.handleGoHome}>
                <Home size={15} /> Go Home
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
