import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  CornerUpLeft,
  Paperclip,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import OdometerNumber from './OdometerNumber.jsx';
import SkeletonStream from './SkeletonStream.jsx';
import { Tooltip } from './Tooltip.jsx';
import { REACTION_CHOICES } from '../data/customization.js';
import { flyChipToTarget, rubberBand } from '../utils/motion.js';

function ReactionIcon({ kind }) {
  const found = REACTION_CHOICES.find((r) => r.key === kind);
  return <span className="reaction-emoji">{found ? found.emoji : '👍'}</span>;
}

function MessageRow({
  msg,
  currentUserId,
  usersMap,
  isTypingFollow,
  pinBadgeEl,
  onReply,
  onToggleReaction,
  onTogglePinMessage,
  onDeleteMessage,
  onOpenLightbox,
  onViewProfile,
}) {
  const sender = usersMap[msg.senderId] || {
    id: msg.senderId,
    name: 'Member',
    initials: 'MB',
    role: 'Member',
    status: 'online',
    tone: '#e87b35',
  };
  const isMe = msg.senderId === currentUserId;

  // Direct manipulation swipe-to-reply (ui-principles #4 + ux-motion #13 rubber banding)
  const bubbleRef = useRef(null);
  const swipeStartRef = useRef(null);
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [hintBounce, setHintBounce] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [poppedKey, setPoppedKey] = useState(null);

  const handlePointerDown = (e) => {
    if (e.target.closest('button') || e.target.closest('img')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const handlePointerMove = (e) => {
    if (!swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    if (!isSwiping && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      setIsSwiping(true);
      bubbleRef.current?.setPointerCapture(e.pointerId);
    }
    if (isSwiping || dx > 10) {
      if (dx <= 0) {
        setSwipeX(0);
      } else if (dx <= 56) {
        setSwipeX(dx);
      } else {
        setSwipeX(56 + rubberBand(dx - 56, 72));
      }
    }
  };

  const finishSwipe = (e) => {
    if (!swipeStartRef.current) return;
    if (bubbleRef.current && bubbleRef.current.hasPointerCapture(e.pointerId)) {
      bubbleRef.current.releasePointerCapture(e.pointerId);
    }
    const triggered = swipeX >= 48;
    swipeStartRef.current = null;
    setIsSwiping(false);
    setSwipeX(0);
    if (triggered) {
      onReply(msg);
    }
  };

  // Signifier nudge when user clicks swipe indicator without dragging (ui-principles-3 #16)
  const triggerSignifierHint = () => {
    setHintBounce(true);
    setTimeout(() => setHintBounce(false), 380);
  };

  const handleReact = (key) => {
    setPoppedKey(key);
    onToggleReaction(msg.id, key);
    setPickerOpen(false);
    setTimeout(() => setPoppedKey(null), 260);
  };

  const handlePinClick = (e) => {
    if (!msg.pinned && pinBadgeEl) {
      flyChipToTarget(e.currentTarget, pinBadgeEl, 'Pinned');
    }
    onTogglePinMessage(msg.id);
  };

  // 3D tilt on media card hover (ux-motion #10)
  const handleCardMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg)`;
  };

  const handleCardLeave = (e) => {
    e.currentTarget.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
  };

  return (
    <article
      className={`msg-row ${isMe ? 'is-mine' : ''} ${msg.justAdded ? 'msg-enter' : ''}`}
      data-msg-id={msg.id}
    >
      {/* Swipe reply indicator behind row */}
      <div
        className="swipe-reply-cue"
        style={{
          opacity: Math.min(1, swipeX / 44),
          transform: `scale(${0.75 + Math.min(0.3, swipeX / 160)})`,
        }}
        aria-hidden="true"
      >
        <CornerUpLeft size={16} strokeWidth={1.5} />
      </div>

      <div
        ref={bubbleRef}
        className={`msg-card ${isSwiping ? 'is-swiping' : ''} ${hintBounce ? 'is-hint-bounce' : ''}`}
        style={
          swipeX > 0
            ? { transform: `translate3d(${swipeX}px, 0, 0)` }
            : undefined
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
      >
        <button
          type="button"
          className="msg-avatar"
          style={{ borderColor: sender.tone || '#e87b35' }}
          onClick={() => onViewProfile?.(sender)}
          aria-label={`View ${sender.name} profile`}
        >
          <span>{sender.avatarIcon || sender.initials}</span>
          <span className={`avatar-status ${sender.status}`} />
        </button>

        <div className="msg-content">
          <div className="msg-meta">
            <button
              type="button"
              className="msg-author-pill"
              style={{
                color: sender.tone || '#e87b35',
                borderColor: `${sender.tone || '#e87b35'}55`,
                backgroundColor: `${sender.tone || '#e87b35'}1a`,
              }}
              onClick={() => onViewProfile?.(sender)}
            >
              {sender.name}
            </button>
            <span className="msg-role">{sender.role}</span>
            <time className="msg-time">{msg.time}</time>
            {msg.pinned && (
              <span className="msg-pinned-tag">
                <Pin size={12} strokeWidth={1.5} />
                <span>Pinned</span>
              </span>
            )}
            {isTypingFollow && <span className="msg-status-tag">Sent</span>}
          </div>

          {msg.replyTo && (
            <div className="msg-quote">
              <span className="quote-author">{msg.replyTo.author}</span>
              <span className="quote-snippet">{msg.replyTo.text}</span>
            </div>
          )}

          <p className="msg-text">{msg.text}</p>

          {msg.attachment && (
            <button
              type="button"
              className="msg-media-card"
              onMouseMove={handleCardMove}
              onMouseLeave={handleCardLeave}
              onClick={(e) => onOpenLightbox(msg.attachment, e.currentTarget)}
              aria-label={`Inspect ${msg.attachment.title}`}
            >
              <img
                src={msg.attachment.src}
                alt={msg.attachment.title}
                className="msg-media-img"
              />
              <div className="msg-media-caption">
                <span className="media-title">{msg.attachment.title}</span>
                <span className="media-sub">{msg.attachment.caption}</span>
              </div>
            </button>
          )}

          {/* Reactions row (Squash & stretch + Odometer + Single-toggle per user) */}
          <div className="msg-reactions">
            {msg.reactions.map((r) => {
              const isActive = Array.isArray(r.users)
                ? r.users.includes(currentUserId)
                : Boolean(r.active);
              return (
                <button
                  key={r.key}
                  type="button"
                  className={`reaction-pill ${isActive ? 'is-active' : ''} ${
                    poppedKey === r.key ? 'is-popping' : ''
                  }`}
                  onClick={() => handleReact(r.key)}
                  aria-pressed={isActive}
                >
                  <ReactionIcon kind={r.key} />
                  <OdometerNumber value={r.count} className="reaction-count" />
                </button>
              );
            })}

            <div className="reaction-add-wrap">
              <Tooltip label="Add reaction">
                <button
                  type="button"
                  className="reaction-add-btn press-squash"
                  onClick={() => setPickerOpen((v) => !v)}
                  aria-expanded={pickerOpen}
                  aria-label="Add reaction"
                >
                  <Plus size={14} strokeWidth={1.5} />
                </button>
              </Tooltip>

              {pickerOpen && (
                <div className="reaction-popover" role="menu">
                  {REACTION_CHOICES.map(({ key, emoji, label }) => (
                    <button
                      key={key}
                      type="button"
                      className="reaction-choice-btn press-squash"
                      onClick={() => handleReact(key)}
                      aria-label={label}
                      title={label}
                    >
                      <span className="reaction-emoji">{emoji}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Hover action toolbar (Fitts's law 44px hit padding via CSS) */}
        <div className="msg-hover-bar">
          <Tooltip label="Reply (or swipe right)">
            <button
              type="button"
              className="hover-bar-btn press-squash"
              onClick={() => onReply(msg)}
              aria-label="Reply to message"
            >
              <CornerUpLeft size={15} strokeWidth={1.5} />
            </button>
          </Tooltip>
          <Tooltip label={msg.pinned ? 'Unpin message' : 'Pin message'}>
            <button
              type="button"
              className={`hover-bar-btn press-squash ${msg.pinned ? 'is-pinned' : ''}`}
              onClick={handlePinClick}
              aria-label={msg.pinned ? 'Unpin message' : 'Pin message'}
            >
              <Pin size={15} strokeWidth={1.5} />
            </button>
          </Tooltip>
          <Tooltip label="Swipe hint">
            <button
              type="button"
              className="hover-bar-btn press-squash"
              onClick={triggerSignifierHint}
              aria-label="Preview swipe gesture"
            >
              <span className="swipe-dot-glyph" aria-hidden="true" />
            </button>
          </Tooltip>
          {isMe && (
            <Tooltip label="Delete message">
              <button
                type="button"
                className="hover-bar-btn is-danger press-squash"
                onClick={() => onDeleteMessage(msg)}
                aria-label="Delete message"
              >
                <Trash2 size={15} strokeWidth={1.5} />
              </button>
            </Tooltip>
          )}
        </div>
      </div>
    </article>
  );
}

export default function MessageStream({
  channel,
  currentUserId,
  usersMap = {},
  messages,
  loading,
  typingAuthor,
  replyTarget,
  pinBadgeEl,
  onClearReply,
  onSetReply,
  onSendMessage,
  onTypingChange,
  onToggleReaction,
  onTogglePinMessage,
  onDeleteMessage,
  onOpenLightbox,
  onViewProfile,
}) {
  const [draft, setDraft] = useState('');
  const [isLaunching, setIsLaunching] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [stagedAttachment, setStagedAttachment] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [channel.id, messages.length, typingAuthor]);

  useEffect(() => {
    if (replyTarget) {
      inputRef.current?.focus();
    }
  }, [replyTarget]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean && !stagedAttachment) return;

    clearTimeout(typingTimerRef.current);
    onTypingChange?.(false);

    // Anticipation wind-up -> launch (ux-motion #2)
    setIsLaunching(true);
    setTimeout(() => {
      onSendMessage(clean, stagedAttachment);
      setDraft('');
      setStagedAttachment(null);
      setIsLaunching(false);
    }, 95);
  };

  const handleDraftChange = (e) => {
    const val = e.target.value;
    setDraft(val);
    if (!onTypingChange) return;
    if (val.trim().length > 0) {
      onTypingChange(true);
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => onTypingChange(false), 1800);
    } else {
      clearTimeout(typingTimerRef.current);
      onTypingChange(false);
    }
  };

  // Group messages by dateGroup for sticky headers (ui-principles-3 #10)
  const grouped = [];
  let currentGroup = null;
  messages.forEach((m) => {
    if (!currentGroup || currentGroup.date !== m.dateGroup) {
      currentGroup = { date: m.dateGroup, items: [] };
      grouped.push(currentGroup);
    }
    currentGroup.items.push(m);
  });

  return (
    <div className="stream-shell">
      <div className="stream-scroll">
        {loading ? (
          <SkeletonStream />
        ) : (
          <div className="stream-inner">
            {grouped.map((group) => (
              <section key={group.date} className="date-section">
                <div className="sticky-date-header">
                  <span className="sticky-date-pill">{group.date}</span>
                </div>
                <div className="date-messages">
                  {group.items.map((msg) => (
                    <MessageRow
                      key={msg.id}
                      msg={msg}
                      currentUserId={currentUserId}
                      usersMap={usersMap}
                      isTypingFollow={msg.senderId === currentUserId}
                      pinBadgeEl={pinBadgeEl}
                      onReply={onSetReply}
                      onToggleReaction={onToggleReaction}
                      onTogglePinMessage={onTogglePinMessage}
                      onDeleteMessage={onDeleteMessage}
                      onOpenLightbox={onOpenLightbox}
                      onViewProfile={onViewProfile}
                    />
                  ))}
                </div>
              </section>
            ))}

            {typingAuthor && (
              <div className="typing-indicator" aria-live="polite">
                <span className="typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>{typingAuthor} is typing</span>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Composer with Feedforward drop zone & Anticipation send button */}
      <form
        className={`composer-wrap ${isDragOver ? 'is-drag-over' : ''}`}
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) {
            setStagedAttachment(file.name);
          }
        }}
      >
        {replyTarget && (
          <div className="composer-reply-bar">
            <CornerUpLeft size={14} strokeWidth={1.5} />
            <span>
              Replying to <strong>{usersMap[replyTarget.senderId]?.name || 'Member'}</strong>:{' '}
              {replyTarget.text}
            </span>
            <button
              type="button"
              className="icon-btn-xs"
              onClick={onClearReply}
              aria-label="Cancel reply"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}

        {stagedAttachment && (
          <div className="composer-reply-bar">
            <Paperclip size={14} strokeWidth={1.5} />
            <span>Attached: {stagedAttachment}</span>
            <button
              type="button"
              className="icon-btn-xs"
              onClick={() => setStagedAttachment(null)}
              aria-label="Remove attachment"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}

        <div className="composer-box">
          <Tooltip label="Attach studio mockup">
            <button
              type="button"
              className="composer-attach-btn press-squash"
              onClick={() => setStagedAttachment('Studio desk layout.svg')}
              aria-label="Attach demo mockup"
            >
              <Paperclip size={17} strokeWidth={1.5} />
            </button>
          </Tooltip>

          <input
            ref={inputRef}
            type="text"
            className="composer-input"
            value={draft}
            onChange={handleDraftChange}
            placeholder={
              channel.kind === 'dm'
                ? `Message @${channel.name}`
                : `Message #${channel.name}`
            }
          />

          <button
            type="submit"
            className={`composer-send-btn ${isLaunching ? 'is-launching' : ''} ${
              draft.trim() || stagedAttachment ? 'is-ready' : ''
            }`}
            disabled={!draft.trim() && !stagedAttachment}
            aria-label="Send message"
          >
            <ArrowUp size={17} strokeWidth={1.75} />
          </button>
        </div>

        <div className="composer-foot">
          <span className="mono-meta">Swipe right to reply · Drop files to stage</span>
          <span className="mono-meta composer-foot-key">Enter to send</span>
        </div>
      </form>
    </div>
  );
}
