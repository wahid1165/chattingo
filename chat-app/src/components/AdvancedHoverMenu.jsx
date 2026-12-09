import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Download,
  FileSearch,
  FileText,
  Hash,
  LogOut,
  Moon,
  Pin,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
  UserPlus,
} from 'lucide-react';
import { LOBBY_THEMES } from '../data/customization.js';
import { isPointInTriangle } from '../utils/motion.js';

/**
 * Hover-triggered Advanced Options Dropdown Menu.
 * Hides secondary/advanced tools off the main canvas until the user hovers over "Options".
 * Uses menu-aim safePolygon (ui-principles #7), origin awareness (ux-motion #11),
 * labor illusion summary (ui-principles-3 #4), and shape-morphing export (ui-principles #11).
 */
export default function AdvancedHoverMenu({
  channel,
  server,
  usersMap = {},
  messages,
  theme,
  lobbyTheme,
  reducedMotion,
  compactMode,
  dbMode,
  onToggleTheme,
  onSelectLobbyTheme,
  onToggleReducedMotion,
  onToggleCompactMode,
  onOpenProfile,
  onOpenSheet,
  onOpenNewChannel,
  onOpenInvite,
  onDeleteChannel,
  onDeleteDm,
  onDeleteServer,
  onDeleteAccount,
  onSignOut,
  onToast,
}) {
  const [open, setOpen] = useState(false);
  const [activeSub, setActiveSub] = useState(null); // 'pinned' | 'tools' | 'prefs' | 'manage'

  const wrapRef = useRef(null);
  const closeTimerRef = useRef(null);
  const aimTimerRef = useRef(null);
  const openedAtRef = useRef(0);
  const subOpenedAtRef = useRef(0);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const submenuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocPointer = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setActiveSub(null);
      }
    };
    document.addEventListener('pointerdown', onDocPointer);
    return () => document.removeEventListener('pointerdown', onDocPointer);
  }, [open]);

  // Labor illusion state
  const [summaryPhase, setSummaryPhase] = useState('idle');
  const [summaryStep, setSummaryStep] = useState('');
  const [summaryLines, setSummaryLines] = useState([]);

  // Shape morphing export state
  const [exportState, setExportState] = useState('idle');

  const pinnedMessages = messages.filter((m) => m.pinned);

  const openMenu = () => {
    clearTimeout(closeTimerRef.current);
    if (!open) openedAtRef.current = Date.now();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
      setActiveSub(null);
    }, 150);
  };

  const handleMouseMove = (e) => {
    const prev = lastPointerRef.current;
    const curr = { x: e.clientX, y: e.clientY };
    lastPointerRef.current = curr;

    if (!activeSub || !submenuRef.current) return;
    const r = submenuRef.current.getBoundingClientRect();
    // Submenu opens to the LEFT of the right-aligned dropdown
    const nearTop = { x: r.right, y: r.top };
    const nearBottom = { x: r.right, y: r.bottom };

    if (isPointInTriangle(curr, prev, nearTop, nearBottom)) {
      clearTimeout(aimTimerRef.current);
      aimTimerRef.current = setTimeout(() => setActiveSub(null), 300);
    }
  };

  const handleItemEnter = (subId) => {
    const curr = lastPointerRef.current;
    if (activeSub && activeSub !== subId && submenuRef.current) {
      const r = submenuRef.current.getBoundingClientRect();
      const insideSafe = isPointInTriangle(
        curr,
        { x: curr.x + 16, y: curr.y },
        { x: r.right, y: r.top },
        { x: r.right, y: r.bottom }
      );
      if (insideSafe) {
        clearTimeout(aimTimerRef.current);
        aimTimerRef.current = setTimeout(() => setActiveSub(subId), 300);
        return;
      }
    }
    clearTimeout(aimTimerRef.current);
    if (activeSub !== subId) subOpenedAtRef.current = Date.now();
    setActiveSub(subId);
  };

  const toggleSubOnClick = (subId) => {
    if (activeSub === subId && Date.now() - subOpenedAtRef.current < 260) {
      return;
    }
    setActiveSub((cur) => {
      const next = cur === subId ? null : subId;
      if (next) subOpenedAtRef.current = Date.now();
      return next;
    });
  };

  const runSummary = () => {
    if (summaryPhase === 'working') return;
    setSummaryPhase('working');
    setSummaryStep(`Scanning ${messages.length} messages`);
    setTimeout(() => setSummaryStep('Grouping key decisions'), 750);
    setTimeout(() => {
      const authors = [
        ...new Set(messages.map((m) => usersMap[m.senderId]?.name).filter(Boolean)),
      ];
      setSummaryLines([
        `${messages.length} messages (${authors.join(', ') || 'team'})`,
        `${pinnedMessages.length} pinned · Latest: ${messages[messages.length - 1]?.text || 'No updates'}`,
      ]);
      setSummaryPhase('done');
    }, 1500);
  };

  const handleExport = () => {
    if (exportState !== 'idle') return;
    setExportState('morphing');
    setTimeout(() => {
      setExportState('done');
      onToast({
        title: `Exported #${channel.name}`,
        detail: `${messages.length} messages saved as Markdown`,
        tone: 'positive',
      });
      setTimeout(() => setExportState('idle'), 1800);
    }, 1100);
  };

  return (
    <div
      ref={wrapRef}
      className="hover-menu-wrap"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
      onMouseMove={handleMouseMove}
    >
      <button
        type="button"
        className={`options-hover-trigger press-squash ${open ? 'is-open' : ''}`}
        onClick={() => {
          if (open && Date.now() - openedAtRef.current < 260) return;
          setOpen((v) => {
            if (!v) openedAtRef.current = Date.now();
            return !v;
          });
        }}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <SlidersHorizontal size={15} strokeWidth={1.5} />
        <span>Options</span>
        <ChevronDown size={14} strokeWidth={1.5} className="opt-chevron" />
      </button>

      {open && (
        <div className="hover-dropdown" role="menu" aria-label="Advanced options">
          <div className="dropdown-caption">Hover an item for options</div>

          {/* 1. Pinned messages */}
          <div
            className={`dropdown-row ${activeSub === 'pinned' ? 'is-active' : ''}`}
            onMouseEnter={() => handleItemEnter('pinned')}
            onClick={() => toggleSubOnClick('pinned')}
          >
            <Pin size={15} strokeWidth={1.5} />
            <span>Pinned messages</span>
            <span className="mono-meta">{pinnedMessages.length}</span>
            <ChevronRight size={14} strokeWidth={1.5} className="row-arrow" />

            {activeSub === 'pinned' && (
              <div
                ref={submenuRef}
                className="hover-submenu wide"
                role="menu"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="submenu-head">Pinned in #{channel.name}</div>
                {pinnedMessages.length > 0 ? (
                  pinnedMessages.map((pm) => (
                    <div key={pm.id} className="submenu-pin-card">
                      <div className="submenu-pin-meta">
                        <span>{usersMap[pm.senderId]?.name || 'Member'}</span>
                        <span className="mono-meta">{pm.time}</span>
                      </div>
                      <p>{pm.text}</p>
                    </div>
                  ))
                ) : (
                  <div className="submenu-empty">No pinned messages yet</div>
                )}
              </div>
            )}
          </div>

          {/* 2. Thread tools (Summarize + Export) */}
          <div
            className={`dropdown-row ${activeSub === 'tools' ? 'is-active' : ''}`}
            onMouseEnter={() => handleItemEnter('tools')}
            onClick={() => toggleSubOnClick('tools')}
          >
            <FileText size={15} strokeWidth={1.5} />
            <span>Thread tools</span>
            <ChevronRight size={14} strokeWidth={1.5} className="row-arrow" />

            {activeSub === 'tools' && (
              <div
                ref={submenuRef}
                className="hover-submenu wide"
                role="menu"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="submenu-head">Thread actions</div>

                <button
                  type="button"
                  className="submenu-btn"
                  onClick={runSummary}
                  disabled={summaryPhase === 'working'}
                >
                  <FileSearch size={15} strokeWidth={1.5} />
                  <span>{summaryPhase === 'working' ? summaryStep : 'Summarize thread'}</span>
                </button>

                {summaryPhase === 'done' && (
                  <div className="submenu-summary">
                    {summaryLines.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                )}

                <div className="morph-btn-wrap">
                  <button
                    type="button"
                    className={`morph-btn is-${exportState}`}
                    aria-busy={exportState === 'morphing'}
                    onClick={handleExport}
                  >
                    {exportState === 'idle' && (
                      <span className="morph-content">
                        <Download size={14} strokeWidth={1.5} />
                        <span>Export transcript</span>
                      </span>
                    )}
                    {exportState === 'morphing' && <span className="morph-spinner" />}
                    {exportState === 'done' && (
                      <span className="morph-content">
                        <svg className="morph-check-svg" viewBox="0 0 20 20" width="15" height="15">
                          <path
                            d="M4.5 10.5L8.2 14.2L15.5 6.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>Exported</span>
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. Appearance & Motion */}
          <div
            className={`dropdown-row ${activeSub === 'prefs' ? 'is-active' : ''}`}
            onMouseEnter={() => handleItemEnter('prefs')}
            onClick={() => toggleSubOnClick('prefs')}
          >
            <Activity size={15} strokeWidth={1.5} />
            <span>Appearance & motion</span>
            <ChevronRight size={14} strokeWidth={1.5} className="row-arrow" />

            {activeSub === 'prefs' && (
              <div
                ref={submenuRef}
                className="hover-submenu"
                role="menu"
                onClick={(e) => e.stopPropagation()}
              >
                <button type="button" className="submenu-btn" onClick={onToggleTheme}>
                  {theme === 'dark' ? <Sun size={15} strokeWidth={1.5} /> : <Moon size={15} strokeWidth={1.5} />}
                  <span>{theme === 'dark' ? 'Switch to light paper' : 'Switch to dark studio'}</span>
                </button>

                <button type="button" className="submenu-btn" onClick={onToggleReducedMotion}>
                  <Activity size={15} strokeWidth={1.5} />
                  <span>Reduced motion: {reducedMotion ? 'On' : 'Off'}</span>
                </button>

                <button type="button" className="submenu-btn" onClick={onToggleCompactMode}>
                  <SlidersHorizontal size={15} strokeWidth={1.5} />
                  <span>Compact messages: {compactMode ? 'On' : 'Off'}</span>
                </button>

                {onOpenProfile && (
                  <button
                    type="button"
                    className="submenu-btn"
                    onClick={() => {
                      setOpen(false);
                      onOpenProfile();
                    }}
                  >
                    <User size={15} strokeWidth={1.5} />
                    <span>Edit profile & icon</span>
                  </button>
                )}

                <div className="submenu-head" style={{ marginTop: 4 }}>
                  Lobby background theme · saved per user
                </div>
                <div className="lobby-swatch-row">
                  {LOBBY_THEMES.map((lt) => (
                    <button
                      key={lt.id}
                      type="button"
                      className={`lobby-theme-pill ${lobbyTheme === lt.id ? 'is-active' : ''}`}
                      onClick={() => onSelectLobbyTheme?.(lt.id)}
                      title={lt.label}
                    >
                      <span className="lobby-swatch-dot" style={{ background: lt.swatch }} />
                      <span>{lt.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="submenu-btn"
                  onClick={() => {
                    setOpen(false);
                    onOpenSheet();
                  }}
                >
                  <SlidersHorizontal size={15} strokeWidth={1.5} />
                  <span>Open quick sheet</span>
                </button>

                <div className="submenu-head" style={{ marginTop: 4 }}>
                  Storage: {dbMode === 'postgres' ? 'Neon PostgreSQL' : 'Local disk (JSON)'}
                </div>
              </div>
            )}
          </div>

          {/* 4. Server & Channel Management */}
          {server && (
            <div
              className={`dropdown-row ${activeSub === 'manage' ? 'is-active' : ''}`}
              onMouseEnter={() => handleItemEnter('manage')}
              onClick={() => toggleSubOnClick('manage')}
            >
              <Hash size={15} strokeWidth={1.5} />
              <span>Server & channel</span>
              <ChevronRight size={14} strokeWidth={1.5} className="row-arrow" />

              {activeSub === 'manage' && (
                <div
                  ref={submenuRef}
                  className="hover-submenu"
                  role="menu"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="submenu-btn"
                    onClick={() => {
                      setOpen(false);
                      onOpenNewChannel();
                    }}
                  >
                    <Hash size={15} strokeWidth={1.5} />
                    <span>Create channel</span>
                  </button>

                  <button
                    type="button"
                    className="submenu-btn"
                    onClick={() => {
                      setOpen(false);
                      onOpenInvite();
                    }}
                  >
                    <UserPlus size={15} strokeWidth={1.5} />
                    <span>Invite people</span>
                  </button>

                  {channel.kind === 'text' && (
                    <button
                      type="button"
                      className="submenu-btn is-danger"
                      onClick={() => {
                        setOpen(false);
                        onDeleteChannel(channel);
                      }}
                    >
                      <Trash2 size={15} strokeWidth={1.5} />
                      <span>Delete #{channel.name}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="submenu-btn is-danger"
                    onClick={() => {
                      setOpen(false);
                      onDeleteServer(server);
                    }}
                  >
                    <Trash2 size={15} strokeWidth={1.5} />
                    <span>Delete {server.name}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {channel?.kind === 'dm' && onDeleteDm && (
            <button
              type="button"
              className="dropdown-row is-danger"
              onMouseEnter={() => setActiveSub(null)}
              onClick={() => {
                setOpen(false);
                onDeleteDm(channel);
              }}
            >
              <Trash2 size={15} strokeWidth={1.5} />
              <span>Delete this DM chat</span>
            </button>
          )}

          {onDeleteAccount && (
            <button
              type="button"
              className="dropdown-row is-danger"
              onMouseEnter={() => setActiveSub(null)}
              onClick={() => {
                setOpen(false);
                onDeleteAccount();
              }}
            >
              <Trash2 size={15} strokeWidth={1.5} />
              <span>Delete my account</span>
            </button>
          )}

          {onSignOut && (
            <button
              type="button"
              className="dropdown-row is-danger"
              onMouseEnter={() => setActiveSub(null)}
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
            >
              <LogOut size={15} strokeWidth={1.5} />
              <span>Log out</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
