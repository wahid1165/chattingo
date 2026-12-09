import React from 'react';

/**
 * ui-principles #8: Skeleton screen matching exact message stream layout
 * so nothing shifts when content arrives. Single linear shimmer band.
 */
export default function SkeletonStream() {
  const rows = [
    { w1: '120px', w2: '72%', w3: '48%', hasMedia: false },
    { w1: '148px', w2: '84%', w3: '60%', hasMedia: true },
    { w1: '104px', w2: '64%', w3: '36%', hasMedia: false },
  ];

  return (
    <div className="skeleton-stream" aria-busy="true" aria-label="Loading channel messages">
      <div className="skeleton-shimmer-layer" />
      {rows.map((row, idx) => (
        <div key={idx} className="skeleton-msg">
          <div className="skeleton-avatar" />
          <div className="skeleton-body">
            <div className="skeleton-line short" style={{ width: row.w1 }} />
            <div className="skeleton-line" style={{ width: row.w2 }} />
            <div className="skeleton-line" style={{ width: row.w3 }} />
            {row.hasMedia && <div className="skeleton-media" />}
          </div>
        </div>
      ))}
    </div>
  );
}
