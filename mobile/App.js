import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { io } from 'socket.io-client';
import {
  ArrowUp,
  CornerUpLeft,
  Flame,
  Hash,
  HeadphoneOff,
  Headphones,
  Heart,
  LogOut,
  Menu,
  Mic,
  MicOff,
  PhoneOff,
  Pin,
  Plus,
  ThumbsUp,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react-native';
import AuthScreen from './src/components/AuthScreen';
import { loadSession, mobileApi, saveToken } from './src/api';
import { COLORS, SERVER_COLORS } from './src/theme';
import { createMobileVoiceManager } from './src/voice';

const LOGO_IMG = require('./assets/logo.png');

function MobileWelcomeOverlay({ userName, onDone }) {
  const scale = useRef(new Animated.Value(0.65)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 130, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(onDone);
    }, 1200);
    return () => clearTimeout(timer);
  }, [scale, opacity, onDone]);

  return (
    <Animated.View style={[styles.welcomeOverlay, { opacity }]}>
      <Animated.View style={[styles.welcomeBox, { transform: [{ scale }] }]}>
        <View style={styles.welcomeLogoTile}>
          <Image source={LOGO_IMG} style={styles.welcomeLogo} resizeMode="contain" />
        </View>
        <Text style={styles.welcomeTitle}>Welcome to Chattingo</Text>
        <Text style={styles.welcomeSub}>Signed in as {userName}</Text>
      </Animated.View>
    </Animated.View>
  );
}

