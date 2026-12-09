import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Hash, Layers, Search, Trash2, UserPlus, X } from 'lucide-react';
import { SERVER_COLORS } from '../data/mockChat.js';
import { formatPhoneChunked, normalizePhoneDigits, rubberBand } from '../utils/motion.js';

/**
 * 1. Shared Element Transition Lightbox (ui-principles #2, #10, ux-motion #18)
 */
export function SharedLightbox({ lightbox, onClose }) {
  const frameRef = useRef(null);
  const [closing, setClosing] = useState(false);

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el || !lightbox?.sourceRect) return;

    const targetRect = el.getBoundingClientRect();
    const s = lightbox.sourceRect;
    const dx = s.left + s.width / 2 - (targetRect.left + targetRect.width / 2);
    const dy = s.top + s.height / 2 - (targetRect.top + targetRect.height / 2);
    const scaleX = s.width / targetRect.width;
    const scaleY = s.height / targetRect.height;

    el.animate(
      [
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`,
          borderRadius: '12px',
        },
        {
          transform: 'translate3d(0, 0, 0) scale(1, 1)',
          borderRadius: '16px',
        },
      ],
      {
        duration: 420,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      }
    );
  }, [lightbox]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  });

  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    const el = frameRef.current;
    if (el && lightbox?.sourceRect) {
      const targetRect = el.getBoundingClientRect();
      const s = lightbox.sourceRect;
      const dx = s.left + s.width / 2 - (targetRect.left + targetRect.width / 2);
      const dy = s.top + s.height / 2 - (targetRect.top + targetRect.height / 2);
      const scaleX = s.width / targetRect.width;
      const scaleY = s.height / targetRect.height;

      const anim = el.animate(
        [
          { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`,
            opacity: 0.4,
          },
        ],
        { duration: 210, easing: 'cubic-bezier(0.7, 0, 0.84, 0)', fill: 'forwards' }
      );
      anim.onfinish = onClose;
    } else {
      onClose();
    }
  };

  if (!lightbox) return null;

  return (
    <div
      className={`modal-scrim ${closing ? 'is-closing' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={lightbox.attachment.title}
    >
      <div
        ref={frameRef}
        className="lightbox-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lightbox-head">
          <div>
            <div className="lightbox-title">{lightbox.attachment.title}</div>
            <div className="lightbox-sub">{lightbox.attachment.caption}</div>
          </div>
          <button
            type="button"
            className="icon-btn-sm press-squash"
            onClick={handleClose}
            aria-label="Close image preview"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>
        <div className="lightbox-media-wrap">
          <img
            src={lightbox.attachment.src}
            alt={lightbox.attachment.title}
            className="lightbox-img"
          />
        </div>
      </div>
    </div>
  );
}

/**
 * 2. Frequency-of-use Command Palette (ux-motion #20: instant open)
 */
export function CommandPalette({ open, channels, messagesMap, onSelectChannel, onClose }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedChannels = channels.filter(
    (c) => c.kind !== 'voice' && c.name.toLowerCase().includes(q)
  );
  const matchedMessages = [];

  if (q.length >= 2) {
    Object.entries(messagesMap).forEach(([cid, list]) => {
      list.forEach((m) => {
        if (m.text.toLowerCase().includes(q)) {
          const ch = channels.find((c) => c.id === cid);
          matchedMessages.push({ ...m, channelName: ch?.name || cid, channelId: cid });
        }
      });
    });
  }

  return (
    <div className="modal-scrim is-instant" onClick={onClose} role="dialog" aria-modal="true" aria-label="Quick search">
      <div className="palette-card" onClick={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <Search size={16} strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to channel, DM, or message"
            className="palette-input"
          />
          <kbd className="keycap">Esc</kbd>
        </div>

        <div className="palette-results">
          <div className="palette-group-label">Channels & direct messages</div>
          {matchedChannels.map((c) => (
            <button
              key={c.id}
              type="button"
              className="palette-row"
              onClick={() => {
                onSelectChannel(c.id);
                onClose();
              }}
            >
              <Hash size={15} strokeWidth={1.5} />
              <span>{c.name}</span>
            </button>
          ))}

          {matchedMessages.length > 0 && (
            <>
              <div className="palette-group-label">Messages</div>
              {matchedMessages.slice(0, 5).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="palette-row"
                  onClick={() => {
                    onSelectChannel(m.channelId);
                    onClose();
                  }}
                >
                  <span className="palette-msg-ch">#{m.channelName}</span>
                  <span className="palette-msg-text">{m.text}</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 3. Create Server Modal (Discord-style Guild Creation)
 * Includes template presets (Hick's law: clean starter templates),
 * color accent pick, inline validation, and feedforward preview.
 */
export function CreateServerModal({ open, onClose, onCreateServer }) {
  const [name, setName] = useState('');
  const [template, setTemplate] = useState('product');
  const [color, setColor] = useState(SERVER_COLORS[0].hex);
  const [touched, setTouched] = useState(false);

  if (!open) return null;

  const cleanName = name.trim();
  const validName = cleanName.length >= 2 && cleanName.length <= 32;
  const initials =
    cleanName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'NS';

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!validName) return;
    onCreateServer({ name: cleanName, initials, color, template });
    setName('');
    setTouched(false);
    onClose();
  };

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-label="Create a server">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-row">
            <Layers size={18} strokeWidth={1.5} />
            <h3>Create a server</h3>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="server-preview-row">
            <div className="server-preview-icon" style={{ backgroundColor: color }}>
              {initials}
            </div>
            <div className="server-preview-copy">
              <div className="server-preview-name">{cleanName || 'New Server'}</div>
              <div className="mono-meta">
                {template === 'product'
                  ? 'Channels: #general, #design-review, Voice Lounge'
                  : 'Channels: #general, #hangout, Voice Room'}
              </div>
            </div>
          </div>

          <label className="field-group">
            <span className="field-label">Server name</span>
            <input
              type="text"
              className={`field-input ${touched && !validName ? 'is-error' : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder="Acme Design Team"
              autoFocus
            />
            <div className="field-error-slot">
              {touched && !validName ? (
                <span className="field-error-text">Enter a server name (2 to 32 characters)</span>
              ) : (
                <span className="field-hint-text">You can add channels or delete it anytime</span>
              )}
            </div>
          </label>

          <div className="field-group">
            <span className="field-label">Template</span>
            <div className="template-grid">
              <button
                type="button"
                className={`template-btn ${template === 'product' ? 'is-active' : ''}`}
                onClick={() => setTemplate('product')}
              >
                <span>Product & design</span>
              </button>
              <button
                type="button"
                className={`template-btn ${template === 'community' ? 'is-active' : ''}`}
                onClick={() => setTemplate('community')}
              >
                <span>Friends & community</span>
              </button>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Server badge color</span>
            <div className="swatch-row">
              {SERVER_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`swatch-btn press-squash ${color === c.hex ? 'is-active' : ''}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setColor(c.hex)}
                  aria-label={c.label}
                >
                  {color === c.hex && <Check size={14} strokeWidth={2.2} />}
                </button>
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn press-squash" disabled={!validName}>
              Create server
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * 4. Invite Teammate Modal (Chunking + Postel's law phone + shake)
 */
export function InviteModal({ open, onClose, onInviteSuccess }) {
  const [name, setName] = useState('');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [touchedPhone, setTouchedPhone] = useState(false);
  const [shake, setShake] = useState(false);

  if (!open) return null;

  const digits = normalizePhoneDigits(phoneRaw);
  const hasName = name.trim().length >= 2;
  const hasTenDigits = digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
  const showPhoneError = touchedPhone && !hasTenDigits;

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouchedPhone(true);
    if (!hasName || !hasTenDigits) {
      setShake(true);
      setTimeout(() => setShake(false), 320);
      return;
    }
    onInviteSuccess(name.trim(), phoneRaw);
    setName('');
    setPhoneRaw('');
    setTouchedPhone(false);
    onClose();
  };

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-label="Invite people">
      <div className={`modal-card ${shake ? 'is-shaking' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-row">
            <UserPlus size={18} strokeWidth={1.5} />
            <h3>Invite people</h3>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label className="field-group">
            <span className="field-label">Name</span>
            <input
              type="text"
              className="field-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Samira Patel"
            />
          </label>

          <label className="field-group">
            <span className="field-label">Phone number</span>
            <input
              type="tel"
              inputMode="tel"
              className={`field-input mono-input ${showPhoneError ? 'is-error' : ''}`}
              value={phoneRaw}
              onChange={(e) => setPhoneRaw(formatPhoneChunked(e.target.value))}
              onBlur={() => setTouchedPhone(true)}
              placeholder="(415) 555-0192"
            />
            <div className="field-error-slot">
              {showPhoneError ? (
                <span className="field-error-text">Enter a 10-digit number (spaces, dots, or +1 accepted)</span>
              ) : (
                <span className="field-hint-text">Formatted automatically as you type or paste</span>
              )}
            </div>
          </label>

          <ul className="rule-checklist">
            <li className={hasName ? 'met' : ''}>
              <span className="rule-dot">{hasName && <Check size={11} strokeWidth={2} />}</span>
              <span>Name (2+ characters)</span>
            </li>
            <li className={hasTenDigits ? 'met' : ''}>
              <span className="rule-dot">{hasTenDigits && <Check size={11} strokeWidth={2} />}</span>
              <span>Valid 10-digit phone number</span>
            </li>
          </ul>

          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn press-squash">
              Send invite
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * 5. Create Channel Modal (Inline rules + Feedforward preview)
 */
export function NewChannelModal({ open, onClose, onCreate }) {
  const [rawName, setRawName] = useState('');
  const [kind, setKind] = useState('text');
  const [touched, setTouched] = useState(false);

  if (!open) return null;

  const slug =
    kind === 'voice'
      ? rawName.trim().slice(0, 24)
      : rawName
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9-]/g, '')
          .slice(0, 24);

  const lengthOk = slug.length >= 3 && slug.length <= 24;
  const formatOk =
    kind === 'voice'
      ? lengthOk
      : /^[a-z0-9-]+$/.test(slug) && !slug.startsWith('-') && !slug.endsWith('-');

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!lengthOk || !formatOk) return;
    onCreate(slug, kind);
    setRawName('');
    setTouched(false);
    onClose();
  };

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-label="Create channel">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-row">
            <Hash size={18} strokeWidth={1.5} />
            <h3>Create channel</h3>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="template-grid">
            <button
              type="button"
              className={`template-btn ${kind === 'text' ? 'is-active' : ''}`}
              onClick={() => setKind('text')}
            >
              <span>Text channel</span>
            </button>
            <button
              type="button"
              className={`template-btn ${kind === 'voice' ? 'is-active' : ''}`}
              onClick={() => setKind('voice')}
            >
              <span>Voice channel</span>
            </button>
          </div>

          <label className="field-group">
            <span className="field-label">Channel name</span>
            <input
              type="text"
              className={`field-input ${touched && (!lengthOk || !formatOk) ? 'is-error' : ''}`}
              value={rawName}
              onChange={(e) => setRawName(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder={kind === 'text' ? 'sprint-planning' : 'Team Standup'}
              autoFocus
            />
            <div className="field-error-slot">
              <span className="field-hint-text">
                Preview: <code>{kind === 'text' ? `#${slug || 'new-channel'}` : slug || 'Voice Room'}</code>
              </span>
            </div>
          </label>

          <ul className="rule-checklist">
            <li className={lengthOk ? 'met' : ''}>
              <span className="rule-dot">{lengthOk && <Check size={11} strokeWidth={2} />}</span>
              <span>3 to 24 characters</span>
            </li>
            {kind === 'text' && (
              <li className={formatOk ? 'met' : ''}>
                <span className="rule-dot">{formatOk && <Check size={11} strokeWidth={2} />}</span>
                <span>Lowercase letters, numbers, and hyphens</span>
              </li>
            )}
          </ul>

          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn press-squash" disabled={!lengthOk || !formatOk}>
              Create {kind === 'text' ? `#${slug || 'channel'}` : 'voice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * 6. Poka-yoke Delete Confirmation Modal (ui-principles-3 #5)
 */
export function DeleteConfirmModal({ target, onClose, onConfirm }) {
  const [typed, setTyped] = useState('');
  if (!target) return null;

  const isServer = target.type === 'server';
  const isUser = target.type === 'user';
  const isDm = target.type === 'dm';
  const expectedName = target.item.name;
  const exactMatch = typed.trim() === expectedName;

  const heading = isUser
    ? `Delete user ${expectedName}`
    : isDm
    ? `Delete DM with ${expectedName}`
    : `Delete ${isServer ? expectedName : `#${expectedName}`}`;

  const bodyCopy = isUser
    ? `This permanently deletes ${expectedName}'s account and removes their messages. Type `
    : isDm
    ? `This deletes this direct message conversation and all its messages. Type `
    : `This permanently removes ${
        isServer ? 'the server and all its channels' : 'all messages in this channel'
      }. Type `;

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-label={heading}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-row is-danger">
            <Trash2 size={18} strokeWidth={1.5} />
            <h3>{heading}</h3>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-form">
          <p className="modal-body-copy">
            {bodyCopy}
            <code>{expectedName}</code> to confirm.
          </p>

          <label className="field-group">
            <input
              type="text"
              className="field-input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={expectedName}
              autoFocus
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="danger-btn press-squash"
              disabled={!exactMatch}
              onClick={() => {
                onConfirm(target);
                setTyped('');
                onClose();
              }}
            >
              {heading}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 7. Fling + Rubber-band Bottom Sheet (ui-principles-3 #12, ux-motion #13)
 */
export function BottomSheet({ open, title, onClose, children }) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const sheetRef = useRef(null);
  const startRef = useRef(null);

  if (!open) return null;

  const onPointerDown = (e) => {
    startRef.current = { y: e.clientY, time: performance.now() };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!startRef.current) return;
    const dy = e.clientY - startRef.current.y;
    if (dy >= 0) setDragY(dy);
    else setDragY(-rubberBand(Math.abs(dy), 120));
  };

  const onPointerUp = () => {
    if (!startRef.current) return;
    const height = sheetRef.current?.getBoundingClientRect().height || 360;
    const dt = Math.max(1, performance.now() - startRef.current.time);
    const velocity = dragY / dt;
    startRef.current = null;
    setDragging(false);

    if (dragY > height * 0.25 || velocity > 0.4) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  return (
    <div className="modal-scrim sheet-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div
        ref={sheetRef}
        className={`bottom-sheet ${dragging ? 'is-dragging' : ''}`}
        style={dragY !== 0 ? { transform: `translate3d(0, ${dragY}px, 0)` } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sheet-handle-zone"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="sheet-handle" aria-hidden="true" />
        </div>
        <div className="sheet-header">
          <h3>{title}</h3>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close sheet">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
