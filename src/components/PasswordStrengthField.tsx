import React, { useState } from 'react';

interface PasswordStrengthFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  showStrengthMeter?: boolean;
  leftIcon?: string;
}

export function evaluatePasswordRules(password: string) {
  const hasLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);
  const score = [hasLen, hasUpper, hasLower, hasDigit, hasSpecial].filter(Boolean).length;

  return { hasLen, hasUpper, hasLower, hasDigit, hasSpecial, score };
}

export const PasswordStrengthField: React.FC<PasswordStrengthFieldProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = 'At least 8 characters',
  autoComplete = 'new-password',
  showStrengthMeter = true,
  leftIcon = '🔒',
}) => {
  const [visible, setVisible] = useState(false);
  const { hasLen, hasUpper, hasLower, hasDigit, hasSpecial, score } = evaluatePasswordRules(value);

  const strengthLabel =
    value.length === 0 ? 'Enter a strong password' : score <= 2 ? 'Weak' : score <= 4 ? 'Fair' : 'Strong';
  const strengthColor =
    value.length === 0 ? '#6b7280' : score <= 2 ? '#f87171' : score <= 4 ? '#fbbf24' : '#34d399';
  const fillColor = score <= 2 ? '#ef4444' : score <= 4 ? '#f59e0b' : '#22c55e';

  return (
    <div className="form-group">
      <label htmlFor={id} className="form-label">
        <span>{label}</span>
        {showStrengthMeter && (
          <span className="strength-label" style={{ color: strengthColor }}>
            {strengthLabel}
          </span>
        )}
      </label>

      <div className="input-with-icon input-with-toggle">
        <span className="input-icon">{leftIcon}</span>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className="form-control-dark"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="password-toggle-btn"
          onClick={() => setVisible((prev) => !prev)}
          title="Show/hide password"
          aria-label="Show or hide password"
        >
          {visible ? '🙈' : '👁️'}
        </button>
      </div>

      {showStrengthMeter && (
        <>
          <div className="password-strength-bar">
            <div
              className="password-strength-fill"
              style={{ width: `${score * 20}%`, backgroundColor: fillColor }}
            />
          </div>
          <ul className="password-rules-list">
            <li className={`rule-item ${hasLen ? 'met' : ''}`}>At least 8 characters</li>
            <li className={`rule-item ${hasUpper ? 'met' : ''}`}>At least 1 uppercase letter (A-Z)</li>
            <li className={`rule-item ${hasLower ? 'met' : ''}`}>At least 1 lowercase letter (a-z)</li>
            <li className={`rule-item ${hasDigit ? 'met' : ''}`}>At least 1 number (0-9)</li>
            <li className={`rule-item ${hasSpecial ? 'met' : ''}`}>At least 1 special character (!@#$%)</li>
          </ul>
        </>
      )}
    </div>
  );
};
