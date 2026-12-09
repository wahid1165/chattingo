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
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Pin,
  Plus,
  Search,
  SlidersHorizontal,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react-native';
import AuthScreen from './src/components/AuthScreen';
import LeftDrawer from './src/components/LeftDrawer';
import MembersSheet from './src/components/MembersSheet';
import SearchModal from './src/components/SearchModal';
import SettingsModal from './src/components/SettingsModal';
import { loadSession, mobileApi, savePrefs, saveToken } from './src/api';
import { getThemeColors, SERVER_COLORS } from './src/theme';
import { createMobileVoiceManager } from './src/voice';

const LOGO_IMG = require('./assets/logo.png');
const STATUS_CYCLE = ['online', 'away', 'offline'];

function MobileWelcomeOverlay({ userName, colors, onDone }) {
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
      <Animated.View
        style={[
          styles.welcomeBox,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.hairlineStrong,
            transform: [{ scale }],
          },
        ]}
      >
        <View style={styles.welcomeLogoTile}>
          <Image source={LOGO_IMG} style={styles.welcomeLogo} resizeMode="contain" />
        </View>
        <Text style={[styles.welcomeTitle, { color: colors.inkPrimary }]}>
          Welcome to Chattingo
        </Text>
        <Text style={[styles.welcomeSub, { color: colors.inkSecondary }]}>
          Signed in as {userName}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

