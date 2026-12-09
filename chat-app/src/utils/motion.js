/**
 * Motion, physics, menu-aim, and input normalization utilities.
 * Implements concrete formulas from ux-motion, ui-principles, and ui-principles-3.
 */

/**
 * ux-motion #13: Rubber banding past edge.
 * offset = (1 - 1 / (drag * 0.55 / size + 1)) * size
 */
export function rubberBand(drag, size = 240) {
  if (drag <= 0) return 0;
  return (1 - 1 / ((drag * 0.55) / size + 1)) * size;
}

/**
 * ui-principles #7: Menu aim safe polygon (triangle check).
 * Returns true when pointer P is inside triangle (A, B, C) where
 * A = previous cursor point, B & C = near top & bottom corners of submenu.
 */
export function isPointInTriangle(p, a, b, c) {
  const sign = (p1, p2, p3) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = sign(p, a, b);
  const d2 = sign(p, b, c);
  const d3 = sign(p, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/**
 * ui-principles-3 #3: Object constancy via FLIP.
 * Capture rects before DOM reorder, then animate delta transforms back to 0.
 */
export function capturePositions(nodeMap) {
  const rects = new Map();
  nodeMap.forEach((el, key) => {
    if (el) {
      rects.set(key, el.getBoundingClientRect());
    }
  });
  return rects;
}

export function playFlip(prevRects, nodeMap, reducedMotion = false) {
  if (reducedMotion || !prevRects || prevRects.size === 0) return;

  nodeMap.forEach((el, key) => {
    if (!el) return;
    const prev = prevRects.get(key);
    if (!prev) return;
    const next = el.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;

    el.animate(
      [
        { transform: `translate3d(${dx}px, ${dy}px, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      {
        duration: 300,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }
    );
  });
}

/**
 * ui-principles #3 & ui-principles-3 #18 (Chunking & Postel's law):
 * Accept any messy phone input ("613.555 0199", "+1 (415) 555-0192")
 * and display cleanly chunked US/North America or spaced international digits.
 */
export function formatPhoneChunked(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('1')) {
    const rest = digits.slice(1);
    return `+1 (${rest.slice(0, 3)}) ${rest.slice(3, 6)}-${rest.slice(6, 10)}`;
  }
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
}

export function normalizePhoneDigits(raw) {
  return raw.replace(/\D/g, '');
}

/**
 * ui-principles #15: Change blindness flying particle from source element to target element
 * using curved arc (ux-motion #6: different x/y easings).
 */
export function flyChipToTarget(sourceEl, targetEl, label = 'Pinned') {
  if (!sourceEl || !targetEl) return;
  const reduced =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.reducedMotion === 'true';
  if (reduced) return;

  const s = sourceEl.getBoundingClientRect();
  const t = targetEl.getBoundingClientRect();

  const chip = document.createElement('div');
  chip.className = 'flying-arc-chip';
  chip.textContent = label;
  chip.style.left = `${s.left + s.width / 2}px`;
  chip.style.top = `${s.top + s.height / 2}px`;
  document.body.appendChild(chip);

  const dx = t.left + t.width / 2 - (s.left + s.width / 2);
  const dy = t.top + t.height / 2 - (s.top + s.height / 2);

  // Separate x/y curves create a natural arc (ux-motion #6)
  const anim = chip.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 0.95 },
      {
        transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.25 - 26}px)) scale(0.75)`,
        opacity: 0.95,
        offset: 0.5,
      },
      {
        transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.4)`,
        opacity: 0.15,
      },
    ],
    {
      duration: 400,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      fill: 'forwards',
    }
  );

  anim.onfinish = () => {
    chip.remove();
    targetEl.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.16)' },
        { transform: 'scale(1)' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
  };
}
