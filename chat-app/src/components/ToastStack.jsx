import React, { useEffect, useRef, useState } from 'react';
import { Check, Info, RotateCcw, X } from 'lucide-react';

/**
 * ui-principles #5 & #19: Sonner-style stacked toasts.
 * - Max 3 visible, newest in front
 * - Older items offset 14px and scaled down 5% per step with text hidden
 * - Hover expands stack with 14px gaps & pauses auto-dismiss timers
 * - 356px wide, aria-live="polite"
 */
export default function ToastStack({ toasts, onDismiss }) {
  const [expanded, setExpanded] = useState(false);
  const timersRef = useRef(new Map());

  useEffect(() => {
    if (expanded) {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
      return;
    }

    toasts.forEach((toast) => {
      if (!timersRef.current.has(toast.id)) {
        const remaining = Math.max(800, (toast.expiresAt || Date.now() + 5000) - Date.now());
        const id = setTimeout(() => {
          onDismiss(toast.id);
        }, remaining);
        timersRef.current.set(toast.id, id);
      }
    });

    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, [toasts, expanded, onDismiss]);

  const visible = toasts.slice(0, 3);
  if (visible.length === 0) return null;

  return (
    <div
      className={`toast-stack ${expanded ? 'is-expanded' : ''}`}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      aria-live="polite"
      aria-atomic="false"
    >
      {visible.map((toast, index) => {
        const isFront = index === 0;
        const scale = expanded ? 1 : 1 - index * 0.05;
        const translateY = expanded ? index * 68 : index * 14;
        const opacity = isFront || expanded ? 1 : Math.max(0.7, 1 - index * 0.14);

        return (
          <div
            key={toast.id}
            className={`toast-card ${!isFront && !expanded ? 'is-stacked' : ''}`}
            style={{
              zIndex: 30 - index,
              transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
              opacity,
            }}
            role="status"
          >
            <span className={`toast-icon ${toast.tone || 'neutral'}`}>
              {toast.tone === 'positive' ? (
                <Check size={16} strokeWidth={1.5} />
              ) : (
                <Info size={16} strokeWidth={1.5} />
              )}
            </span>
            <div className="toast-copy">
              <div className="toast-title">{toast.title}</div>
              {toast.detail && <div className="toast-detail">{toast.detail}</div>}
            </div>
            {toast.undoLabel && toast.onUndo && (
              <button
                type="button"
                className="toast-undo-btn press-squash"
                onClick={() => {
                  toast.onUndo();
                  onDismiss(toast.id);
                }}
              >
                <RotateCcw size={14} strokeWidth={1.5} />
                <span>{toast.undoLabel}</span>
              </button>
            )}
            <button
              type="button"
              className="toast-close-btn"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
