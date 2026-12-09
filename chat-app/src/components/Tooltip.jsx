import React, { createContext, useContext, useRef, useState } from 'react';

const TooltipContext = createContext(null);

/**
 * ui-principles-3 #6: Hover delay (550ms first tooltip, 0ms within 300ms skip window).
 */
export function TooltipProvider({ children }) {
  const lastClosedAtRef = useRef(0);
  return (
    <TooltipContext.Provider value={{ lastClosedAtRef }}>
      {children}
    </TooltipContext.Provider>
  );
}

export function Tooltip({ label, shortcut, side = 'bottom', children }) {
  const ctx = useContext(TooltipContext);
  const [open, setOpen] = useState(false);
  const timerRef = useRef(null);

  const handleEnter = () => {
    clearTimeout(timerRef.current);
    const elapsed = ctx ? Date.now() - ctx.lastClosedAtRef.current : 9999;
    const delay = elapsed < 300 ? 0 : 550;
    if (delay === 0) {
      setOpen(true);
    } else {
      timerRef.current = setTimeout(() => setOpen(true), delay);
    }
  };

  const handleLeave = () => {
    clearTimeout(timerRef.current);
    if (open && ctx) {
      ctx.lastClosedAtRef.current = Date.now();
    }
    setOpen(false);
  };

  return (
    <span
      className="tooltip-anchor"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      {children}
      {open && (
        <span className={`tooltip-bubble tooltip-${side}`} role="tooltip">
          <span>{label}</span>
          {shortcut && <kbd className="keycap">{shortcut}</kbd>}
        </span>
      )}
    </span>
  );
}
