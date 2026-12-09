import React, { useState } from 'react';
import { ArrowRight, Check, User } from 'lucide-react';
import logoImg from '../assets/logo.png';
import { guestJoin, loginAccount, registerAccount } from '../utils/api.js';

/**
 * Clean Chattingo Sign-In / Register / Instant Guest Gate.
 * Supports multi-tab testing in 1 click or full email/password accounts.
 */
export default function AuthGate({ lobbyTheme = 'midnight', onAuthenticated }) {
  const [mode, setMode] = useState('guest'); // 'guest' | 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  const triggerShake = (msg) => {
    setError(msg);
    setShake(true);
    setTimeout(() => setShake(false), 320);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      let result;
      if (mode === 'guest') {
        result = await guestJoin({ name: name.trim() || 'Wahid Khan' });
      } else if (mode === 'login') {
        if (!email.trim() || !password) {
          setBusy(false);
          return triggerShake('Enter your email and password');
        }
        result = await loginAccount({ email: email.trim(), password });
      } else {
        if (name.trim().length < 2 || !email.includes('@') || password.length < 4) {
          setBusy(false);
          return triggerShake('Provide name, valid email, and 4+ char password');
        }
        result = await registerAccount({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      }
      onAuthenticated(result);
    } catch (err) {
      triggerShake(err.message || 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell" data-lobby={lobbyTheme}>
      <div className={`auth-card ${shake ? 'is-shaking' : ''}`}>
        <div className="auth-brand">
          <div className="auth-logo-tile">
            <img src={logoImg} alt="Chattingo logo" className="auth-logo-img" />
          </div>
          <div>
            <h1 className="auth-title">Chattingo</h1>
            <p className="auth-sub">Servers, live channels, and WebRTC voice rooms</p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist">
          {[
            { id: 'guest', label: 'Quick join' },
            { id: 'login', label: 'Sign in' },
            { id: 'register', label: 'Create account' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              className={`seg-tab ${mode === tab.id ? 'is-active' : ''}`}
              onClick={() => {
                setMode(tab.id);
                setError('');
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {mode !== 'login' && (
            <label className="field-group">
              <span className="field-label">Display name</span>
              <input
                type="text"
                className="field-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'guest' ? 'Wahid Khan' : 'Your full name'}
                autoFocus
              />
            </label>
          )}

          {mode !== 'guest' && (
            <>
              <label className="field-group">
                <span className="field-label">Email</span>
                <input
                  type="email"
                  className="field-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>

              <label className="field-group">
                <span className="field-label">Password</span>
                <input
                  type="password"
                  className="field-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="4+ characters"
                />
              </label>
            </>
          )}

          {mode === 'login' && (
            <div className="demo-hint-box">
              <span>Demo account:</span>
              <code>nora@chattingo.demo</code> / <code>demo1234</code>
            </div>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="primary-btn auth-submit press-squash" disabled={busy}>
            {mode === 'guest' ? <User size={15} strokeWidth={1.6} /> : <Check size={15} strokeWidth={1.8} />}
            <span>
              {busy
                ? 'Connecting'
                : mode === 'guest'
                ? 'Enter Chattingo'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </span>
            <ArrowRight size={15} strokeWidth={1.6} />
          </button>
        </form>
      </div>
    </div>
  );
}
