import React, { useEffect, useState } from 'react';
import { Check, MessageSquare, UserMinus, UserPlus, X } from 'lucide-react';
import { PROFILE_COLORS, PROFILE_ICONS } from '../data/customization.js';

export default function ProfileModal({
  user,
  currentUserId,
  friendships = [],
  onClose,
  onSaveProfile,
  onStartDm,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
}) {
  const isMe = Boolean(user && user.id === currentUserId);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [tone, setTone] = useState('#e87b35');
  const [avatarIcon, setAvatarIcon] = useState('');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setTone(user.tone || '#e87b35');
      setAvatarIcon(user.avatarIcon || '');
      setBio(user.bio || '');
      setEditing(false);
    }
  }, [user]);

  if (!user) return null;

  const relation = friendships.find(
    (f) =>
      (f.requesterId === currentUserId && f.addresseeId === user.id) ||
      (f.requesterId === user.id && f.addresseeId === currentUserId)
  );

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSaveProfile({ name, tone, avatarIcon, bio });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-scrim" onClick={onClose} role="dialog" aria-modal="true" aria-label="User Profile">
      <div className="modal-card profile-modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          className="profile-banner"
          style={{
            background: `linear-gradient(135deg, ${user.tone || '#e87b35'}55, ${user.tone || '#e87b35'}18)`,
            borderBottomColor: user.tone || '#e87b35',
          }}
        >
          <button type="button" className="icon-btn-sm profile-close-btn" onClick={onClose} aria-label="Close profile">
            <X size={16} strokeWidth={1.5} />
          </button>
          <div className="profile-big-avatar" style={{ borderColor: user.tone || '#e87b35' }}>
            <span>{user.avatarIcon || user.initials || 'CH'}</span>
            <span className={`avatar-status ${user.status || 'online'}`} />
          </div>
        </div>

        <div className="profile-body">
          {!editing ? (
            <>
              <div className="profile-head-row">
                <div>
                  <h3 className="profile-name" style={{ color: user.tone || 'var(--ink-primary)' }}>
                    {user.name}
                  </h3>
                  <div className="mono-meta">
                    {user.isGuest ? 'Quick Guest' : user.role || 'Member'} · {user.status || 'online'}
                  </div>
                </div>
                {isMe && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setEditing(true)}
                  >
                    Edit profile
                  </button>
                )}
              </div>

              <div className="profile-bio-box">
                <div className="profile-section-label">About</div>
                <p className="profile-bio-text">
                  {user.bio ? user.bio : 'No bio added yet.'}
                </p>
              </div>

              {!isMe && (
                <div className="profile-actions-row">
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      onStartDm(user);
                      onClose();
                    }}
                  >
                    <MessageSquare size={15} strokeWidth={1.5} />
                    <span>Message</span>
                  </button>

                  {!relation && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => onSendFriendRequest(user.id)}
                    >
                      <UserPlus size={15} strokeWidth={1.5} />
                      <span>Add Friend</span>
                    </button>
                  )}

                  {relation?.status === 'pending' && relation.requesterId === currentUserId && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => onRespondFriendRequest(relation.id, 'decline')}
                    >
                      <X size={15} strokeWidth={1.5} />
                      <span>Cancel Request</span>
                    </button>
                  )}

                  {relation?.status === 'pending' && relation.addresseeId === currentUserId && (
                    <>
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => onRespondFriendRequest(relation.id, 'accept')}
                      >
                        <Check size={15} strokeWidth={1.5} />
                        <span>Accept Friend</span>
                      </button>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => onRespondFriendRequest(relation.id, 'decline')}
                      >
                        <span>Decline</span>
                      </button>
                    </>
                  )}

                  {relation?.status === 'accepted' && (
                    <button
                      type="button"
                      className="secondary-btn is-danger-btn"
                      onClick={() => onRemoveFriend(user.id)}
                    >
                      <UserMinus size={15} strokeWidth={1.5} />
                      <span>Remove Friend</span>
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSave} className="modal-form">
              <label className="field-group">
                <span className="field-label">Display name</span>
                <input
                  type="text"
                  className="field-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  required
                />
              </label>

              <div className="field-group">
                <span className="field-label">Profile color</span>
                <div className="swatch-row wrap">
                  {PROFILE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`swatch ${tone === hex ? 'is-selected' : ''}`}
                      style={{ backgroundColor: hex }}
                      onClick={() => setTone(hex)}
                    />
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Profile icon</span>
                <div className="icon-pick-row">
                  {PROFILE_ICONS.map((ic, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`icon-pick-btn ${avatarIcon === ic ? 'is-selected' : ''}`}
                      onClick={() => setAvatarIcon(ic)}
                    >
                      {ic || user.initials}
                    </button>
                  ))}
                </div>
              </div>

              <label className="field-group">
                <span className="field-label">Bio (up to 180 characters)</span>
                <textarea
                  className="field-textarea"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={180}
                  rows={3}
                  placeholder="Tell people a bit about yourself..."
                />
              </label>

              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={busy}>
                  {busy ? 'Saving...' : 'Save profile'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
