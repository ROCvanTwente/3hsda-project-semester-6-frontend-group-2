import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';

export const AccessDeniedPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Access Denied - StudyCord';
  }, []);

  return (
    <AuthLayout>
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div className="auth-card-header">
          <div
            className="auth-badge"
            style={{
              background: 'rgba(239,68,68,0.16)',
              color: '#f87171',
              borderColor: 'rgba(239,68,68,0.35)',
            }}
          >
            ACCESS DENIED
          </div>
          <div style={{ fontSize: '2.5rem', margin: '10px 0' }}>🛡️</div>
          <h1 className="auth-title">Administrators Only</h1>
          <p className="auth-subtitle">
            You do not have administrator permissions to view the Admin Panel or perform platform actions.
          </p>
        </div>

        <Link to="/" className="btn-save-profile auth-submit-btn" style={{ textDecoration: 'none' }}>
          <span>← Back to Study Space</span>
        </Link>
      </div>
    </AuthLayout>
  );
};
