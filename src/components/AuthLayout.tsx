import React from 'react';
import { Link } from 'react-router-dom';

export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <Link to="/" className="topbar-brand">
          <div className="brand-icon">📖</div>
          <span className="brand-name">StudyCord</span>
        </Link>
      </header>

      <main className="auth-main">{children}</main>

      <footer className="auth-footer">
        StudyCord &bull; Study together in focus
      </footer>
    </div>
  );
};
