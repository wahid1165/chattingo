import React, { useEffect, useRef, useState } from 'react';

function DigitColumn({ digit, direction, delayMs }) {
  const numeric = Number(digit);
  if (Number.isNaN(numeric)) {
    return <span className="odo-char">{digit}</span>;
  }

  return (
    <span className="odo-col" aria-hidden="true">
      <span
        className={`odo-strip odo-${direction}`}
        style={{
          transform: `translate3d(0, -${numeric * 10}%, 0)`,
          transitionDelay: `${delayMs}ms`,
        }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span key={n} className="odo-digit">
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * ui-principles #6: Odometer effect with right-to-left 30ms stagger & tabular figures.
 */
export default function OdometerNumber({ value, className = '' }) {
  const prevRef = useRef(value);
  const [direction, setDirection] = useState('up');

  useEffect(() => {
    if (value !== prevRef.current) {
      setDirection(value > prevRef.current ? 'up' : 'down');
      prevRef.current = value;
    }
  }, [value]);

  const chars = String(value).split('');

  return (
    <span className={`odo-root ${className}`} aria-label={String(value)}>
      {chars.map((ch, idx) => {
        const fromRight = chars.length - 1 - idx;
        return (
          <DigitColumn
            key={`${chars.length}-${idx}`}
            digit={ch}
            direction={direction}
            delayMs={fromRight * 30}
          />
        );
      })}
    </span>
  );
}
