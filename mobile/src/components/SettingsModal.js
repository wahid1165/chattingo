import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  Activity,
  CornerUpLeft,
  Download,
  FileSearch,
  Hash,
  LogOut,
  Moon,
  Pin,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import { LOBBY_THEMES } from '../theme';

const TABS = [
  { id: 'pinned', label: 'Pinned' },
  { id: 'thread', label: 'Thread' },
  { id: 'appearance', label: 'Look' },
  { id: 'manage', label: 'Manage' },
];

export default function SettingsModal({
  visible,
  initialTab = 'pinned',
  onClose,
  insets,
  colors,
  currentUser,
  userStatus,
  activeServer,
  activeChannel,
  messages,
  usersMap,
  dbMode,
  themeName,
  lobbyTheme,
  reducedMotion,
  compactMode,
  onToggleTheme,
  onSelectLobbyTheme,
  onToggleReducedMotion,
  onToggleCompactMode,
  onOpenProfile,
  onTogglePinMessage,
  onTogglePinChannel,
  onReplyToMessage,
  onOpenNewChannel,
  onDeleteChannel,
  onDeleteDm,
  onDeleteServer,
  onDeleteAccount,
  onCycleStatus,
  onLogout,
}) {
  const [tab, setTab] = useState(initialTab);
  const [summaryLines, setSummaryLines] = useState([]);

  useEffect(() => {
    if (visible) {
      setTab(initialTab || 'pinned');
      setSummaryLines([]);
    }
  }, [visible, initialTab]);

  const pinnedMessages = (messages || []).filter((m) => m.pinned);
  const replyMessages = (messages || []).filter((m) => Boolean(m.replyTo));

  const runSummary = () => {
    const authors = new Set(
      (messages || []).map((m) => usersMap[m.senderId]?.name || 'Member')
    );
    const totalReactions = (messages || []).reduce(
      (sum, m) => sum + (m.reactions || []).reduce((a, r) => a + (r.count || 0), 0),
      0
    );
    setSummaryLines([
      `${(messages || []).length} messages across ${authors.size} participant${
        authors.size === 1 ? '' : 's'
      }`,
      `${pinnedMessages.length} pinned message(s) · ${replyMessages.length} thread replies`,
      `${totalReactions} reaction(s) recorded in #${activeChannel?.name || 'channel'}`,
    ]);
  };

  const handleExport = async () => {
    const lines = (messages || []).map(
      (m) => `[${m.time}] ${usersMap[m.senderId]?.name || 'Member'}: ${m.text}`
    );
    const text = `# #${activeChannel?.name || 'channel'} Transcript\n\n${
      lines.join('\n') || '(No messages)'
    }`;
    try {
      await Share.share({ message: text, title: `Chattingo #${activeChannel?.name || 'chat'}` });
    } catch {
      // ignore cancel
    }
  };

  const isServerOwner =
    Boolean(activeServer && currentUser && activeServer.ownerId === currentUser.id);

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
          {/* Sheet Header */}
          <View style={[styles.head, { borderBottomColor: colors.hairline }]}>
            <View style={styles.headTitleRow}>
              <SlidersHorizontal size={17} color={colors.accent} />
              <Text style={[styles.headTitle, { color: colors.inkPrimary }]}>
                Settings & Tools
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={18} color={colors.inkPrimary} />
            </Pressable>
          </View>

          {/* Tab Strip */}
          <View
            style={[
              styles.tabRow,
              { backgroundColor: colors.bgBase, borderBottomColor: colors.hairline },
            ]}
          >
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[
                    styles.tabBtn,
                    active && { backgroundColor: colors.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      { color: active ? colors.accentInk : colors.inkSecondary },
                    ]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* 1. PINNED MESSAGES & CHANNEL PIN */}
            {tab === 'pinned' && (
              <View style={styles.sectionStack}>
                {activeChannel && activeChannel.kind === 'text' && (
                  <Pressable
                    onPress={() => onTogglePinChannel(activeChannel.id)}
                    style={[
                      styles.actionCard,
                      { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                    ]}
                  >
                    <Pin size={16} color={activeChannel.pinned ? colors.accent : colors.inkSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                        {activeChannel.pinned ? 'Unpin' : 'Pin'} #{activeChannel.name} channel
                      </Text>
                      <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                        Shows at top under Pinned Channels in left sidebar
                      </Text>
                    </View>
                  </Pressable>
                )}

                <Text style={[styles.groupTitle, { color: colors.inkMuted }]}>
                  PINNED MESSAGES IN #{activeChannel?.name || 'channel'} ({pinnedMessages.length})
                </Text>

                {pinnedMessages.length === 0 ? (
                  <View
                    style={[
                      styles.emptyCard,
                      { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                    ]}
                  >
                    <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                      No pinned messages yet. Tap the Pin icon on any message card to pin it here.
                    </Text>
                  </View>
                ) : (
                  pinnedMessages.map((pm) => (
                    <View
                      key={pm.id}
                      style={[
                        styles.pinCard,
                        { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                      ]}
                    >
                      <View style={styles.pinCardHead}>
                        <Text style={[styles.pinAuthor, { color: colors.inkPrimary }]}>
                          {usersMap[pm.senderId]?.name || 'Member'} · {pm.time}
                        </Text>
                        <Pressable
                          onPress={() => onTogglePinMessage(pm.id)}
                          style={[styles.unpinBtn, { backgroundColor: colors.accentSoft }]}
                          hitSlop={6}
                        >
                          <Text style={[styles.unpinText, { color: colors.accent }]}>Unpin</Text>
                        </Pressable>
                      </View>
                      <Text style={[styles.pinBody, { color: colors.inkSecondary }]}>{pm.text}</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* 2. THREAD TOOL */}
            {tab === 'thread' && (
              <View style={styles.sectionStack}>
                <Text style={[styles.groupTitle, { color: colors.inkMuted }]}>THREAD ACTIONS</Text>

                <Pressable
                  onPress={runSummary}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                  ]}
                >
                  <FileSearch size={17} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                      Summarize thread
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                      Analyze messages, replies, and reactions in this channel
                    </Text>
                  </View>
                </Pressable>

                {summaryLines.length > 0 && (
                  <View
                    style={[
                      styles.summaryBox,
                      { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                    ]}
                  >
                    {summaryLines.map((line, idx) => (
                      <Text key={idx} style={[styles.summaryLine, { color: colors.inkPrimary }]}>
                        • {line}
                      </Text>
                    ))}
                  </View>
                )}

                <Pressable
                  onPress={handleExport}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                  ]}
                >
                  <Download size={17} color={colors.positive} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                      Export transcript
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                      Share or save clean Markdown transcript via Android Share
                    </Text>
                  </View>
                </Pressable>

                <Text style={[styles.groupTitle, { color: colors.inkMuted, marginTop: 6 }]}>
                  THREAD REPLIES ({replyMessages.length})
                </Text>

                {replyMessages.length === 0 ? (
                  <View
                    style={[
                      styles.emptyCard,
                      { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                    ]}
                  >
                    <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                      No threaded replies in #{activeChannel?.name || 'channel'} yet.
                    </Text>
                  </View>
                ) : (
                  replyMessages.map((rm) => (
                    <View
                      key={rm.id}
                      style={[
                        styles.pinCard,
                        { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                      ]}
                    >
                      <Text style={[styles.cardSub, { color: colors.accent }]}>
                        Replying to {rm.replyTo.author}: {rm.replyTo.text}
                      </Text>
                      <Text style={[styles.pinBody, { color: colors.inkPrimary }]}>
                        {usersMap[rm.senderId]?.name || 'Member'}: {rm.text}
                      </Text>
                      <Pressable
                        onPress={() => {
                          onReplyToMessage(rm);
                          onClose();
                        }}
                        style={styles.replyChip}
                      >
                        <CornerUpLeft size={13} color={colors.inkSecondary} />
                        <Text style={[styles.cardSub, { color: colors.inkSecondary }]}>Reply</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* 3. APPEARANCE & MOTION */}
            {tab === 'appearance' && (
              <View style={styles.sectionStack}>
                <Text style={[styles.groupTitle, { color: colors.inkMuted }]}>
                  APPEARANCE & MOTION
                </Text>

                <Pressable
                  onPress={onToggleTheme}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                  ]}
                >
                  {themeName === 'dark' ? (
                    <Sun size={18} color={colors.accent} />
                  ) : (
                    <Moon size={18} color={colors.accent} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                      Theme: {themeName === 'dark' ? 'Dark Studio' : 'Light Paper'}
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                      Tap to switch between Dark Studio and Light Paper
                    </Text>
                  </View>
                </Pressable>

                <View
                  style={[
                    styles.switchCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                  ]}
                >
                  <Activity size={18} color={colors.inkSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                      Reduced motion
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                      Disable spring bounces and drawer slide animations
                    </Text>
                  </View>
                  <Switch
                    value={reducedMotion}
                    onValueChange={onToggleReducedMotion}
                    trackColor={{ false: colors.bgRaised, true: colors.accent }}
                  />
                </View>

                <View
                  style={[
                    styles.switchCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                  ]}
                >
                  <SlidersHorizontal size={18} color={colors.inkSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                      Compact messages
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                      Tighter message cards to fit more conversation on screen
                    </Text>
                  </View>
                  <Switch
                    value={compactMode}
                    onValueChange={onToggleCompactMode}
                    trackColor={{ false: colors.bgRaised, true: colors.accent }}
                  />
                </View>

                {onOpenProfile && (
                  <Pressable
                    onPress={() => {
                      onClose();
                      setTimeout(onOpenProfile, 120);
                    }}
                    android_ripple={null}
                    style={[
                      styles.actionCard,
                      { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                    ]}
                  >
                    <User size={18} color={colors.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                        Customize profile, icon & bio
                      </Text>
                      <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                        Pick your avatar icon, name color, and bio
                      </Text>
                    </View>
                  </Pressable>
                )}

                <Text style={[styles.groupTitle, { color: colors.inkMuted, marginTop: 4 }]}>
                  LOBBY BACKGROUND THEME · SAVED PER USER
                </Text>
                <View style={styles.lobbyWrap}>
                  {LOBBY_THEMES.map((lt) => {
                    const active = lobbyTheme === lt.id;
                    return (
                      <Pressable
                        key={lt.id}
                        onPress={() => onSelectLobbyTheme?.(lt.id)}
                        android_ripple={null}
                        style={[
                          styles.lobbyPill,
                          {
                            backgroundColor: active ? colors.accentSoft : colors.bgCard,
                            borderColor: active ? colors.accent : colors.hairlineStrong,
                          },
                        ]}
                      >
                        <View style={[styles.lobbyDot, { backgroundColor: lt.swatch }]} />
                        <Text
                          style={[
                            styles.lobbyLabel,
                            { color: active ? colors.accent : colors.inkPrimary },
                          ]}
                        >
                          {lt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairline },
                  ]}
                >
                  <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                    Storage backend: {dbMode === 'postgres' ? 'Neon PostgreSQL' : 'Local Disk JSON'}
                  </Text>
                </View>
              </View>
            )}

            {/* 4. SERVER, CHANNEL & ACCOUNT MANAGEMENT */}
            {tab === 'manage' && (
              <View style={styles.sectionStack}>
                {activeServer && (
                  <>
                    <Text style={[styles.groupTitle, { color: colors.inkMuted }]}>
                      SERVER & CHANNEL ({activeServer.name})
                    </Text>

                    <Pressable
                      onPress={() => {
                        onClose();
                        setTimeout(onOpenNewChannel, 120);
                      }}
                      style={[
                        styles.actionCard,
                        { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                      ]}
                    >
                      <Plus size={17} color={colors.positive} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                          Create channel
                        </Text>
                        <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                          Add a new Text or Voice channel in {activeServer.name}
                        </Text>
                      </View>
                    </Pressable>

                    {activeChannel && activeChannel.kind !== 'dm' && (
                      <Pressable
                        onPress={() => {
                          onClose();
                          onDeleteChannel(activeChannel);
                        }}
                        style={[
                          styles.actionCard,
                          { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                        ]}
                      >
                        <Hash size={17} color={colors.negative} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitle, { color: colors.negative }]}>
                            Delete #{activeChannel.name}
                          </Text>
                          <Text style={[styles.cardSub, { color: colors.inkSecondary }]}>
                            {isServerOwner
                              ? 'Permanently delete this channel'
                              : 'Only server owner can delete channels'}
                          </Text>
                        </View>
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => {
                        onClose();
                        onDeleteServer(activeServer);
                      }}
                      style={[
                        styles.actionCard,
                        { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                      ]}
                    >
                      <Trash2 size={17} color={colors.negative} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: colors.negative }]}>
                          Delete {activeServer.name}
                        </Text>
                        <Text style={[styles.cardSub, { color: colors.inkSecondary }]}>
                          {isServerOwner
                            ? 'Delete server and all its channels'
                            : 'Only server owner can delete this server'}
                        </Text>
                      </View>
                    </Pressable>
                  </>
                )}

                {activeChannel && activeChannel.kind === 'dm' && onDeleteDm && (
                  <Pressable
                    onPress={() => {
                      onClose();
                      onDeleteDm(activeChannel);
                    }}
                    android_ripple={null}
                    style={[
                      styles.actionCard,
                      { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                    ]}
                  >
                    <Trash2 size={17} color={colors.negative} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.negative }]}>
                        Delete this DM chat
                      </Text>
                      <Text style={[styles.cardSub, { color: colors.inkSecondary }]}>
                        Removes this direct message history for participants
                      </Text>
                    </View>
                  </Pressable>
                )}

                <Text style={[styles.groupTitle, { color: colors.inkMuted, marginTop: 6 }]}>
                  MY PRESENCE & ACCOUNT
                </Text>

                <Pressable
                  onPress={onCycleStatus}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
                  ]}
                >
                  <Activity size={17} color={colors.positive} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.inkPrimary }]}>
                      Presence status: {userStatus}
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkMuted }]}>
                      Tap to switch Online / Away / Offline
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => {
                    onClose();
                    onDeleteAccount(currentUser);
                  }}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                  ]}
                >
                  <Trash2 size={17} color={colors.negative} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.negative }]}>
                      Delete my account ({currentUser?.name})
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.inkSecondary }]}>
                      Permanently deletes your account and messages
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => {
                    onClose();
                    onLogout();
                  }}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.negativeSoft, borderColor: colors.negative },
                  ]}
                >
                  <LogOut size={17} color={colors.negative} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.negative }]}>Log out</Text>
                    <Text style={[styles.cardSub, { color: colors.inkSecondary }]}>
                      Sign out of Chattingo on this device
                    </Text>
                  </View>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    height: '82%',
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
  headTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headTitle: { fontSize: 16, fontWeight: '700' },
  closeBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  tabRow: {
    flexDirection: 'row',
    padding: 8,
    gap: 6,
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: { fontSize: 12, fontWeight: '700' },
  body: { padding: 16 },
  sectionStack: { gap: 10, paddingBottom: 24 },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  cardTitle: { fontSize: 14, fontWeight: '600' },
  cardSub: { fontSize: 12, marginTop: 2 },
  emptyCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyText: { fontSize: 13, lineHeight: 19 },
  pinCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  pinCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pinAuthor: { fontSize: 12, fontWeight: '600' },
  unpinBtn: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  unpinText: { fontSize: 11, fontWeight: '700' },
  pinBody: { fontSize: 13, lineHeight: 19 },
  summaryBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  summaryLine: { fontSize: 13, fontWeight: '500' },
  replyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  lobbyWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lobbyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  lobbyDot: { width: 13, height: 13, borderRadius: 4 },
  lobbyLabel: { fontSize: 12, fontWeight: '600' },
});
