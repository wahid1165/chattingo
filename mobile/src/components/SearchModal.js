import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Hash, MessageSquare, Search, X } from 'lucide-react-native';

export default function SearchModal({
  visible,
  onClose,
  insets,
  colors,
  channels,
  servers,
  usersMap,
  messagesMap,
  currentUserId,
  onSelectChannel,
  onStartDm,
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const serverMap = {};
  (servers || []).forEach((s) => {
    serverMap[s.id] = s.name;
  });

  const matchingChannels = (channels || [])
    .filter((c) => c.kind !== 'voice')
    .filter((c) => {
      if (!q) return true;
      const partnerId = c.dmUsers?.find((id) => id !== currentUserId);
      const label = (partnerId && usersMap[partnerId]?.name) || c.name;
      return label.toLowerCase().includes(q);
    })
    .slice(0, 8);

  const matchingMembers = Object.values(usersMap || {})
    .filter((u) => u.id !== currentUserId)
    .filter((u) => !q || u.name.toLowerCase().includes(q))
    .slice(0, 6);

  const matchingMessages = [];
  if (q.length >= 2) {
    Object.entries(messagesMap || {}).forEach(([cid, list]) => {
      const ch = (channels || []).find((c) => c.id === cid);
      (list || []).forEach((m) => {
        if (m.text?.toLowerCase().includes(q)) {
          matchingMessages.push({
            ...m,
            channelId: cid,
            channelName: ch?.name || cid,
            authorName: usersMap[m.senderId]?.name || 'Member',
          });
        }
      });
    });
  }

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
            paddingTop: Math.max(insets.top + 12, 36),
            paddingBottom: Math.max(insets.bottom, 16),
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
          <View style={[styles.inputRow, { borderBottomColor: colors.hairline }]}>
            <Search size={17} color={colors.accent} />
            <TextInput
              style={[styles.input, { color: colors.inkPrimary }]}
              value={query}
              onChangeText={setQuery}
              placeholder="Jump to channel, person, or message..."
              placeholderTextColor={colors.inkMuted}
              autoFocus
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Text style={[styles.clearText, { color: colors.inkMuted }]}>Clear</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={18} color={colors.inkSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.resultsScroll} showsVerticalScrollIndicator={false}>
            <Text style={[styles.groupLabel, { color: colors.inkMuted }]}>CHANNELS & DMs</Text>
            {matchingChannels.map((ch) => {
              const partnerId = ch.dmUsers?.find((id) => id !== currentUserId);
              const label = (partnerId && usersMap[partnerId]?.name) || ch.name;
              return (
                <Pressable
                  key={ch.id}
                  onPress={() => {
                    onSelectChannel(ch.id);
                    onClose();
                  }}
                  style={[styles.row, { backgroundColor: colors.bgBase }]}
                >
                  {ch.kind === 'dm' ? (
                    <MessageSquare size={14} color={colors.accent} />
                  ) : (
                    <Hash size={14} color={colors.inkMuted} />
                  )}
                  <Text style={[styles.rowTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {label}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.inkMuted }]}>
                    {ch.kind === 'dm' ? 'DM' : serverMap[ch.serverId] || ''}
                  </Text>
                </Pressable>
              );
            })}

            {matchingMembers.length > 0 && (
              <>
                <Text style={[styles.groupLabel, { color: colors.inkMuted, marginTop: 12 }]}>
                  START DIRECT MESSAGE
                </Text>
                {matchingMembers.map((u) => (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      onStartDm(u);
                      onClose();
                    }}
                    style={[styles.row, { backgroundColor: colors.bgBase }]}
                  >
                    <MessageSquare size={14} color={colors.positive} />
                    <Text style={[styles.rowTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
                      {u.name}
                    </Text>
                    <Text style={[styles.rowMeta, { color: colors.inkMuted }]}>
                      {u.status || 'online'}
                    </Text>
                  </Pressable>
                ))}
              </>
            )}

            {matchingMessages.length > 0 && (
              <>
                <Text style={[styles.groupLabel, { color: colors.inkMuted, marginTop: 12 }]}>
                  MESSAGES ({matchingMessages.length})
                </Text>
                {matchingMessages.slice(0, 12).map((m) => (
                  <Pressable
                    key={m.id}
                    onPress={() => {
                      onSelectChannel(m.channelId);
                      onClose();
                    }}
                    style={[styles.msgRow, { backgroundColor: colors.bgBase }]}
                  >
                    <Text style={[styles.msgMeta, { color: colors.accent }]}>
                      #{m.channelName} · {m.authorName}
                    </Text>
                    <Text style={[styles.msgText, { color: colors.inkPrimary }]} numberOfLines={2}>
                      {m.text}
                    </Text>
                  </Pressable>
                ))}
              </>
            )}

            {q.length >= 2 &&
              matchingChannels.length === 0 &&
              matchingMembers.length === 0 &&
              matchingMessages.length === 0 && (
                <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                  No matches for "{query}"
                </Text>
              )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, paddingHorizontal: 14, justifyContent: 'flex-start' },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    maxHeight: '82%',
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 52,
    borderBottomWidth: 1,
    gap: 8,
  },
  input: { flex: 1, fontSize: 14 },
  clearText: { fontSize: 12, fontWeight: '600' },
  closeBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  resultsScroll: { padding: 14 },
  groupLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginBottom: 6 },
  row: {
    minHeight: 40,
    borderRadius: 9,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  rowTitle: { fontSize: 13, fontWeight: '600', flex: 1 },
  rowMeta: { fontSize: 11 },
  msgRow: {
    borderRadius: 9,
    padding: 10,
    marginBottom: 6,
    gap: 4,
  },
  msgMeta: { fontSize: 11, fontWeight: '700' },
  msgText: { fontSize: 13 },
  emptyText: { textAlign: 'center', paddingVertical: 24, fontSize: 13 },
});
