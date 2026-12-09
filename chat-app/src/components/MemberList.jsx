import React from 'react';
import { MessageSquare, Trash2 } from 'lucide-react';

/**
 * Simple Discord-style right Member List synced with live usersMap.
 * Includes hover delete button (Poka-yoke confirm), DM button, and Guest badge.
 */
export default function MemberList({
  usersMap = {},
  memberIds,
  currentUserId,
  onStartDm,
  onDeleteUserPrompt,
}) {
  const keys = memberIds && memberIds.length > 0 ? memberIds : Object.keys(usersMap);
  const members = keys.map((id) => usersMap[id]).filter(Boolean);

  const online = members.filter((m) => m.status !== 'offline');
  const offline = members.filter((m) => m.status === 'offline');

  const renderGroup = (label, list, isOffline = false) => {
    if (list.length === 0) return null;
    return (
      <div className="member-group">
        <div className="member-group-label">
          {label} — {list.length}
        </div>
        {list.map((m) => {
          const isMe = m.id === currentUserId;
          return (
            <div key={m.id} className={`member-row ${isOffline ? 'is-offline' : ''}`}>
              <div className="member-avatar" style={{ borderColor: m.tone || '#e87b35' }}>
                <span>{m.initials}</span>
                <span className={`avatar-status ${m.status || 'online'}`} />
              </div>
              <div className="member-meta">
                <div className="member-name-row">
                  <span className="member-name">{m.name}</span>
                  {m.isGuest && <span className="guest-tag">Guest</span>}
                </div>
                <div className="member-activity">{m.activity || m.role || 'Member'}</div>
              </div>
              {onStartDm && !isMe && (
                <button
                  type="button"
                  className="member-delete-btn"
                  onClick={() => onStartDm(m)}
                  aria-label={`Message ${m.name}`}
                  title={`Message ${m.name}`}
                >
                  <MessageSquare size={14} strokeWidth={1.5} />
                </button>
              )}
              {onDeleteUserPrompt && isMe && (
                <button
                  type="button"
                  className="member-delete-btn"
                  onClick={() => onDeleteUserPrompt(m)}
                  aria-label="Delete my account"
                  title="Delete my account"
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <aside className="member-drawer" aria-label="Server members">
      {renderGroup('Online', online, false)}
      {renderGroup('Offline', offline, true)}
    </aside>
  );
}
