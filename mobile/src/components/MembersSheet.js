import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MessageSquare, Trash2, X } from 'lucide-react-native';

export default function MembersSheet({
  visible,
  onClose,
  insets,
  colors,
  usersMap,
  currentUser,
  onStartDm,
  onCycleStatus,
  onDeleteUser,
}) {
  const members = Object.values(usersMap || {});
  const onlineMembers = members.filter((m) => m.status !== 'offline');
  const offlineMembers = members.filter((m) => m.status === 'offline');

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
          return (
            <View
              key={m.id}
              style={[
                styles.memberRow,
                { borderBottomColor: colors.hairline, opacity: isOffline ? 0.58 : 1 },
              ]}
            >
              <View
                style={[
                  styles.avatarBox,
                  { backgroundColor: colors.bgDeep, borderColor: m.tone || colors.accent },
                ]}
              >
                <Text style={[styles.avatarText, { color: colors.inkPrimary }]}>{m.initials}</Text>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: statusDotColor(m.status), borderColor: colors.bgDeep },
                  ]}
                />
              </View>

              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={[styles.memberName, { color: colors.inkPrimary }]} numberOfLines={1}>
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
                </View>
                <Text style={[styles.memberSub, { color: colors.inkMuted }]} numberOfLines={1}>
                  {m.role || 'Member'} · {m.status || 'online'}
                </Text>
              </View>

              {isMe ? (
                <View style={styles.meActions}>
                  <Pressable
                    onPress={onCycleStatus}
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
                  <Pressable onPress={() => onDeleteUser(m)} style={styles.actionBtn} hitSlop={8}>
                    <Trash2 size={16} color={colors.negative} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    onClose();
                    onStartDm(m);
                  }}
                  style={[
                    styles.dmBtn,
                    { backgroundColor: colors.bgRaised, borderColor: colors.hairline },
                  ]}
                  hitSlop={6}
                >
                  <MessageSquare size={15} color={colors.accent} />
                </Pressable>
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
            <Pressable onPress={onClose} style={styles.actionBtn} hitSlop={8}>
              <X size={18} color={colors.inkPrimary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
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
    height: '78%',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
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
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  avatarBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 12, fontWeight: '700' },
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
  memberSub: { fontSize: 11, textTransform: 'capitalize', marginTop: 2 },
  meActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusChipText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  dmBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
