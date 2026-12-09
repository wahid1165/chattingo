import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, MessageSquare, UserMinus, UserPlus, X } from 'lucide-react-native';
import { PROFILE_COLORS, PROFILE_ICONS } from '../theme';

export default function ProfileModal({
  visible,
  user,
  currentUserId,
  friendships = [],
  insets,
  colors,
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
    if (user && visible) {
      setName(user.name || '');
      setTone(user.tone || '#e87b35');
      setAvatarIcon(user.avatarIcon || '');
      setBio(user.bio || '');
      setEditing(false);
    }
  }, [user, visible]);

  if (!user) return null;

  const relation = friendships.find(
    (f) =>
      (f.requesterId === currentUserId && f.addresseeId === user.id) ||
      (f.requesterId === user.id && f.addresseeId === currentUserId)
  );

  const handleSave = async () => {
    setBusy(true);
    try {
      await onSaveProfile({ name, tone, avatarIcon, bio });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          {
            backgroundColor: colors.scrim,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
          ]}
        >
          {/* Banner with User Tone */}
          <View
            style={[
              styles.banner,
              {
                backgroundColor: `${user.tone || colors.accent}33`,
                borderBottomColor: user.tone || colors.accent,
              },
            ]}
          >
            <Pressable
              onPress={onClose}
              android_ripple={null}
              style={[styles.closeBtn, { backgroundColor: 'rgba(18,17,15,0.62)' }]}
              hitSlop={8}
            >
              <X size={17} color="#efe9de" />
            </Pressable>

            <View
              style={[
                styles.bigAvatar,
                {
                  backgroundColor: colors.bgCard,
                  borderColor: user.tone || colors.accent,
                },
              ]}
            >
              <Text
                style={[
                  styles.bigAvatarText,
                  { color: colors.inkPrimary, fontSize: user.avatarIcon ? 26 : 20 },
                ]}
              >
                {user.avatarIcon || user.initials || 'CH'}
              </Text>
            </View>
          </View>

          <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
            {!editing ? (
              <View style={styles.sectionStack}>
                <View style={styles.nameRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.nameTitle, { color: user.tone || colors.inkPrimary }]}>
                      {user.name}
                    </Text>
                    <Text style={[styles.subMeta, { color: colors.inkMuted }]}>
                      {user.isGuest ? 'Quick Guest' : user.role || 'Member'} · {user.status || 'online'}
                    </Text>
                  </View>
                  {isMe && (
                    <Pressable
                      onPress={() => setEditing(true)}
                      android_ripple={null}
                      style={[styles.editBtn, { backgroundColor: colors.bgRaised, borderColor: colors.hairlineStrong }]}
                    >
                      <Text style={[styles.editBtnText, { color: colors.inkPrimary }]}>Edit</Text>
                    </Pressable>
                  )}
                </View>

                <View
                  style={[
                    styles.bioBox,
                    { backgroundColor: colors.bgBase, borderColor: colors.hairline },
                  ]}
                >
                  <Text style={[styles.bioLabel, { color: colors.inkMuted }]}>ABOUT</Text>
                  <Text style={[styles.bioText, { color: colors.inkSecondary }]}>
                    {user.bio ? user.bio : 'No bio added yet.'}
                  </Text>
                </View>

                {!isMe && (
                  <View style={styles.actionsWrap}>
                    <Pressable
                      onPress={() => {
                        onClose();
                        onStartDm(user);
                      }}
                      android_ripple={null}
                      style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
                    >
                      <MessageSquare size={15} color={colors.accentInk} />
                      <Text style={[styles.primaryBtnText, { color: colors.accentInk }]}>
                        Message
                      </Text>
                    </Pressable>

                    {!relation && (
                      <Pressable
                        onPress={() => onSendFriendRequest(user.id)}
                        android_ripple={null}
                        style={[
                          styles.secBtn,
                          { backgroundColor: colors.bgRaised, borderColor: colors.hairlineStrong },
                        ]}
                      >
                        <UserPlus size={15} color={colors.inkPrimary} />
                        <Text style={[styles.secBtnText, { color: colors.inkPrimary }]}>
                          Add Friend
                        </Text>
                      </Pressable>
                    )}

                    {relation?.status === 'pending' && relation.requesterId === currentUserId && (
                      <Pressable
                        onPress={() => onRespondFriendRequest(relation.id, 'decline')}
                        android_ripple={null}
                        style={[
                          styles.secBtn,
                          { backgroundColor: colors.bgRaised, borderColor: colors.hairlineStrong },
                        ]}
                      >
                        <X size={15} color={colors.inkSecondary} />
                        <Text style={[styles.secBtnText, { color: colors.inkSecondary }]}>
                          Cancel Request
                        </Text>
                      </Pressable>
                    )}

                    {relation?.status === 'pending' && relation.addresseeId === currentUserId && (
                      <>
                        <Pressable
                          onPress={() => onRespondFriendRequest(relation.id, 'accept')}
                          android_ripple={null}
                          style={[styles.primaryBtn, { backgroundColor: colors.positive }]}
                        >
                          <Check size={15} color="#12110f" />
                          <Text style={[styles.primaryBtnText, { color: '#12110f' }]}>Accept</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => onRespondFriendRequest(relation.id, 'decline')}
                          android_ripple={null}
                          style={[
                            styles.secBtn,
                            { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                          ]}
                        >
                          <Text style={[styles.secBtnText, { color: colors.negative }]}>
                            Decline
                          </Text>
                        </Pressable>
                      </>
                    )}

                    {relation?.status === 'accepted' && (
                      <Pressable
                        onPress={() => onRemoveFriend(user.id)}
                        android_ripple={null}
                        style={[
                          styles.secBtn,
                          { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                        ]}
                      >
                        <UserMinus size={15} color={colors.negative} />
                        <Text style={[styles.secBtnText, { color: colors.negative }]}>
                          Remove Friend
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.sectionStack}>
                <Text style={[styles.bioLabel, { color: colors.inkMuted }]}>DISPLAY NAME</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.bgBase,
                      borderColor: colors.hairlineStrong,
                      color: colors.inkPrimary,
                    },
                  ]}
                  value={name}
                  onChangeText={setName}
                  maxLength={40}
                  placeholder="Your display name"
                  placeholderTextColor={colors.inkMuted}
                />

                <Text style={[styles.bioLabel, { color: colors.inkMuted }]}>PROFILE COLOR</Text>
                <View style={styles.swatchWrap}>
                  {PROFILE_COLORS.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => setTone(hex)}
                      android_ripple={null}
                      style={[
                        styles.swatch,
                        { backgroundColor: hex },
                        tone === hex && { borderWidth: 2.5, borderColor: colors.inkPrimary },
                      ]}
                    />
                  ))}
                </View>

                <Text style={[styles.bioLabel, { color: colors.inkMuted }]}>PROFILE ICON</Text>
                <View style={styles.iconWrap}>
                  {PROFILE_ICONS.map((ic, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => setAvatarIcon(ic)}
                      android_ripple={null}
                      style={[
                        styles.iconPick,
                        {
                          backgroundColor:
                            avatarIcon === ic ? colors.accentSoft : colors.bgBase,
                          borderColor:
                            avatarIcon === ic ? colors.accent : colors.hairlineStrong,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 16, color: colors.inkPrimary }}>
                        {ic || user.initials}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={[styles.bioLabel, { color: colors.inkMuted }]}>BIO (UP TO 180 CHARS)</Text>
                <TextInput
                  style={[
                    styles.textarea,
                    {
                      backgroundColor: colors.bgBase,
                      borderColor: colors.hairlineStrong,
                      color: colors.inkPrimary,
                    },
                  ]}
                  value={bio}
                  onChangeText={setBio}
                  maxLength={180}
                  multiline
                  placeholder="Tell people a bit about yourself..."
                  placeholderTextColor={colors.inkMuted}
                />

                <View style={styles.editActions}>
                  <Pressable
                    onPress={() => setEditing(false)}
                    android_ripple={null}
                    style={[styles.secBtn, { backgroundColor: colors.bgRaised, borderColor: colors.hairline }]}
                  >
                    <Text style={[styles.secBtnText, { color: colors.inkPrimary }]}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSave}
                    disabled={busy}
                    android_ripple={null}
                    style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
                  >
                    <Text style={[styles.primaryBtnText, { color: colors.accentInk }]}>
                      {busy ? 'Saving...' : 'Save profile'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 18 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    maxHeight: '85%',
  },
  banner: {
    height: 88,
    borderBottomWidth: 2,
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatar: {
    position: 'absolute',
    left: 18,
    bottom: -26,
    width: 58,
    height: 58,
    borderRadius: 16,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatarText: { fontWeight: '700' },
  bodyScroll: { paddingTop: 36, paddingHorizontal: 18, paddingBottom: 18 },
  sectionStack: { gap: 12, paddingBottom: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  nameTitle: { fontSize: 18, fontWeight: '700' },
  subMeta: { fontSize: 12, textTransform: 'capitalize', marginTop: 2 },
  editBtn: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  editBtnText: { fontSize: 12, fontWeight: '600' },
  bioBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  bioLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  bioText: { fontSize: 13, lineHeight: 19 },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 9,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '700' },
  secBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
  },
  secBtnText: { fontSize: 13, fontWeight: '600' },
  input: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textarea: {
    minHeight: 74,
    borderRadius: 8,
    borderWidth: 1,
    padding: 10,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  swatchWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 28, height: 28, borderRadius: 8 },
  iconWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  iconPick: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
});
