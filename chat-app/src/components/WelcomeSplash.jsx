import React, { useEffect, useState } from 'react';
import logoImg from '../assets/logo.png';

/**
 * Post-login Welcome Splash (ux-motion #1 Squash & Stretch, #4 Follow-through, #17 Interruptible, #19 Peak-End).
 * Click anywhere or press any key to skip immediately.
 */
export default function WelcomeSplash({ userName, onDone }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), 1150);
    const doneTimer = setTimeout(onDone, 1420);

    const onSkip = () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
      setExiting(true);
      setTimeout(onDone, 120);
    };

    window.addEventListener('keydown', onSkip, { once: true });
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', onSkip);
    };
  }, [onDone]);

  return (
    <div
      className={`welcome-overlay ${exiting ? 'is-exiting' : ''}`}
      onClick={() => {
        setExiting(true);
        setTimeout(onDone, 120);
      }}
      role="status"
      aria-live="polite"
      aria-label={`Welcome to Chattingo, ${userName}`}
    >
      <div className="welcome-stage">
        <div className="welcome-logo-badge">
          <img src={logoImg} alt="Chattingo logo" className="welcome-logo-img" />
        </div>
        <div className="welcome-copy">
          <h2 className="welcome-title">Welcome to Chattingo</h2>
          <p className="welcome-sub">Signed in as {userName}</p>
        </div>
        <div className="welcome-bar-track" aria-hidden="true">
          <div className="welcome-bar-fill" />
        </div>
      </div>
    </div>
  );
}
