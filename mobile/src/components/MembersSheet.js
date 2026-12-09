import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, MessageSquare, Trash2, UserMinus, UserPlus, X } from 'lucide-react-native';

export default function MembersSheet({
  visible,
  onClose,
  insets,
  colors,
  usersMap,
  currentUser,
  friendships = [],
  onStartDm,
  onViewProfile,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onCycleStatus,
  onDeleteUser,
}) {
  const members = Object.values(usersMap || {});
  const onlineMembers = members.filter((m) => m.status !== 'offline');
  const offlineMembers = members.filter((m) => m.status === 'offline');

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.addresseeId === currentUser?.id
  );
  const friendIds = new Set(
    friendships
      .filter((f) => f.status === 'accepted')
      .map((f) => (f.requesterId === currentUser?.id ? f.addresseeId : f.requesterId))
  );

  const statusDotColor = (status) => {
    if (status === 'offline') return colors.inkMuted;
    if (status === 'away') return colors.amber;
    return colors.positive;
  };

  const renderGroup = (label, list, isOffline) => {
    if (list.length === 0) return null;
    return (
      <View style={styles.groupWrap}>
        <Text style={[styles.groupLabel, { color: colors.inkMuted }]}>
          {label.toUpperCase()} — {list.length}
        </Text>
        {list.map((m) => {
          const isMe = m.id === currentUser?.id;
          const isFriend = friendIds.has(m.id);
          const pendingReq = friendships.find(
            (f) =>
              f.status === 'pending' &&
              ((f.requesterId === currentUser?.id && f.addresseeId === m.id) ||
                (f.requesterId === m.id && f.addresseeId === currentUser?.id))
          );

          return (
            <View
              key={m.id}
              style={[
                styles.memberRow,
                { borderBottomColor: colors.hairline, opacity: isOffline ? 0.62 : 1 },
              ]}
            >
              <Pressable
                onPress={() => {
                  onClose();
                  onViewProfile?.(m);
                }}
                android_ripple={null}
                style={styles.memberIdentityBtn}
              >
                <View
                  style={[
                    styles.avatarBox,
                    { backgroundColor: colors.bgDeep, borderColor: m.tone || colors.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.avatarText,
                      { color: colors.inkPrimary, fontSize: m.avatarIcon ? 15 : 12 },
                    ]}
                  >
                    {m.avatarIcon || m.initials}
                  </Text>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: statusDotColor(m.status), borderColor: colors.bgDeep },
                    ]}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text
                      style={[styles.memberName, { color: m.tone || colors.inkPrimary }]}
                      numberOfLines={1}
                    >
                      {m.name}
                    </Text>
                    {m.isGuest ? (
                      <Text
                        style={[
                          styles.guestTag,
                          { color: colors.accent, backgroundColor: colors.accentSoft },
                        ]}
                      >
                        Guest
                      </Text>
                    ) : null}
                    {isFriend ? (
                      <Text
                        style={[
                          styles.guestTag,
                          { color: colors.positive, backgroundColor: colors.positiveSoft },
                        ]}
                      >
                        Friend
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.memberSub, { color: colors.inkMuted }]} numberOfLines={1}>
                    {m.bio || `${m.role || 'Member'} · ${m.status || 'online'}`}
                  </Text>
                </View>
              </Pressable>

              {isMe ? (
                <View style={styles.meActions}>
                  <Pressable
                    onPress={onCycleStatus}
                    android_ripple={null}
                    style={[
                      styles.statusChip,
                      { backgroundColor: colors.bgRaised, borderColor: colors.hairlineStrong },
                    ]}
                    hitSlop={6}
                  >
                    <Text style={[styles.statusChipText, { color: statusDotColor(m.status) }]}>
                      {m.status || 'online'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteUser(m)}
                    android_ripple={null}
                    style={styles.actionBtn}
                    hitSlop={8}
                  >
                    <Trash2 size={16} color={colors.negative} />
                  </Pressable>
                </View>
              ) : (
                <View style={styles.meActions}>
                  {isFriend ? (
                    <Pressable
                      onPress={() => onRemoveFriend?.(m.id)}
                      android_ripple={null}
                      style={[
                        styles.dmBtn,
                        { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                      ]}
                      hitSlop={6}
                    >
                      <UserMinus size={14} color={colors.negative} />
                    </Pressable>
                  ) : !pendingReq ? (
                    <Pressable
                      onPress={() => onSendFriendRequest?.(m.id)}
                      android_ripple={null}
                      style={[
                        styles.dmBtn,
                        { backgroundColor: colors.bgRaised, borderColor: colors.hairline },
                      ]}
                      hitSlop={6}
                    >
                      <UserPlus size={14} color={colors.positive} />
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      onClose();
                      onStartDm(m);
                    }}
                    android_ripple={null}
                    style={[
                      styles.dmBtn,
                      { backgroundColor: colors.bgRaised, borderColor: colors.hairline },
                    ]}
                    hitSlop={6}
                  >
                    <MessageSquare size={14} color={colors.accent} />
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: colors.scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bgDeep,
              borderColor: colors.hairlineStrong,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.head, { borderBottomColor: colors.hairline }]}>
            <View>
              <Text style={[styles.title, { color: colors.inkPrimary }]}>
                Members ({members.length})
              </Text>
              <Text style={[styles.countsSub, { color: colors.inkSecondary }]}>
                {onlineMembers.length} online · {offlineMembers.length} offline
              </Text>
            </View>
            <Pressable onPress={onClose} android_ripple={null} style={styles.actionBtn} hitSlop={8}>
              <X size={18} color={colors.inkPrimary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {incomingRequests.length > 0 && (
              <View style={styles.groupWrap}>
                <Text style={[styles.groupLabel, { color: colors.accent }]}>
                  FRIEND REQUESTS — {incomingRequests.length}
                </Text>
                {incomingRequests.map((req) => {
                  const sender = usersMap[req.requesterId];
                  if (!sender) return null;
                  return (
                    <View
                      key={req.id}
                      style={[
                        styles.reqCard,
                        { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                      ]}
                    >
                      <Text style={[styles.memberName, { color: sender.tone || colors.inkPrimary, flex: 1 }]}>
                        {sender.avatarIcon ? `${sender.avatarIcon} ` : ''}
                        {sender.name}
                      </Text>
                      <Pressable
                        onPress={() => onRespondFriendRequest?.(req.id, 'accept')}
                        android_ripple={null}
                        style={[styles.reqBtn, { backgroundColor: colors.positiveSoft }]}
                      >
                        <Check size={15} color={colors.positive} />
                      </Pressable>
                      <Pressable
                        onPress={() => onRespondFriendRequest?.(req.id, 'decline')}
                        android_ripple={null}
                        style={[styles.reqBtn, { backgroundColor: colors.negativeSoft }]}
                      >
                        <X size={15} color={colors.negative} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}

            {renderGroup('Online', onlineMembers, false)}
            {renderGroup('Offline', offlineMembers, true)}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    height: '80%',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  head: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 16, fontWeight: '700' },
  countsSub: { fontSize: 12, marginTop: 2 },
  scrollBody: { paddingHorizontal: 16, paddingTop: 12 },
  groupWrap: { marginBottom: 18 },
  groupLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, marginBottom: 6 },
  reqCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 6,
  },
  reqBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  memberIdentityBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  avatarBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontWeight: '700' },
  statusDot: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  memberName: { fontSize: 14, fontWeight: '600' },
  guestTag: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  memberSub: { fontSize: 11, marginTop: 2 },
  meActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusChipText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  dmBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
});