function BouncyMessageCard({
  msg,
  sender,
  isMe,
  colors,
  compactMode,
  reducedMotion,
  onReply,
  onReact,
  onTogglePin,
  onDelete,
}) {
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.95)).current;
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }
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
  }, [scale, opacity, reducedMotion]);

  return (
    <Animated.View
      style={[
        styles.msgCard,
        {
          backgroundColor: isMe ? colors.bgRaised : colors.bgCard,
          borderColor: msg.pinned ? colors.accent : colors.hairline,
          padding: compactMode ? 9 : 12,
          gap: compactMode ? 5 : 8,
          opacity,
          transform: [{ scale }],
        },
      ]}
    >
      <View style={styles.msgHeader}>
        <View
          style={[
            styles.avatarBox,
            { backgroundColor: colors.bgDeep, borderColor: sender?.tone || colors.accent },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.inkPrimary }]}>
            {sender?.initials || 'MB'}
          </Text>
        </View>
        <Text style={[styles.msgAuthor, { color: colors.inkPrimary }]}>
          {sender?.name || 'Member'}
        </Text>
        <Text style={[styles.msgTime, { color: colors.inkMuted }]}>{msg.time}</Text>
        {msg.pinned ? (
          <View style={[styles.pinPill, { backgroundColor: colors.accentSoft }]}>
            <Pin size={10} color={colors.accent} />
            <Text style={[styles.pinPillText, { color: colors.accent }]}>Pinned</Text>
          </View>
        ) : null}
        <View style={styles.msgActions}>
          <Pressable onPress={() => onTogglePin(msg.id)} style={styles.miniAction} hitSlop={8}>
            <Pin size={14} color={msg.pinned ? colors.accent : colors.inkMuted} />
          </Pressable>
          <Pressable onPress={() => onReply(msg)} style={styles.miniAction} hitSlop={8}>
            <CornerUpLeft size={14} color={colors.inkSecondary} />
          </Pressable>
          {isMe ? (
            <Pressable onPress={() => onDelete(msg)} style={styles.miniAction} hitSlop={8}>
              <Trash2 size={14} color={colors.inkMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {msg.replyTo ? (
        <View
          style={[
            styles.quoteBar,
            { borderLeftColor: colors.accent, backgroundColor: colors.bgBase },
          ]}
        >
          <Text style={[styles.quoteText, { color: colors.inkSecondary }]} numberOfLines={1}>
            {msg.replyTo.author}: {msg.replyTo.text}
          </Text>
        </View>
      ) : null}

      <Text style={[styles.msgText, { color: colors.inkPrimary }]}>{msg.text}</Text>

      <View style={styles.reactionRow}>
        {(msg.reactions || []).map((r) => (
          <Pressable
            key={r.key}
            onPress={() => onReact(msg.id, r.key)}
            style={[
              styles.reactionPill,
              {
                borderColor: r.active ? colors.accent : colors.hairline,
                backgroundColor: r.active ? colors.accentSoft : colors.bgBase,
              },
            ]}
          >
            {r.key === 'heart' ? (
              <Heart size={12} color={r.active ? colors.accent : colors.inkSecondary} />
            ) : r.key === 'flame' ? (
              <Flame size={12} color={r.active ? colors.accent : colors.inkSecondary} />
            ) : (
              <ThumbsUp size={12} color={r.active ? colors.accent : colors.inkSecondary} />
            )}
            <Text
              style={[
                styles.reactionCount,
                { color: r.active ? colors.accent : colors.inkSecondary },
              ]}
            >
              {r.count}
            </Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => onReact(msg.id, 'thumbs')}
          style={[styles.reactionAdd, { borderColor: colors.hairlineStrong }]}
        >
          <Plus size={12} color={colors.inkMuted} />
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
  const [dbMode, setDbMode] = useState('postgres');

  const [themeName, setThemeName] = useState('dark');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [compactMode, setCompactMode] = useState(false);

  const [usersMap, setUsersMap] = useState({});
  const [servers, setServers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [messagesMap, setMessagesMap] = useState({});
  const [voiceRooms, setVoiceRooms] = useState({});

  const [activeServerId, setActiveServerId] = useState('');
  const [activeChannelId, setActiveChannelId] = useState('');
  const [activeVoiceId, setActiveVoiceId] = useState(null);
  const [userStatus, setUserStatus] = useState('online');
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);

  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [typingName, setTypingName] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('pinned');
  const [dmPickerOpen, setDmPickerOpen] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [newServerName, setNewServerName] = useState('');
  const [newServerColor, setNewServerColor] = useState(SERVER_COLORS[0]);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelKind, setNewChannelKind] = useState('text');
  const [notice, setNotice] = useState('');
  const [showWelcome, setShowWelcome] = useState(false);

  const colors = getThemeColors(themeName);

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
      if (dmPickerOpen) {
        setDmPickerOpen(false);
        return true;
      }
      if (createChannelOpen) {
        setCreateChannelOpen(false);
        return true;
      }
      if (createServerOpen) {
        setCreateServerOpen(false);
        return true;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (searchOpen) {
        setSearchOpen(false);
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
  }, [
    dmPickerOpen,
    createChannelOpen,
    createServerOpen,
    settingsOpen,
    searchOpen,
    membersOpen,
    drawerOpen,
    replyTarget,
  ]);

  useEffect(() => {
    activeChRef.current = activeChannelId;
  }, [activeChannelId]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    loadSession().then(({ token: savedToken, apiUrl: savedUrl, prefs }) => {
      setApiUrl(savedUrl);
      setToken(savedToken);
      if (prefs) {
        setThemeName(prefs.theme || 'dark');
        setReducedMotion(Boolean(prefs.reducedMotion));
        setCompactMode(Boolean(prefs.compactMode));
      }
      if (!savedToken) setBooting(false);
    });
  }, []);

  const updatePref = (patch) => {
    const next = { theme: themeName, reducedMotion, compactMode, ...patch };
    if (patch.theme !== undefined) setThemeName(patch.theme);
    if (patch.reducedMotion !== undefined) setReducedMotion(patch.reducedMotion);
    if (patch.compactMode !== undefined) setCompactMode(patch.compactMode);
    savePrefs(next).catch(() => {});
  };

  useEffect(() => {
    if (!token || !apiUrl) return;
    let cancelled = false;
    setBooting(true);

    mobileApi
      .bootstrap(apiUrl, token)
      .then((data) => {
        if (cancelled) return;
        setCurrentUser(data.me);
        setUserStatus(data.me?.status || 'online');
        setDbMode(data.dbMode || 'postgres');
        setUsersMap(data.users || {});
        setServers(data.servers || []);
        setChannels(data.channels || []);
        setMessagesMap(data.messagesMap || {});
        setVoiceRooms(data.voiceRooms || {});

        const firstSrv = data.servers?.[0]?.id || 'home';
        const firstCh =
          data.channels?.find((c) => c.serverId === firstSrv && c.kind !== 'voice')?.id ||
          data.channels?.find((c) => c.kind !== 'voice')?.id ||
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

        socket.on('message:pinned', ({ id, channelId, pinned }) => {
          setMessagesMap((prev) => ({
            ...prev,
            [channelId]: (prev[channelId] || []).map((m) =>
              m.id === id ? { ...m, pinned } : m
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

        socket.on('channel:pinned', ({ id, pinned }) => {
          setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, pinned } : c)));
        });

        socket.on('user:joined', (u) => {
          setUsersMap((prev) => ({ ...prev, [u.id]: u }));
        });

        socket.on('user:status', ({ userId, status }) => {
          setUsersMap((prev) =>
            prev[userId] ? { ...prev, [userId]: { ...prev[userId], status } } : prev
          );
          if (userId === currentUserRef.current?.id) {
            setUserStatus(status);
          }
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
      <View
        style={[
          styles.centerBoot,
          {
            backgroundColor: colors.bgBase,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <StatusBar style={themeName === 'light' ? 'dark' : 'light'} translucent />
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={[styles.bootText, { color: colors.inkSecondary }]}>
          Connecting to Chattingo
        </Text>
      </View>
    );
  }

  if (!token || !currentUser) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase }}>
        <StatusBar style={themeName === 'light' ? 'dark' : 'light'} translucent />
        <AuthScreen
          initialApiUrl={apiUrl}
          colors={colors}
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

  const activeServer =
    activeServerId === 'home'
      ? null
      : servers.find((s) => s.id === activeServerId) || servers[0];
  const serverChannels = channels.filter((c) => c.serverId === (activeServerId === 'home' ? 'home' : activeServer?.id));
  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ||
    serverChannels.find((c) => c.kind !== 'voice') ||
    channels[0];
  const activeVoiceChannel = activeVoiceId
    ? channels.find((c) => c.id === activeVoiceId)
    : null;
  const messages = messagesMap[activeChannel?.id] || [];
  const pinnedCount = messages.filter((m) => m.pinned).length;

  const activePartnerId =
    activeChannel?.kind === 'dm'
      ? activeChannel.dmUsers?.find((id) => id !== currentUser.id)
      : null;
  const activeHeaderTitle =
    activeChannel?.kind === 'dm'
      ? usersMap[activePartnerId]?.name || activeChannel.name
      : activeChannel?.name || 'general';

  const handleSelectServer = (srvId) => {
    setActiveServerId(srvId);
    const ch = channels.find((c) => c.serverId === srvId && c.kind !== 'voice');
    if (ch) setActiveChannelId(ch.id);
  };

  const handleSelectChannel = (channelId) => {
    const ch = channels.find((c) => c.id === channelId);
    if (!ch) return;
    setReplyTarget(null);
    setActiveServerId(ch.serverId);
    setActiveChannelId(ch.id);
  };

  const handleStartDm = async (member) => {
    try {
      const dm = await mobileApi.createDm(apiUrl, member.id);
      setChannels((prev) => (prev.some((c) => c.id === dm.id) ? prev : [...prev, dm]));
      setMessagesMap((prev) => ({ ...prev, [dm.id]: prev[dm.id] || [] }));
      setActiveServerId('home');
      setActiveChannelId(dm.id);
      setNotice(`Direct message with ${member.name}`);
      setTimeout(() => setNotice(''), 2500);
    } catch (err) {
      Alert.alert('Direct Message', err.message || 'Could not start direct message');
    }
  };

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || !activeChannel || !socketRef.current) return;

    if (!reducedMotion) {
      Animated.sequence([
        Animated.timing(sendScale, { toValue: 0.85, duration: 70, useNativeDriver: true }),
        Animated.spring(sendScale, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]).start();
    }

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

  const handleTogglePinMessage = (msgId) => {
    socketRef.current?.emit('message:pin', { messageId: msgId });
  };

  const handleTogglePinChannel = async (channelId) => {
    try {
      const updated = await mobileApi.togglePinChannel(apiUrl, channelId);
      setChannels((prev) => prev.map((c) => (c.id === updated.id ? { ...c, pinned: updated.pinned } : c)));
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleCycleStatus = () => {
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(userStatus) + 1) % STATUS_CYCLE.length];
    setUserStatus(next);
    setUsersMap((prev) =>
      prev[currentUser.id] ? { ...prev, [currentUser.id]: { ...prev[currentUser.id], status: next } } : prev
    );
    socketRef.current?.emit('status:change', { status: next });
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
    const targetSrv = activeServer || servers[0];
    if (!targetSrv) return;
    const slug =
      newChannelKind === 'voice'
        ? newChannelName.trim().slice(0, 24)
        : newChannelName
            .trim()
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9-]/g, '');
    if (slug.length < 2) return;
    try {
      const ch = await mobileApi.createChannel(apiUrl, {
        serverId: targetSrv.id,
        name: slug,
        kind: newChannelKind,
        description: `${newChannelKind === 'voice' ? 'Voice room' : 'Channel'} in ${targetSrv.name}`,
      });
      setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
      if (ch.kind === 'text') {
        setMessagesMap((prev) => ({ ...prev, [ch.id]: [] }));
        setActiveServerId(targetSrv.id);
        setActiveChannelId(ch.id);
      }
      setNewChannelName('');
      setCreateChannelOpen(false);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleDeleteChannel = (ch) => {
    Alert.alert(`Delete #${ch.name}?`, 'This permanently deletes the channel and its messages.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteChannel(apiUrl, ch.id);
            const rem = channels.filter((c) => c.id !== ch.id);
            setChannels(rem);
            if (activeChannelId === ch.id) {
              const fallback = rem.find((c) => c.serverId === ch.serverId && c.kind !== 'voice') || rem[0];
              if (fallback) setActiveChannelId(fallback.id);
            }
          } catch (err) {
            Alert.alert('Delete Channel', err.message);
          }
        },
      },
    ]);
  };

  const handleDeleteServer = (srv) => {
    Alert.alert(`Delete ${srv.name}?`, 'This permanently deletes the server and all its channels.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete Server',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteServer(apiUrl, srv.id);
            const remServers = servers.filter((s) => s.id !== srv.id);
            const remChannels = channels.filter((c) => c.serverId !== srv.id);
            setServers(remServers);
            setChannels(remChannels);
            if (remServers[0]) {
              setActiveServerId(remServers[0].id);
              const ch = remChannels.find((c) => c.serverId === remServers[0].id && c.kind !== 'voice');
              if (ch) setActiveChannelId(ch.id);
            } else {
              setActiveServerId('home');
            }
          } catch (err) {
            Alert.alert('Delete Server', err.message);
          }
        },
      },
    ]);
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
      'This permanently deletes your account and messages.',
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
  const otherMembers = Object.values(usersMap).filter((u) => u.id !== currentUser.id);

  return (
    <View
      style={[styles.container, { backgroundColor: colors.bgBase }]}
      {...edgeSwipeResponder.panHandlers}
    >
      <StatusBar style={themeName === 'light' ? 'dark' : 'light'} translucent />

      {/* Top Bar */}
      <View
        style={[
          styles.topbar,
          {
            paddingTop: topPad,
            height: 52 + topPad,
            backgroundColor: colors.bgDeep,
            borderBottomColor: colors.hairline,
          },
        ]}
      >
        <Pressable onPress={() => setDrawerOpen(true)} style={styles.iconBtn} hitSlop={6}>
          <Menu size={20} color={colors.inkPrimary} />
        </Pressable>

        <View style={styles.topTitleWrap}>
          {activeChannel?.kind === 'dm' ? (
            <MessageSquare size={16} color={colors.accent} />
          ) : (
            <Hash size={17} color={colors.accent} />
          )}
          <Text style={[styles.topTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
            {activeHeaderTitle}
          </Text>
        </View>

        <Pressable onPress={() => setSearchOpen(true)} style={styles.iconBtn} hitSlop={6}>
          <Search size={18} color={colors.inkPrimary} />
        </Pressable>

        <Pressable
          onPress={() => {
            setSettingsTab('pinned');
            setSettingsOpen(true);
          }}
          style={[styles.pinBadgeBtn, { backgroundColor: colors.bgRaised, borderColor: colors.hairline }]}
          hitSlop={6}
        >
          <Pin size={14} color={colors.accent} />
          <Text style={[styles.pinBadgeCount, { color: colors.inkPrimary }]}>{pinnedCount}</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setSettingsTab('appearance');
            setSettingsOpen(true);
          }}
          style={styles.iconBtn}
          hitSlop={6}
        >
          <SlidersHorizontal size={18} color={colors.inkPrimary} />
        </Pressable>

        <Pressable onPress={() => setMembersOpen(true)} style={styles.iconBtn} hitSlop={6}>
          <Users size={18} color={colors.inkPrimary} />
        </Pressable>
      </View>

      {activeVoiceChannel ? (
        <View
          style={[
            styles.voiceBar,
            { backgroundColor: colors.bgCard, borderBottomColor: colors.hairline },
          ]}
        >
          <View style={styles.voiceBarInfo}>
            <View style={[styles.voiceDot, { backgroundColor: colors.positive }]} />
            <Text style={[styles.voiceBarText, { color: colors.positive }]} numberOfLines={1}>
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
              style={[
                styles.voiceCtrlBtn,
                { backgroundColor: muted ? colors.negativeSoft : colors.bgRaised },
              ]}
              hitSlop={6}
            >
              {muted ? (
                <MicOff size={15} color={colors.negative} />
              ) : (
                <Mic size={15} color={colors.inkPrimary} />
              )}
            </Pressable>
            <Pressable
              onPress={() => {
                const next = !deafened;
                setDeafened(next);
                voiceRef.current?.setDeafened(next);
              }}
              style={[
                styles.voiceCtrlBtn,
                { backgroundColor: deafened ? colors.negativeSoft : colors.bgRaised },
              ]}
              hitSlop={6}
            >
              {deafened ? (
                <HeadphoneOff size={15} color={colors.negative} />
              ) : (
                <Headphones size={15} color={colors.inkPrimary} />
              )}
            </Pressable>
            <Pressable
              onPress={handleLeaveVoice}
              style={[styles.voiceCtrlBtn, { backgroundColor: colors.negativeSoft }]}
              hitSlop={6}
            >
              <PhoneOff size={15} color={colors.negative} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {notice ? (
        <View style={[styles.noticeBanner, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.noticeText, { color: colors.accent }]}>{notice}</Text>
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
              colors={colors}
              compactMode={compactMode}
              reducedMotion={reducedMotion}
              onReply={setReplyTarget}
              onReact={handleReact}
              onTogglePin={handleTogglePinMessage}
              onDelete={(m) => socketRef.current?.emit('message:delete', { messageId: m.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                No messages in {activeChannel?.kind === 'dm' ? activeHeaderTitle : `#${activeHeaderTitle}`} yet
              </Text>
            </View>
          }
        />

        {typingName ? (
          <Text style={[styles.typingLine, { color: colors.inkMuted }]}>
            {typingName} is typing...
          </Text>
        ) : null}

        {replyTarget ? (
          <View
            style={[
              styles.replyBanner,
              { backgroundColor: colors.bgCard, borderColor: colors.hairline },
            ]}
          >
            <Text style={[styles.replyBannerText, { color: colors.inkSecondary }]} numberOfLines={1}>
              Replying to {usersMap[replyTarget.senderId]?.name || 'Member'}: {replyTarget.text}
            </Text>
            <Pressable onPress={() => setReplyTarget(null)} hitSlop={8}>
              <X size={16} color={colors.inkMuted} />
            </Pressable>
          </View>
        ) : null}

        <View
          style={[
            styles.composerRow,
            {
              paddingBottom: bottomPad,
              borderTopColor: colors.hairline,
              backgroundColor: colors.bgDeep,
            },
          ]}
        >
          <TextInput
            style={[
              styles.composerInput,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.hairlineStrong,
                color: colors.inkPrimary,
              },
            ]}
            value={draft}
            onChangeText={(val) => {
              setDraft(val);
              if (activeChannel?.id) {
                socketRef.current?.emit(val.trim() ? 'typing:start' : 'typing:stop', {
                  channelId: activeChannel.id,
                });
              }
            }}
            placeholder={
              activeChannel?.kind === 'dm'
                ? `Message @${activeHeaderTitle}`
                : `Message #${activeHeaderTitle}`
            }
            placeholderTextColor={colors.inkMuted}
          />
          <Animated.View style={{ transform: [{ scale: sendScale }] }}>
            <Pressable
              onPress={handleSend}
              style={[
                styles.sendBtn,
                { backgroundColor: draft.trim() ? colors.accent : colors.bgRaised },
              ]}
              disabled={!draft.trim()}
            >
              <ArrowUp size={18} color={draft.trim() ? colors.accentInk : colors.inkMuted} />
            </Pressable>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>

      {/* Left-to-Right Sliding Sidebar */}
      <LeftDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        insets={insets}
        colors={colors}
        reducedMotion={reducedMotion}
        currentUser={currentUser}
        userStatus={userStatus}
        servers={servers}
        channels={channels}
        usersMap={usersMap}
        activeServerId={activeServerId}
        activeServer={activeServer}
        activeChannelId={activeChannel?.id}
        activeVoiceId={activeVoiceId}
        voiceRooms={voiceRooms}
        muted={muted}
        deafened={deafened}
        onSelectServer={handleSelectServer}
        onSelectChannel={handleSelectChannel}
        onToggleVoice={handleToggleVoice}
        onOpenCreateServer={() => setCreateServerOpen(true)}
        onOpenCreateChannel={() => setCreateChannelOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenDmPicker={() => setDmPickerOpen(true)}
        onOpenSettings={() => {
          setSettingsTab('appearance');
          setSettingsOpen(true);
        }}
        onCycleStatus={handleCycleStatus}
        onToggleMuted={() => {
          const next = !muted;
          setMuted(next);
          voiceRef.current?.setMuted(next);
        }}
        onToggleDeafened={() => {
          const next = !deafened;
          setDeafened(next);
          voiceRef.current?.setDeafened(next);
        }}
      />

      {/* Members Online / Offline Sheet */}
      <MembersSheet
        visible={membersOpen}
        onClose={() => setMembersOpen(false)}
        insets={insets}
        colors={colors}
        usersMap={usersMap}
        currentUser={currentUser}
        onStartDm={handleStartDm}
        onCycleStatus={handleCycleStatus}
        onDeleteUser={handleDeleteUser}
      />

      {/* Quick Search Modal */}
      <SearchModal
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        insets={insets}
        colors={colors}
        channels={channels}
        servers={servers}
        usersMap={usersMap}
        messagesMap={messagesMap}
        currentUserId={currentUser.id}
        onSelectChannel={handleSelectChannel}
        onStartDm={handleStartDm}
      />

      {/* Settings Modal (Pinned, Thread Tool, Appearance & Motion, Server/Channel Delete & Logout) */}
      <SettingsModal
        visible={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        insets={insets}
        colors={colors}
        currentUser={currentUser}
        userStatus={userStatus}
        activeServer={activeServer}
        activeChannel={activeChannel}
        messages={messages}
        usersMap={usersMap}
        dbMode={dbMode}
        themeName={themeName}
        reducedMotion={reducedMotion}
        compactMode={compactMode}
        onToggleTheme={() => updatePref({ theme: themeName === 'dark' ? 'light' : 'dark' })}
        onToggleReducedMotion={() => updatePref({ reducedMotion: !reducedMotion })}
        onToggleCompactMode={() => updatePref({ compactMode: !compactMode })}
        onTogglePinMessage={handleTogglePinMessage}
        onTogglePinChannel={handleTogglePinChannel}
        onReplyToMessage={setReplyTarget}
        onOpenNewChannel={() => setCreateChannelOpen(true)}
        onDeleteChannel={handleDeleteChannel}
        onDeleteServer={handleDeleteServer}
        onDeleteAccount={handleDeleteUser}
        onCycleStatus={handleCycleStatus}
        onLogout={handleLogout}
      />

      {/* Start New DM Picker Modal */}
      <Modal
        visible={dmPickerOpen}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => setDmPickerOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDmPickerOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
            ]}
          >
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: colors.inkPrimary }]}>
                New Direct Message
              </Text>
              <Pressable onPress={() => setDmPickerOpen(false)} hitSlop={8}>
                <X size={18} color={colors.inkSecondary} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
              {otherMembers.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                  No other users online yet.
                </Text>
              ) : (
                otherMembers.map((u) => (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      setDmPickerOpen(false);
                      handleStartDm(u);
                    }}
                    style={[
                      styles.dmPickRow,
                      { borderBottomColor: colors.hairline },
                    ]}
                  >
                    <View
                      style={[
                        styles.avatarBox,
                        { backgroundColor: colors.bgBase, borderColor: u.tone || colors.accent },
                      ]}
                    >
                      <Text style={[styles.avatarText, { color: colors.inkPrimary }]}>
                        {u.initials}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.msgAuthor, { color: colors.inkPrimary }]}>{u.name}</Text>
                      <Text style={[styles.msgTime, { color: colors.inkMuted }]}>
                        {u.status || 'online'}
                      </Text>
                    </View>
                    <MessageSquare size={16} color={colors.accent} />
                  </Pressable>
                ))
              )}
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
        <View style={[styles.modalBackdrop, { backgroundColor: colors.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateServerOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.inkPrimary }]}>Create a server</Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.bgBase,
                  borderColor: colors.hairlineStrong,
                  color: colors.inkPrimary,
                },
              ]}
              value={newServerName}
              onChangeText={setNewServerName}
              placeholder="Server name"
              placeholderTextColor={colors.inkMuted}
            />
            <View style={styles.swatchRow}>
              {SERVER_COLORS.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setNewServerColor(hex)}
                  style={[
                    styles.swatch,
                    { backgroundColor: hex },
                    newServerColor === hex && { borderColor: colors.inkPrimary, borderWidth: 2 },
                  ]}
                />
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setCreateServerOpen(false)}
                style={[styles.secBtn, { backgroundColor: colors.bgRaised }]}
              >
                <Text style={[styles.secBtnText, { color: colors.inkPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleCreateServer}
                style={[styles.primBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.primBtnText, { color: colors.accentInk }]}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Channel Modal (Text or Voice) */}
      <Modal
        visible={createChannelOpen}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => setCreateChannelOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateChannelOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgCard, borderColor: colors.hairlineStrong },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.inkPrimary }]}>Create channel</Text>
            <View style={[styles.kindRow, { backgroundColor: colors.bgBase, borderColor: colors.hairline }]}>
              {[
                { id: 'text', label: 'Text channel' },
                { id: 'voice', label: 'Voice channel' },
              ].map((k) => (
                <Pressable
                  key={k.id}
                  onPress={() => setNewChannelKind(k.id)}
                  style={[
                    styles.kindBtn,
                    newChannelKind === k.id && { backgroundColor: colors.bgRaised },
                  ]}
                >
                  <Text
                    style={[
                      styles.kindText,
                      { color: newChannelKind === k.id ? colors.inkPrimary : colors.inkMuted },
                    ]}
                  >
                    {k.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.bgBase,
                  borderColor: colors.hairlineStrong,
                  color: colors.inkPrimary,
                },
              ]}
              value={newChannelName}
              onChangeText={setNewChannelName}
              placeholder={newChannelKind === 'voice' ? 'Team Lounge' : 'channel-name'}
              placeholderTextColor={colors.inkMuted}
              autoCapitalize={newChannelKind === 'voice' ? 'words' : 'none'}
            />
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setCreateChannelOpen(false)}
                style={[styles.secBtn, { backgroundColor: colors.bgRaised }]}
              >
                <Text style={[styles.secBtnText, { color: colors.inkPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleCreateChannel}
                style={[styles.primBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.primBtnText, { color: colors.accentInk }]}>Create</Text>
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
            colors={colors}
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
  container: { flex: 1 },
  centerBoot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  bootText: { fontSize: 13 },
  topbar: {
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  topTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  topTitle: { fontSize: 15, fontWeight: '700' },
  pinBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
  },
  pinBadgeCount: { fontSize: 12, fontWeight: '700' },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 10,
  },
  voiceBarInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  voiceDot: { width: 8, height: 8, borderRadius: 4 },
  voiceBarText: { fontSize: 13, fontWeight: '600', flex: 1 },
  voiceBarActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceCtrlBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBanner: { padding: 8, alignItems: 'center' },
  noticeText: { fontSize: 12, fontWeight: '600' },
  streamList: { padding: 14, gap: 10 },
  msgCard: {
    borderRadius: 12,
    borderWidth: 1,
  },
  msgHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatarBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 11, fontWeight: '600' },
  msgAuthor: { fontSize: 13, fontWeight: '600' },
  msgTime: { fontSize: 11 },
  pinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pinPillText: { fontSize: 10, fontWeight: '600' },
  msgActions: { marginLeft: 'auto', flexDirection: 'row', gap: 2 },
  miniAction: {
    padding: 5,
    minWidth: 28,
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteBar: {
    borderLeftWidth: 2,
    paddingLeft: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  quoteText: { fontSize: 12 },
  msgText: { fontSize: 14, lineHeight: 20 },
  reactionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
  },
  reactionCount: { fontSize: 11 },
  reactionAdd: {
    width: 26,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 13 },
  typingLine: { fontSize: 12, paddingHorizontal: 16, paddingBottom: 4 },
  replyBanner: {
    marginHorizontal: 12,
    marginBottom: 6,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  replyBannerText: { fontSize: 12, flex: 1 },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 16, fontWeight: '700' },
  modalInput: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  kindRow: { flexDirection: 'row', borderRadius: 8, borderWidth: 1, padding: 3, gap: 3 },
  kindBtn: { flex: 1, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  kindText: { fontSize: 12, fontWeight: '600' },
  swatchRow: { flexDirection: 'row', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 8 },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  secBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
  },
  secBtnText: { fontSize: 13, fontWeight: '500' },
  primBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
  },
  primBtnText: { fontSize: 13, fontWeight: '600' },
  dmPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  welcomeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,9,8,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  welcomeBox: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  welcomeLogoTile: {
    width: 88,
    height: 88,
    borderRadius: 22,
    backgroundColor: '#efe9de',
    padding: 12,
    marginBottom: 4,
  },
  welcomeLogo: { width: '100%', height: '100%' },
  welcomeTitle: { fontSize: 18, fontWeight: '600' },
  welcomeSub: { fontSize: 13 },
});
