import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Hash,
  Headphones,
  HeadphoneOff,
  LogOut,
  Mic,
  MicOff,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Volume2,
} from 'lucide-react';
import OdometerNumber from './OdometerNumber.jsx';
import { Tooltip } from './Tooltip.jsx';
import { capturePositions, playFlip } from '../utils/motion.js';

export default function Sidebar({
  currentUser,
  usersMap = {},
  activeServer,
  channels,
  activeChannelId,
  activeVoiceId,
  voiceRooms = {},
  userStatus,
  muted,
  deafened,
  reducedMotion,
  isMobileOpen,
  onSelectChannel,
  onToggleVoice,
  onReorderPinned,
  onTogglePinChannel,
  onDeleteChannelPrompt,
  onDeleteDmPrompt,
  onDeleteServerPrompt,
  onOpenNewChannel,
  onOpenInvite,
  onOpenSearch,
  onOpenMyProfile,
  onCycleUserStatus,
  onToggleMuted,
  onToggleDeafened,
  onSignOut,
}) {
  const rowRefs = useRef(new Map());
  const prevRectsRef = useRef(null);
  const [dragState, setDragState] = useState(null);
  const [hoveredRowId, setHoveredRowId] = useState(null);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState(null);
  const serverMenuTimerRef = useRef(null);

  const isHome = !activeServer;
  const textChannels = channels.filter((c) => c.kind === 'text');
  const voiceChannels = channels.filter((c) => c.kind === 'voice');
  const dmChannels = channels.filter((c) => c.kind === 'dm');

  const pinnedText = textChannels.filter((c) => c.pinned);
  const regularText = textChannels.filter((c) => !c.pinned);

  const snapshotLayout = () => {
    prevRectsRef.current = capturePositions(rowRefs.current);
  };

  useLayoutEffect(() => {
    if (prevRectsRef.current) {
      playFlip(prevRectsRef.current, rowRefs.current, reducedMotion);
      prevRectsRef.current = null;
    }
  });

  const startDragPinned = (e, channelId, index) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const rowEl = rowRefs.current.get(channelId);
    if (!rowEl) return;
    rowEl.setPointerCapture(e.pointerId);
    setDragState({
      id: channelId,
      startIndex: index,
      currentIndex: index,
      dy: 0,
      startY: e.clientY,
      rowHeight: rowEl.getBoundingClientRect().height + 2,
    });
  };

  const moveDragPinned = (e, channelId) => {
    if (!dragState || dragState.id !== channelId) return;
    const dy = e.clientY - dragState.startY;
    const offsetSteps = Math.round(dy / dragState.rowHeight);
    const targetIndex = Math.max(
      0,
      Math.min(pinnedText.length - 1, dragState.startIndex + offsetSteps)
    );
    setDragState((prev) => (prev ? { ...prev, dy, currentIndex: targetIndex } : null));
  };

  const endDragPinned = (e, channelId) => {
    if (!dragState || dragState.id !== channelId) return;
    const rowEl = rowRefs.current.get(channelId);
    if (rowEl && rowEl.hasPointerCapture(e.pointerId)) {
      rowEl.releasePointerCapture(e.pointerId);
    }
    const { startIndex, currentIndex } = dragState;
    setDragState(null);
    if (startIndex !== currentIndex) {
      snapshotLayout();
      onReorderPinned(channelId, currentIndex);
    }
  };

  const openChannelRowMenu = (e, ch) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setRowMenu({
      channel: ch,
      x: Math.min(rect.left, 240),
      y: Math.min(rect.bottom + 4, window.innerHeight - 160),
    });
  };

  const renderChannelRow = (ch, idx, isPinnedSection) => {
    const isActive = ch.id === activeChannelId;
    const isDragging = dragState && dragState.id === ch.id;
    const otherId = ch.memberId || ch.dmUsers?.find((id) => id !== currentUser?.id);
    const dmMember = otherId ? usersMap[otherId] : null;
    const displayName = ch.kind === 'dm' && dmMember ? dmMember.name : ch.name;

    return (
      <div
        key={ch.id}
        ref={(el) => {
          if (el) rowRefs.current.set(ch.id, el);
          else rowRefs.current.delete(ch.id);
        }}
        className={`nav-row ${isActive ? 'is-active' : ''} ${isDragging ? 'is-dragging' : ''}`}
        style={
          isDragging
            ? {
                transform: `translate3d(0, ${dragState.dy}px, 0) scale(1.04) rotate(1.5deg)`,
                zIndex: 40,
              }
            : undefined
        }
        onContextMenu={(e) => openChannelRowMenu(e, ch)}
        onMouseEnter={() => setHoveredRowId(ch.id)}
        onMouseLeave={() => setHoveredRowId((cur) => (cur === ch.id ? null : cur))}
        onFocus={() => setHoveredRowId(ch.id)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setHoveredRowId((cur) => (cur === ch.id ? null : cur));
          }
        }}
      >
        {isPinnedSection && (
          <button
            type="button"
            className="drag-grip"
            title="Drag to reorder"
            aria-label={`Reorder ${ch.name}`}
            onPointerDown={(e) => startDragPinned(e, ch.id, idx)}
            onPointerMove={(e) => moveDragPinned(e, ch.id)}
            onPointerUp={(e) => endDragPinned(e, ch.id)}
            onPointerCancel={(e) => endDragPinned(e, ch.id)}
          >
            <span className="grip-dots" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className="nav-row-btn"
          onClick={() => onSelectChannel(ch.id)}
        >
          {ch.kind === 'dm' ? (
            <span className={`presence-dot ${dmMember?.status || 'online'}`} />
          ) : (
            <Hash size={16} strokeWidth={1.5} className="nav-icon" />
          )}
          <span className="nav-label">{displayName}</span>
          {ch.unread > 0 && (
            <span className="unread-pill">
              <OdometerNumber value={ch.unread} />
            </span>
          )}
        </button>

        {hoveredRowId === ch.id && (
          <div className="nav-row-actions">
            {isPinnedSection && (
              <>
                <button
                  type="button"
                  className="row-icon-btn"
                  aria-label={`Move ${ch.name} up`}
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    snapshotLayout();
                    onReorderPinned(ch.id, idx - 1);
                  }}
                >
                  <ArrowUp size={14} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  className="row-icon-btn"
                  aria-label={`Move ${ch.name} down`}
                  disabled={idx === pinnedText.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    snapshotLayout();
                    onReorderPinned(ch.id, idx + 1);
                  }}
                >
                  <ArrowDown size={14} strokeWidth={1.5} />
                </button>
              </>
            )}
            <button
              type="button"
              className="row-icon-btn"
              aria-label={`Options for ${ch.name}`}
              onClick={(e) => openChannelRowMenu(e, ch)}
            >
              <MoreHorizontal size={14} strokeWidth={1.5} />
            </button>
            {ch.kind === 'dm' && onDeleteDmPrompt && (
              <button
                type="button"
                className="row-icon-btn is-danger"
                aria-label={`Delete chat ${displayName}`}
                title="Delete DM"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteDmPrompt(ch);
                }}
              >
                <Trash2 size={13} strokeWidth={1.5} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`sidebar ${isMobileOpen ? 'is-mobile-open' : ''}`}
        aria-label="Channel navigation"
      >
        <div
          className="server-header-wrap"
          onMouseEnter={() => {
            if (!isHome) {
              clearTimeout(serverMenuTimerRef.current);
              setServerMenuOpen(true);
            }
          }}
          onMouseLeave={() => {
            clearTimeout(serverMenuTimerRef.current);
            serverMenuTimerRef.current = setTimeout(() => setServerMenuOpen(false), 140);
          }}
        >
          <button
            type="button"
            className={`server-header-btn ${serverMenuOpen ? 'is-open' : ''}`}
            onClick={() => !isHome && setServerMenuOpen((v) => !v)}
          >
            <span className="server-header-title">
              {isHome ? 'Direct Messages' : activeServer.name}
            </span>
            {!isHome && <ChevronDown size={16} strokeWidth={1.5} className="srv-chevron" />}
          </button>

          {!isHome && serverMenuOpen && (
            <div className="server-dropdown" role="menu">
              <button
                type="button"
                className="context-item"
                onClick={() => {
                  setServerMenuOpen(false);
                  onOpenInvite();
                }}
              >
                <UserPlus size={15} strokeWidth={1.5} />
                <span>Invite people</span>
              </button>
              <button
                type="button"
                className="context-item"
                onClick={() => {
                  setServerMenuOpen(false);
                  onOpenNewChannel();
                }}
              >
                <Plus size={15} strokeWidth={1.5} />
                <span>Create channel</span>
              </button>
              <button
                type="button"
                className="context-item is-danger"
                onClick={() => {
                  setServerMenuOpen(false);
                  onDeleteServerPrompt(activeServer);
                }}
              >
                <Trash2 size={15} strokeWidth={1.5} />
                <span>Delete server</span>
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-search-wrap">
          <button type="button" className="search-trigger" onClick={onOpenSearch}>
            <Search size={15} strokeWidth={1.5} />
            <span>Search</span>
            <kbd className="keycap">Ctrl K</kbd>
          </button>
        </div>

        <div className="sidebar-scroll">
          {isHome ? (
            <div className="nav-section">
              <div className="nav-section-head">
                <span>Direct messages</span>
                <Tooltip label="Invite teammate">
                  <button
                    type="button"
                    className="icon-btn-xs press-squash"
                    onClick={onOpenInvite}
                    aria-label="Invite teammate"
                  >
                    <Plus size={14} strokeWidth={1.5} />
                  </button>
                </Tooltip>
              </div>
              <div className="nav-list">
                {dmChannels.length > 0 ? (
                  dmChannels.map((ch, idx) => renderChannelRow(ch, idx, false))
                ) : (
                  <div className="nav-empty">Pick a server on the left rail</div>
                )}
              </div>
            </div>
          ) : (
            <>
              {pinnedText.length > 0 && (
                <div className="nav-section">
                  <div className="nav-section-head">
                    <span>Pinned channels</span>
                  </div>
                  <div className="nav-list">
                    {pinnedText.map((ch, idx) => renderChannelRow(ch, idx, true))}
                  </div>
                </div>
              )}

              <div className="nav-section">
                <div className="nav-section-head">
                  <span>Text channels</span>
                  <Tooltip label="Create channel">
                    <button
                      type="button"
                      className="icon-btn-xs press-squash"
                      onClick={onOpenNewChannel}
                      aria-label="Create channel"
                    >
                      <Plus size={14} strokeWidth={1.5} />
                    </button>
                  </Tooltip>
                </div>
                <div className="nav-list">
                  {regularText.map((ch, idx) => renderChannelRow(ch, idx, false))}
                </div>
              </div>

              {voiceChannels.length > 0 && (
                <div className="nav-section">
                  <div className="nav-section-head">
                    <span>Voice channels</span>
                  </div>
                  <div className="nav-list">
                    {voiceChannels.map((vc) => {
                      const joined = activeVoiceId === vc.id;
                      const peers = voiceRooms[vc.id] || [];
                      return (
                        <div key={vc.id} className="voice-block">
                          <button
                            type="button"
                            className={`nav-row voice-row ${joined ? 'is-active' : ''}`}
                            onClick={() => onToggleVoice(vc.id)}
                          >
                            <Volume2 size={16} strokeWidth={1.5} className="nav-icon" />
                            <span className="nav-label">{vc.name}</span>
                            {joined && <span className="voice-live-tag">Connected</span>}
                          </button>
                          {peers.length > 0 && (
                            <div className="voice-speakers">
                              {peers.map((peer) => {
                                const m = usersMap[peer.userId];
                                if (!m) return null;
                                return (
                                  <div key={peer.socketId} className="voice-speaker-row">
                                    <span
                                      className="voice-mini-avatar"
                                      style={{ borderColor: m.tone || '#e87b35' }}
                                    >
                                      {m.initials}
                                    </span>
                                    <span>{m.name}</span>
                                    {peer.muted && (
                                      <MicOff size={12} strokeWidth={1.5} className="voice-muted-icon" />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom User Dock */}
        <div className="user-dock">
          <button
            type="button"
            className="user-dock-profile press-squash"
            onClick={() => (onOpenMyProfile ? onOpenMyProfile() : onCycleUserStatus())}
            title="Click to open your profile & customize avatar"
          >
            <div className="dock-avatar" style={{ borderColor: currentUser?.tone || '#e87b35' }}>
              <span>{currentUser?.avatarIcon || currentUser?.initials || 'CH'}</span>
              <span className={`avatar-status ${userStatus}`} />
            </div>
            <div className="dock-meta">
              <span className="dock-name" style={{ color: currentUser?.tone || undefined }}>
                {currentUser?.name || 'Member'}
              </span>
              <span className="dock-status">{userStatus}</span>
            </div>
          </button>

          <div className="dock-controls">
            <Tooltip label={muted ? 'Unmute' : 'Mute'}>
              <button
                type="button"
                className={`dock-icon-btn press-squash ${muted ? 'is-muted' : ''}`}
                onClick={onToggleMuted}
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {muted ? <MicOff size={16} strokeWidth={1.5} /> : <Mic size={16} strokeWidth={1.5} />}
              </button>
            </Tooltip>

            <Tooltip label={deafened ? 'Undeafen' : 'Deafen'}>
              <button
                type="button"
                className={`dock-icon-btn press-squash ${deafened ? 'is-muted' : ''}`}
                onClick={onToggleDeafened}
                aria-label={deafened ? 'Undeafen audio' : 'Deafen audio'}
              >
                {deafened ? (
                  <HeadphoneOff size={16} strokeWidth={1.5} />
                ) : (
                  <Headphones size={16} strokeWidth={1.5} />
                )}
              </button>
            </Tooltip>

            {onSignOut && (
              <Tooltip label="Log out">
                <button
                  type="button"
                  className="dock-icon-btn press-squash"
                  onClick={onSignOut}
                  aria-label="Log out"
                >
                  <LogOut size={16} strokeWidth={1.5} />
                </button>
              </Tooltip>
            )}
          </div>
        </div>
      </aside>

      {rowMenu && (
        <div className="menu-backdrop-passthrough" onClick={() => setRowMenu(null)}>
          <div
            className="context-menu"
            style={{
              left: `${rowMenu.x}px`,
              top: `${rowMenu.y}px`,
              transformOrigin: 'top left',
            }}
            onClick={(e) => e.stopPropagation()}
            role="menu"
          >
            {rowMenu.channel.kind === 'text' && (
              <button
                type="button"
                className="context-item"
                onClick={() => {
                  snapshotLayout();
                  onTogglePinChannel(rowMenu.channel.id);
                  setRowMenu(null);
                }}
              >
                <Pin size={15} strokeWidth={1.5} />
                <span>{rowMenu.channel.pinned ? 'Unpin channel' : 'Pin channel'}</span>
              </button>
            )}
            {rowMenu.channel.kind === 'text' && (
              <button
                type="button"
                className="context-item is-danger"
                onClick={() => {
                  const target = rowMenu.channel;
                  setRowMenu(null);
                  onDeleteChannelPrompt(target);
                }}
              >
                <Trash2 size={15} strokeWidth={1.5} />
                <span>Delete #{rowMenu.channel.name}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
