import React from 'react';
import { Check, MessageSquare, Trash2, UserMinus, UserPlus, X } from 'lucide-react';

/**
 * Right Member List synced with live usersMap + Friend Requests & Profile Viewer.
 */
export default function MemberList({
  usersMap = {},
  memberIds,
  currentUserId,
  friendships = [],
  onStartDm,
  onViewProfile,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onDeleteUserPrompt,
}) {
  const keys = memberIds && memberIds.length > 0 ? memberIds : Object.keys(usersMap);
  const members = keys.map((id) => usersMap[id]).filter(Boolean);

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.addresseeId === currentUserId
  );
  const friendIds = new Set(
    friendships
      .filter((f) => f.status === 'accepted')
      .map((f) => (f.requesterId === currentUserId ? f.addresseeId : f.requesterId))
  );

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
          const isFriend = friendIds.has(m.id);
          const pendingReq = friendships.find(
            (f) =>
              f.status === 'pending' &&
              ((f.requesterId === currentUserId && f.addresseeId === m.id) ||
                (f.requesterId === m.id && f.addresseeId === currentUserId))
          );

          return (
            <div key={m.id} className={`member-row ${isOffline ? 'is-offline' : ''}`}>
              <button
                type="button"
                className="member-avatar"
                style={{ borderColor: m.tone || '#e87b35' }}
                onClick={() => onViewProfile?.(m)}
                title={`View ${m.name}'s profile`}
              >
                <span>{m.avatarIcon || m.initials}</span>
                <span className={`avatar-status ${m.status || 'online'}`} />
              </button>

              <button
                type="button"
                className="member-meta member-meta-btn"
                onClick={() => onViewProfile?.(m)}
              >
                <div className="member-name-row">
                  <span className="member-name" style={{ color: m.tone || undefined }}>
                    {m.name}
                  </span>
                  {m.isGuest && <span className="guest-tag">Guest</span>}
                  {isFriend && <span className="friend-tag">Friend</span>}
                </div>
                <div className="member-activity">{m.bio || m.activity || m.role || 'Member'}</div>
              </button>

              {!isMe && (
                <div className="member-row-actions">
                  {onStartDm && (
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
                  {isFriend ? (
                    <button
                      type="button"
                      className="member-delete-btn is-danger-icon"
                      onClick={() => onRemoveFriend?.(m.id)}
                      aria-label={`Remove friend ${m.name}`}
                      title="Remove friend"
                    >
                      <UserMinus size={14} strokeWidth={1.5} />
                    </button>
                  ) : !pendingReq ? (
                    <button
                      type="button"
                      className="member-delete-btn"
                      onClick={() => onSendFriendRequest?.(m.id)}
                      aria-label={`Add friend ${m.name}`}
                      title="Add friend"
                    >
                      <UserPlus size={14} strokeWidth={1.5} />
                    </button>
                  ) : null}
                </div>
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
      {incomingRequests.length > 0 && (
        <div className="member-group">
          <div className="member-group-label">Friend requests — {incomingRequests.length}</div>
          {incomingRequests.map((req) => {
            const sender = usersMap[req.requesterId];
            if (!sender) return null;
            return (
              <div key={req.id} className="friend-req-card">
                <span className="friend-req-name" style={{ color: sender.tone }}>
                  {sender.avatarIcon ? `${sender.avatarIcon} ` : ''}
                  {sender.name}
                </span>
                <div className="friend-req-btns">
                  <button
                    type="button"
                    className="req-accept-btn"
                    onClick={() => onRespondFriendRequest?.(req.id, 'accept')}
                    aria-label="Accept friend request"
                  >
                    <Check size={13} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="req-decline-btn"
                    onClick={() => onRespondFriendRequest?.(req.id, 'decline')}
                    aria-label="Decline friend request"
                  >
                    <X size={13} strokeWidth={2} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {renderGroup('Online', online, false)}
      {renderGroup('Offline', offline, true)}
    </aside>
  );
}