function BouncyMessageCard({ msg, sender, isMe, onReply, onReact, onDelete }) {
  const scale = useRef(new Animated.Value(0.95)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 140,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, opacity]);

  return (
    <Animated.View
      style={[
        styles.msgCard,
        isMe && styles.msgCardMine,
        { opacity, transform: [{ scale }] },
      ]}
    >
      <View style={styles.msgHeader}>
        <View style={[styles.avatarBox, { borderColor: sender?.tone || COLORS.accent }]}>
          <Text style={styles.avatarText}>{sender?.initials || 'MB'}</Text>
        </View>
        <Text style={styles.msgAuthor}>{sender?.name || 'Member'}</Text>
        <Text style={styles.msgTime}>{msg.time}</Text>
        {msg.pinned ? (
          <View style={styles.pinPill}>
            <Pin size={10} color={COLORS.accent} />
            <Text style={styles.pinPillText}>Pinned</Text>
          </View>
        ) : null}
        <View style={styles.msgActions}>
          <Pressable onPress={() => onReply(msg)} style={styles.miniAction} hitSlop={8}>
            <CornerUpLeft size={15} color={COLORS.inkSecondary} />
          </Pressable>
          <Pressable onPress={() => onDelete(msg)} style={styles.miniAction} hitSlop={8}>
            <Trash2 size={15} color={COLORS.inkMuted} />
          </Pressable>
        </View>
      </View>

      {msg.replyTo ? (
        <View style={styles.quoteBar}>
          <Text style={styles.quoteText} numberOfLines={1}>
            {msg.replyTo.author}: {msg.replyTo.text}
          </Text>
        </View>
      ) : null}

      <Text style={styles.msgText}>{msg.text}</Text>

      <View style={styles.reactionRow}>
        {(msg.reactions || []).map((r) => (
          <Pressable
            key={r.key}
            onPress={() => onReact(msg.id, r.key)}
            style={[styles.reactionPill, r.active && styles.reactionPillActive]}
          >
            {r.key === 'heart' ? (
              <Heart size={12} color={r.active ? COLORS.accent : COLORS.inkSecondary} />
            ) : r.key === 'flame' ? (
              <Flame size={12} color={r.active ? COLORS.accent : COLORS.inkSecondary} />
            ) : (
              <ThumbsUp size={12} color={r.active ? COLORS.accent : COLORS.inkSecondary} />
            )}
            <Text style={[styles.reactionCount, r.active && { color: COLORS.accent }]}>
              {r.count}
            </Text>
          </Pressable>
        ))}
        <Pressable onPress={() => onReact(msg.id, 'thumbs')} style={styles.reactionAdd}>
          <Plus size={12} color={COLORS.inkMuted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

function AppInner() {
  const insets = useSafeAreaInsets();
  const [booting, setBooting] = useState(true);
  const [apiUrl, setApiUrl] = useState('');
  const [token, setToken] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  const [usersMap, setUsersMap] = useState({});
  const [servers, setServers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [messagesMap, setMessagesMap] = useState({});
  const [voiceRooms, setVoiceRooms] = useState({});

  const [activeServerId, setActiveServerId] = useState('');
  const [activeChannelId, setActiveChannelId] = useState('');
  const [activeVoiceId, setActiveVoiceId] = useState(null);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);

  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [typingName, setTypingName] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [newServerName, setNewServerName] = useState('');
  const [newServerColor, setNewServerColor] = useState(SERVER_COLORS[0]);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [notice, setNotice] = useState('');
  const [showWelcome, setShowWelcome] = useState(false);

  const socketRef = useRef(null);
  const voiceRef = useRef(null);
  const listRef = useRef(null);
  const activeChRef = useRef(activeChannelId);
  const currentUserRef = useRef(currentUser);
  const sendScale = useRef(new Animated.Value(1)).current;

  const edgeSwipeResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gs) =>
        evt.nativeEvent.pageX < 40 && gs.dx > 20 && Math.abs(gs.dy) < 24,
      onPanResponderRelease: (_evt, gs) => {
        if (gs.dx > 45) setDrawerOpen(true);
      },
    })
  ).current;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (createChannelOpen) {
        setCreateChannelOpen(false);
        return true;
      }
      if (createServerOpen) {
        setCreateServerOpen(false);
        return true;
      }
      if (membersOpen) {
        setMembersOpen(false);
        return true;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (replyTarget) {
        setReplyTarget(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [createChannelOpen, createServerOpen, membersOpen, drawerOpen, replyTarget]);

  useEffect(() => {
    activeChRef.current = activeChannelId;
  }, [activeChannelId]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    loadSession().then(({ token: savedToken, apiUrl: savedUrl }) => {
      setApiUrl(savedUrl);
      setToken(savedToken);
      if (!savedToken) setBooting(false);
    });
  }, []);

  useEffect(() => {
    if (!token || !apiUrl) return;
    let cancelled = false;
    setBooting(true);

    mobileApi
      .bootstrap(apiUrl, token)
      .then((data) => {
        if (cancelled) return;
        setCurrentUser(data.me);
        setUsersMap(data.users || {});
        setServers(data.servers || []);
        setChannels(data.channels || []);
        setMessagesMap(data.messagesMap || {});
        setVoiceRooms(data.voiceRooms || {});

        const firstSrv = data.servers?.[0]?.id || '';
        const firstCh =
          data.channels?.find((c) => c.serverId === firstSrv && c.kind !== 'voice')?.id ||
          data.channels?.[0]?.id ||
          '';
        setActiveServerId(firstSrv);
        setActiveChannelId(firstCh);
        setBooting(false);

        const socket = io(apiUrl, { auth: { token } });
        socketRef.current = socket;

        const voiceMgr = createMobileVoiceManager(socket, {
          onNotice: (msg) => {
            setNotice(msg);
            setTimeout(() => setNotice(''), 3200);
          },
        });
        voiceRef.current = voiceMgr;

        socket.on('message:new', (msg) => {
          setMessagesMap((prev) => {
            const list = prev[msg.channelId] || [];
            if (list.some((m) => m.id === msg.id)) return prev;
            return { ...prev, [msg.channelId]: [...list, msg] };
          });
        });

        socket.on('message:deleted', ({ id, channelId }) => {
          setMessagesMap((prev) => ({
            ...prev,
            [channelId]: (prev[channelId] || []).filter((m) => m.id !== id),
          }));
        });

        socket.on('message:reacted', ({ id, channelId, reactions }) => {
          setMessagesMap((prev) => ({
            ...prev,
            [channelId]: (prev[channelId] || []).map((m) =>
              m.id === id ? { ...m, reactions } : m
            ),
          }));
        });

        socket.on('server:created', ({ server, channels: newChs, initialMessages }) => {
          setServers((prev) => (prev.some((s) => s.id === server.id) ? prev : [...prev, server]));
          setChannels((prev) => {
            const ids = new Set(prev.map((c) => c.id));
            return [...prev, ...newChs.filter((c) => !ids.has(c.id))];
          });
          if (initialMessages) setMessagesMap((prev) => ({ ...initialMessages, ...prev }));
        });

        socket.on('server:deleted', ({ serverId }) => {
          setServers((prev) => prev.filter((s) => s.id !== serverId));
          setChannels((prev) => prev.filter((c) => c.serverId !== serverId));
        });

        socket.on('channel:created', (ch) => {
          setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
          if (ch.kind !== 'voice') {
            setMessagesMap((prev) => ({ ...prev, [ch.id]: prev[ch.id] || [] }));
          }
        });

        socket.on('channel:deleted', ({ channelId }) => {
          setChannels((prev) => prev.filter((c) => c.id !== channelId));
        });

        socket.on('user:joined', (u) => {
          setUsersMap((prev) => ({ ...prev, [u.id]: u }));
        });

        socket.on('user:status', ({ userId, status }) => {
          setUsersMap((prev) =>
            prev[userId] ? { ...prev, [userId]: { ...prev[userId], status } } : prev
          );
        });

        socket.on('user:deleted', ({ userId }) => {
          setUsersMap((prev) => {
            const next = { ...prev };
            delete next[userId];
            return next;
          });
        });

        socket.on('session:revoked', () => {
          handleLocalReset();
        });

        socket.on('typing:update', ({ channelId, userId, name, isTyping }) => {
          if (channelId !== activeChRef.current || userId === currentUserRef.current?.id) return;
          setTypingName(isTyping ? name : null);
        });

        socket.on('voice:rooms', (rooms) => setVoiceRooms(rooms || {}));
        socket.on('voice:peers', ({ peers }) => voiceMgr.handlePeersList(peers || []));
        socket.on('voice:signal', (p) => voiceMgr.handleSignal(p));
        socket.on('voice:peer-left', ({ socketId }) => voiceMgr.handlePeerLeft(socketId));
      })
      .catch(() => {
        if (cancelled) return;
        saveToken('');
        setToken('');
        setCurrentUser(null);
        setBooting(false);
      });

    return () => {
      cancelled = true;
      voiceRef.current?.leaveRoom();
      socketRef.current?.disconnect();
    };
  }, [token, apiUrl]);

  const handleLocalReset = async () => {
    voiceRef.current?.leaveRoom();
    socketRef.current?.disconnect();
    await saveToken('');
    setToken('');
    setCurrentUser(null);
    setActiveVoiceId(null);
    setDeafened(false);
  };

  const handleLogout = async () => {
    try {
      await mobileApi.logout(apiUrl);
    } catch {
      // ignore network error on logout
    }
    await handleLocalReset();
  };

  if (booting) {
    return (
      <View style={[styles.centerBoot, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="light" translucent />
        <ActivityIndicator color={COLORS.accent} size="large" />
        <Text style={styles.bootText}>Connecting to Chattingo</Text>
      </View>
    );
  }

  if (!token || !currentUser) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bgBase }}>
        <StatusBar style="light" translucent />
        <AuthScreen
          initialApiUrl={apiUrl}
          onAuthenticated={async ({ token: nextToken, apiUrl: nextUrl }) => {
            setShowWelcome(true);
            await saveToken(nextToken);
            setApiUrl(nextUrl);
            setToken(nextToken);
          }}
        />
      </View>
    );
  }

  const activeServer = servers.find((s) => s.id === activeServerId) || servers[0];
  const serverChannels = channels.filter((c) => c.serverId === activeServer?.id);
  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ||
    serverChannels.find((c) => c.kind !== 'voice') ||
    channels[0];
  const activeVoiceChannel = activeVoiceId
    ? channels.find((c) => c.id === activeVoiceId)
    : null;
  const messages = messagesMap[activeChannel?.id] || [];

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || !activeChannel || !socketRef.current) return;

    Animated.sequence([
      Animated.timing(sendScale, { toValue: 0.85, duration: 70, useNativeDriver: true }),
      Animated.spring(sendScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();

    socketRef.current.emit('message:send', {
      channelId: activeChannel.id,
      text: clean,
      replyTo: replyTarget
        ? {
            author: usersMap[replyTarget.senderId]?.name || 'Member',
            text: replyTarget.text,
          }
        : undefined,
    });
    socketRef.current.emit('typing:stop', { channelId: activeChannel.id });
    setDraft('');
    setReplyTarget(null);
  };

  const handleReact = (msgId, key) => {
    const msg = messages.find((m) => m.id === msgId);
    const existing = msg?.reactions?.find((r) => r.key === key);
    const delta = existing?.active ? -1 : 1;
    socketRef.current?.emit('message:react', { messageId: msgId, key, label: key, delta });
  };

  const handleCreateServer = async () => {
    const clean = newServerName.trim();
    if (clean.length < 2) return;
    try {
      const initials = clean
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');
      const created = await mobileApi.createServer(apiUrl, {
        name: clean,
        initials,
        color: newServerColor,
        template: 'product',
      });
      setServers((prev) =>
        prev.some((s) => s.id === created.server.id) ? prev : [...prev, created.server]
      );
      setChannels((prev) => [...prev, ...created.channels]);
      setMessagesMap((prev) => ({ ...created.initialMessages, ...prev }));
      setActiveServerId(created.server.id);
      setActiveChannelId(created.channels[0].id);
      setNewServerName('');
      setCreateServerOpen(false);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleCreateChannel = async () => {
    const slug = newChannelName
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    if (slug.length < 2 || !activeServer) return;
    try {
      const ch = await mobileApi.createChannel(apiUrl, {
        serverId: activeServer.id,
        name: slug,
        kind: 'text',
        description: `Channel in ${activeServer.name}`,
      });
      setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
      setMessagesMap((prev) => ({ ...prev, [ch.id]: [] }));
      setActiveChannelId(ch.id);
      setNewChannelName('');
      setCreateChannelOpen(false);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleToggleVoice = async (vc) => {
    if (activeVoiceId === vc.id) {
      voiceRef.current?.leaveRoom();
      setActiveVoiceId(null);
    } else {
      await voiceRef.current?.joinRoom(vc.id, muted, deafened);
      setActiveVoiceId(vc.id);
    }
  };

  const handleLeaveVoice = () => {
    voiceRef.current?.leaveRoom();
    setActiveVoiceId(null);
  };

  const handleDeleteUser = (user) => {
    Alert.alert(
      `Delete ${user.name}?`,
      'This permanently deletes their account and messages.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await mobileApi.deleteUser(apiUrl, user.id);
              if (user.id === currentUser.id) await handleLocalReset();
            } catch (err) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  const topPad = Math.max(insets.top, 8);
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <View style={styles.container} {...edgeSwipeResponder.panHandlers}>
      <StatusBar style="light" translucent />

      {/* Top Bar */}
      <View style={[styles.topbar, { paddingTop: topPad, height: 52 + topPad }]}>
        <Pressable onPress={() => setDrawerOpen(true)} style={styles.iconBtn} hitSlop={6}>
          <Menu size={20} color={COLORS.inkPrimary} />
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Hash size={17} color={COLORS.accent} />
          <Text style={styles.topTitle} numberOfLines={1}>
            {activeChannel?.name || 'general'}
          </Text>
        </View>
        {activeVoiceId ? (
          <Pressable
            onPress={() => {
              const next = !muted;
              setMuted(next);
              voiceRef.current?.setMuted(next);
            }}
            style={[styles.voiceBadge, muted && { backgroundColor: COLORS.negativeSoft }]}
            hitSlop={6}
          >
            {muted ? <MicOff size={15} color={COLORS.negative} /> : <Mic size={15} color={COLORS.positive} />}
          </Pressable>
        ) : null}
        <Pressable onPress={() => setMembersOpen(true)} style={styles.iconBtn} hitSlop={6}>
          <Users size={18} color={COLORS.inkPrimary} />
        </Pressable>
        <Pressable onPress={handleLogout} style={styles.iconBtn} hitSlop={6}>
          <LogOut size={18} color={COLORS.negative} />
        </Pressable>
      </View>

      {activeVoiceChannel ? (
        <View style={styles.voiceBar}>
          <View style={styles.voiceBarInfo}>
            <View style={styles.voiceDot} />
            <Text style={styles.voiceBarText} numberOfLines={1}>
              Voice · {activeVoiceChannel.name} ({(voiceRooms[activeVoiceChannel.id] || []).length} live)
            </Text>
          </View>
          <View style={styles.voiceBarActions}>
            <Pressable
              onPress={() => {
                const next = !muted;
                setMuted(next);
                voiceRef.current?.setMuted(next);
              }}
              style={[styles.voiceCtrlBtn, muted && styles.voiceCtrlDanger]}
              hitSlop={6}
            >
              {muted ? <MicOff size={15} color={COLORS.negative} /> : <Mic size={15} color={COLORS.inkPrimary} />}
            </Pressable>
            <Pressable
              onPress={() => {
                const next = !deafened;
                setDeafened(next);
                voiceRef.current?.setDeafened(next);
              }}
              style={[styles.voiceCtrlBtn, deafened && styles.voiceCtrlDanger]}
              hitSlop={6}
            >
              {deafened ? (
                <HeadphoneOff size={15} color={COLORS.negative} />
              ) : (
                <Headphones size={15} color={COLORS.inkPrimary} />
              )}
            </Pressable>
            <Pressable
              onPress={handleLeaveVoice}
              style={[styles.voiceCtrlBtn, styles.voiceCtrlDanger]}
              hitSlop={6}
            >
              <PhoneOff size={15} color={COLORS.negative} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {notice ? (
        <View style={styles.noticeBanner}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {/* Chat Stream + Composer */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.streamList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (messages.length > 0) listRef.current?.scrollToEnd({ animated: false });
          }}
          renderItem={({ item }) => (
            <BouncyMessageCard
              msg={item}
              sender={usersMap[item.senderId]}
              isMe={item.senderId === currentUser.id}
              onReply={setReplyTarget}
              onReact={handleReact}
              onDelete={(m) => socketRef.current?.emit('message:delete', { messageId: m.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>No messages in #{activeChannel?.name} yet</Text>
            </View>
          }
        />

        {typingName ? (
          <Text style={styles.typingLine}>{typingName} is typing...</Text>
        ) : null}

        {replyTarget ? (
          <View style={styles.replyBanner}>
            <Text style={styles.replyBannerText} numberOfLines={1}>
              Replying to {usersMap[replyTarget.senderId]?.name || 'Member'}: {replyTarget.text}
            </Text>
            <Pressable onPress={() => setReplyTarget(null)} hitSlop={8}>
              <X size={16} color={COLORS.inkMuted} />
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.composerRow, { paddingBottom: bottomPad }]}>
          <TextInput
            style={styles.composerInput}
            value={draft}
            onChangeText={(val) => {
              setDraft(val);
              if (activeChannel?.id) {
                socketRef.current?.emit(val.trim() ? 'typing:start' : 'typing:stop', {
                  channelId: activeChannel.id,
                });
              }
            }}
            placeholder={`Message #${activeChannel?.name || 'channel'}`}
            placeholderTextColor={COLORS.inkMuted}
          />
          <Animated.View style={{ transform: [{ scale: sendScale }] }}>
            <Pressable
              onPress={handleSend}
              style={[styles.sendBtn, !draft.trim() && styles.sendBtnDisabled]}
              disabled={!draft.trim()}
            >
              <ArrowUp size={18} color={draft.trim() ? COLORS.accentInk : COLORS.inkMuted} />
            </Pressable>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>

      {/* Servers & Channels Modal Drawer */}
      <Modal
        visible={drawerOpen}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDrawerOpen(false)} />
          <View style={[styles.drawerSheet, { paddingBottom: bottomPad }]}>
            <View style={styles.drawerHead}>
              <Text style={styles.drawerTitle}>{activeServer?.name || 'Chattingo'}</Text>
              <Pressable onPress={() => setDrawerOpen(false)} style={styles.iconBtn} hitSlop={8}>
                <X size={18} color={COLORS.inkPrimary} />
              </Pressable>
            </View>

            <View style={styles.drawerBody}>
              {/* Server Rail */}
              <ScrollView style={styles.mobileRail} showsVerticalScrollIndicator={false}>
                {servers.map((srv) => {
                  const active = srv.id === activeServer?.id;
                  return (
                    <Pressable
                      key={srv.id}
                      onPress={() => {
                        setActiveServerId(srv.id);
                        const ch = channels.find(
                          (c) => c.serverId === srv.id && c.kind !== 'voice'
                        );
                        if (ch) setActiveChannelId(ch.id);
                      }}
                      style={[
                        styles.railCircle,
                        active && { backgroundColor: srv.color, borderRadius: 14 },
                      ]}
                    >
                      <Text style={[styles.railText, active && { color: COLORS.accentInk }]}>
                        {srv.initials}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setCreateServerOpen(true)}
                  style={[styles.railCircle, styles.railAdd]}
                >
                  <Plus size={18} color={COLORS.positive} />
                </Pressable>
              </ScrollView>

              {/* Channel List */}
              <ScrollView style={styles.mobileChannels} showsVerticalScrollIndicator={false}>
                <View style={styles.chSectionRow}>
                  <Text style={styles.chSectionLabel}>Text channels</Text>
                  <Pressable onPress={() => setCreateChannelOpen(true)} hitSlop={8}>
                    <Plus size={16} color={COLORS.inkSecondary} />
                  </Pressable>
                </View>

                {serverChannels
                  .filter((c) => c.kind !== 'voice')
                  .map((ch) => (
                    <Pressable
                      key={ch.id}
                      onPress={() => {
                        setActiveChannelId(ch.id);
                        setDrawerOpen(false);
                      }}
                      style={[styles.chRow, ch.id === activeChannel?.id && styles.chRowActive]}
                    >
                      <Hash size={15} color={ch.id === activeChannel?.id ? COLORS.accent : COLORS.inkMuted} />
                      <Text style={styles.chName}>{ch.name}</Text>
                    </Pressable>
                  ))}

                <Text style={[styles.chSectionLabel, { marginTop: 16 }]}>Voice channels</Text>
                {serverChannels
                  .filter((c) => c.kind === 'voice')
                  .map((vc) => {
                    const joined = activeVoiceId === vc.id;
                    const peers = voiceRooms[vc.id] || [];
                    return (
                      <View key={vc.id}>
                        <Pressable
                          onPress={() => handleToggleVoice(vc)}
                          style={[styles.chRow, joined && styles.chRowActive]}
                        >
                          <Volume2 size={15} color={joined ? COLORS.positive : COLORS.inkMuted} />
                          <Text style={styles.chName}>{vc.name}</Text>
                          {joined ? <Text style={styles.liveTag}>Connected</Text> : null}
                        </Pressable>
                        {peers.map((p) => (
                          <Text key={p.socketId} style={styles.voicePeerLine}>
                            • {usersMap[p.userId]?.name || 'Member'}
                          </Text>
                        ))}
                      </View>
                    );
                  })}
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>

      {/* Members Modal */}
      <Modal
        visible={membersOpen}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setMembersOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMembersOpen(false)} />
          <View style={[styles.drawerSheet, { paddingBottom: bottomPad }]}>
            <View style={styles.drawerHead}>
              <Text style={styles.drawerTitle}>Members ({Object.keys(usersMap).length})</Text>
              <Pressable onPress={() => setMembersOpen(false)} style={styles.iconBtn} hitSlop={8}>
                <X size={18} color={COLORS.inkPrimary} />
              </Pressable>
            </View>
            <ScrollView style={{ padding: 16 }} showsVerticalScrollIndicator={false}>
              {Object.values(usersMap).map((m) => (
                <View key={m.id} style={styles.memberRow}>
                  <View style={[styles.avatarBox, { borderColor: m.tone || COLORS.accent }]}>
                    <Text style={styles.avatarText}>{m.initials}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.msgAuthor}>
                      {m.name} {m.isGuest ? '(Guest)' : ''}
                    </Text>
                    <Text style={styles.memberStatus}>{m.status}</Text>
                  </View>
                  {m.id === currentUser.id ? (
                    <Pressable onPress={() => handleDeleteUser(m)} style={styles.iconBtn} hitSlop={8}>
                      <Trash2 size={16} color={COLORS.negative} />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Create Server Modal */}
      <Modal
        visible={createServerOpen}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => setCreateServerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateServerOpen(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.drawerTitle}>Create a server</Text>
            <TextInput
              style={styles.modalInput}
              value={newServerName}
              onChangeText={setNewServerName}
              placeholder="Server name"
              placeholderTextColor={COLORS.inkMuted}
            />
            <View style={styles.swatchRow}>
              {SERVER_COLORS.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setNewServerColor(hex)}
                  style={[
                    styles.swatch,
                    { backgroundColor: hex },
                    newServerColor === hex && { borderColor: COLORS.inkPrimary, borderWidth: 2 },
                  ]}
                />
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <Pressable onPress={() => setCreateServerOpen(false)} style={styles.secBtn}>
                <Text style={styles.secBtnText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleCreateServer} style={styles.primBtn}>
                <Text style={styles.primBtnText}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Channel Modal */}
      <Modal
        visible={createChannelOpen}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => setCreateChannelOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateChannelOpen(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.drawerTitle}>Create channel</Text>
            <TextInput
              style={styles.modalInput}
              value={newChannelName}
              onChangeText={setNewChannelName}
              placeholder="channel-name"
              placeholderTextColor={COLORS.inkMuted}
              autoCapitalize="none"
            />
            <View style={styles.modalBtnRow}>
              <Pressable onPress={() => setCreateChannelOpen(false)} style={styles.secBtn}>
                <Text style={styles.secBtnText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleCreateChannel} style={styles.primBtn}>
                <Text style={styles.primBtnText}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Centered Welcome Modal */}
      <Modal
        visible={Boolean(showWelcome && currentUser)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowWelcome(false)}
      >
        {currentUser ? (
          <MobileWelcomeOverlay
            userName={currentUser.name}
            onDone={() => setShowWelcome(false)}
          />
        ) : null}
      </Modal>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppInner />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgBase },
  centerBoot: { flex: 1, backgroundColor: COLORS.bgBase, alignItems: 'center', justifyContent: 'center', gap: 12 },
  bootText: { color: COLORS.inkSecondary, fontSize: 13 },
  topbar: {
    height: 56,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgDeep,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  topTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  topTitle: { color: COLORS.inkPrimary, fontSize: 16, fontWeight: '600' },
  voiceBadge: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.positiveSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
    gap: 10,
  },
  voiceBarInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  voiceDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.positive },
  voiceBarText: { color: COLORS.positive, fontSize: 13, fontWeight: '600', flex: 1 },
  voiceBarActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceCtrlBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: COLORS.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceCtrlDanger: { backgroundColor: COLORS.negativeSoft },
  noticeBanner: { backgroundColor: COLORS.accentSoft, padding: 8, alignItems: 'center' },
  noticeText: { color: COLORS.accent, fontSize: 12 },
  streamList: { padding: 14, gap: 10 },
  msgCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    padding: 12,
    gap: 8,
  },
  msgCardMine: { backgroundColor: COLORS.bgRaised },
  msgHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatarBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.inkPrimary, fontSize: 11, fontWeight: '600' },
  msgAuthor: { color: COLORS.inkPrimary, fontSize: 13, fontWeight: '600' },
  msgTime: { color: COLORS.inkMuted, fontSize: 11 },
  pinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pinPillText: { color: COLORS.accent, fontSize: 10 },
  msgActions: { marginLeft: 'auto', flexDirection: 'row', gap: 4 },
  miniAction: {
    padding: 6,
    minWidth: 30,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteBar: {
    borderLeftWidth: 2,
    borderLeftColor: COLORS.accent,
    paddingLeft: 8,
    paddingVertical: 4,
    backgroundColor: COLORS.bgBase,
    borderRadius: 4,
  },
  quoteText: { color: COLORS.inkSecondary, fontSize: 12 },
  msgText: { color: COLORS.inkPrimary, fontSize: 14, lineHeight: 20 },
  reactionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    backgroundColor: COLORS.bgBase,
  },
  reactionPillActive: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent },
  reactionCount: { color: COLORS.inkSecondary, fontSize: 11 },
  reactionAdd: {
    width: 26,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: { padding: 40, alignItems: 'center' },
  emptyText: { color: COLORS.inkMuted, fontSize: 13 },
  typingLine: { color: COLORS.inkMuted, fontSize: 12, paddingHorizontal: 16, paddingBottom: 4 },
  replyBanner: {
    marginHorizontal: 12,
    marginBottom: 6,
    padding: 8,
    borderRadius: 8,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  replyBannerText: { color: COLORS.inkSecondary, fontSize: 12, flex: 1 },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairline,
    backgroundColor: COLORS.bgDeep,
  },
  composerInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 12,
    color: COLORS.inkPrimary,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: COLORS.bgRaised },
  drawerOverlay: { flex: 1, backgroundColor: 'rgba(10,9,8,0.72)', justifyContent: 'flex-end' },
  drawerSheet: {
    height: '82%',
    backgroundColor: COLORS.bgDeep,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
  },
  drawerHead: {
    height: 52,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  drawerTitle: { color: COLORS.inkPrimary, fontSize: 16, fontWeight: '600' },
  drawerBody: { flex: 1, flexDirection: 'row' },
  mobileRail: {
    width: 68,
    borderRightWidth: 1,
    borderRightColor: COLORS.hairline,
    padding: 12,
  },
  railCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  railAdd: { borderStyle: 'dashed', borderColor: COLORS.hairlineStrong },
  railText: { color: COLORS.inkPrimary, fontSize: 13, fontWeight: '600' },
  mobileChannels: { flex: 1, padding: 14 },
  chSectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  chSectionLabel: { color: COLORS.inkMuted, fontSize: 12, fontWeight: '600' },
  chRow: {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  chRowActive: { backgroundColor: COLORS.bgRaised },
  chName: { color: COLORS.inkPrimary, fontSize: 14, flex: 1 },
  liveTag: { color: COLORS.positive, fontSize: 11 },
  voicePeerLine: { color: COLORS.inkSecondary, fontSize: 12, paddingLeft: 28, paddingVertical: 2 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  memberStatus: { color: COLORS.inkMuted, fontSize: 11, textTransform: 'capitalize' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(10,9,8,0.72)', justifyContent: 'center', padding: 20 },
  modalCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    padding: 18,
    gap: 14,
  },
  modalInput: {
    height: 42,
    borderRadius: 8,
    backgroundColor: COLORS.bgBase,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 12,
    color: COLORS.inkPrimary,
  },
  swatchRow: { flexDirection: 'row', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 8 },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  secBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.bgRaised,
    justifyContent: 'center',
  },
  secBtnText: { color: COLORS.inkPrimary, fontSize: 13, fontWeight: '500' },
  primBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
  },
  primBtnText: { color: COLORS.accentInk, fontSize: 13, fontWeight: '600' },
  welcomeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,9,8,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  welcomeBox: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  welcomeLogoTile: {
    width: 88,
    height: 88,
    borderRadius: 22,
    backgroundColor: COLORS.inkPrimary,
    padding: 12,
    marginBottom: 4,
  },
  welcomeLogo: { width: '100%', height: '100%' },
  welcomeTitle: { color: COLORS.inkPrimary, fontSize: 18, fontWeight: '600' },
  welcomeSub: { color: COLORS.inkSecondary, fontSize: 13 },
});
