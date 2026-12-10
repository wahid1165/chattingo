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
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { io } from 'socket.io-client';
import {
  ArrowUp,
  CornerUpLeft,
  Hash,
  HeadphoneOff,
  Headphones,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Pin,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react-native';
import AuthScreen from './src/components/AuthScreen';
import LeftDrawer from './src/components/LeftDrawer';
import MembersSheet from './src/components/MembersSheet';
import ProfileModal from './src/components/ProfileModal';
import SearchModal from './src/components/SearchModal';
import SettingsModal from './src/components/SettingsModal';
import { loadSession, loadUserPrefs, mobileApi, savePrefs, saveToken } from './src/api';
import {
  getThemeColors,
  LOBBY_THEMES,
  REACTION_CHOICES,
  SERVER_COLORS,
} from './src/theme';
import { createMobileVoiceManager } from './src/voice';

SplashScreen.preventAutoHideAsync().catch(() => {});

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
  currentUserId,
  isMe,
  colors,
  compactMode,
  reducedMotion,
  onReply,
  onReact,
  onTogglePin,
  onDelete,
  onViewProfile,
}) {
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.95)).current;
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const [pickerOpen, setPickerOpen] = useState(false);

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

  const senderObj = sender || {
    id: msg.senderId,
    name: 'Member',
    initials: 'MB',
    tone: colors.accent,
  };
  const senderTone = senderObj.tone || colors.accent;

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
        <Pressable
          onPress={() => onViewProfile?.(senderObj)}
          android_ripple={null}
          style={[
            styles.avatarBox,
            { backgroundColor: colors.bgDeep, borderColor: senderTone },
          ]}
          hitSlop={4}
        >
          <Text
            style={[
              styles.avatarText,
              { color: colors.inkPrimary, fontSize: senderObj.avatarIcon ? 14 : 11 },
            ]}
          >
            {senderObj.avatarIcon || senderObj.initials || 'MB'}
          </Text>
        </Pressable>

        {/* Colored Person Name Box */}
        <Pressable
          onPress={() => onViewProfile?.(senderObj)}
          android_ripple={null}
          style={[
            styles.authorPill,
            {
              backgroundColor: `${senderTone}1f`,
              borderColor: `${senderTone}55`,
            },
          ]}
          hitSlop={4}
        >
          <Text style={[styles.msgAuthor, { color: senderTone }]} numberOfLines={1}>
            {senderObj.name}
          </Text>
        </Pressable>

        <Text style={[styles.msgTime, { color: colors.inkMuted }]}>{msg.time}</Text>
        {msg.pinned ? (
          <View style={[styles.pinPill, { backgroundColor: colors.accentSoft }]}>
            <Pin size={10} color={colors.accent} />
            <Text style={[styles.pinPillText, { color: colors.accent }]}>Pinned</Text>
          </View>
        ) : null}
        <View style={styles.msgActions}>
          <Pressable
            onPress={() => onTogglePin(msg.id)}
            android_ripple={null}
            style={styles.miniAction}
            hitSlop={8}
          >
            <Pin size={14} color={msg.pinned ? colors.accent : colors.inkMuted} />
          </Pressable>
          <Pressable
            onPress={() => onReply(msg)}
            android_ripple={null}
            style={styles.miniAction}
            hitSlop={8}
          >
            <CornerUpLeft size={14} color={colors.inkSecondary} />
          </Pressable>
          {isMe ? (
            <Pressable
              onPress={() => onDelete(msg)}
              android_ripple={null}
              style={styles.miniAction}
              hitSlop={8}
            >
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
        {(msg.reactions || []).map((r) => {
          const isActive = Array.isArray(r.users)
            ? r.users.includes(currentUserId)
            : Boolean(r.active);
          const emojiObj = REACTION_CHOICES.find((e) => e.key === r.key);
          return (
            <Pressable
              key={r.key}
              onPress={() => onReact(msg.id, r.key)}
              android_ripple={null}
              style={[
                styles.reactionPill,
                {
                  borderColor: isActive ? colors.accent : colors.hairline,
                  backgroundColor: isActive ? colors.accentSoft : colors.bgBase,
                },
              ]}
            >
              <Text style={styles.emojiGlyph}>{emojiObj ? emojiObj.emoji : '👍'}</Text>
              <Text
                style={[
                  styles.reactionCount,
                  { color: isActive ? colors.accent : colors.inkSecondary },
                ]}
              >
                {r.count}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setPickerOpen((v) => !v)}
          android_ripple={null}
          style={[styles.reactionAdd, { borderColor: colors.hairlineStrong }]}
          hitSlop={6}
        >
          <Plus size={12} color={colors.inkMuted} />
        </Pressable>
      </View>

      {pickerOpen && (
        <View
          style={[
            styles.emojiTray,
            { backgroundColor: colors.bgBase, borderColor: colors.hairlineStrong },
          ]}
        >
          {REACTION_CHOICES.map((rc) => (
            <Pressable
              key={rc.key}
              onPress={() => {
                onReact(msg.id, rc.key);
                setPickerOpen(false);
              }}
              android_ripple={null}
              style={styles.emojiPickBtn}
              hitSlop={4}
            >
              <Text style={styles.emojiPickGlyph}>{rc.emoji}</Text>
            </Pressable>
          ))}
        </View>
      )}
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
  const [lobbyTheme, setLobbyTheme] = useState('midnight');
  const [lobbyThemeExplicit, setLobbyThemeExplicit] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [compactMode, setCompactMode] = useState(false);

  const [usersMap, setUsersMap] = useState({});
  const [servers, setServers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [messagesMap, setMessagesMap] = useState({});
  const [voiceRooms, setVoiceRooms] = useState({});
  const [friendships, setFriendships] = useState([]);

  const [activeServerId, setActiveServerId] = useState('');
  const [activeChannelId, setActiveChannelId] = useState('');
  const [activeVoiceId, setActiveVoiceId] = useState(null);
  const [userStatus, setUserStatus] = useState('online');
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);

  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [typingName, setTypingName] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('pinned');
  const [profileTarget, setProfileTarget] = useState(null);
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
  const lobbyPreset = LOBBY_THEMES.find((l) => l.id === lobbyTheme) || LOBBY_THEMES[0];

  const socketRef = useRef(null);
  const voiceRef = useRef(null);
  const listRef = useRef(null);
  const activeChRef = useRef(activeChannelId);
  const currentUserRef = useRef(currentUser);
  const sendScale = useRef(new Animated.Value(1)).current;

  const edgeSwipeResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_evt, gs) =>
        gs.x0 < 140 && gs.dx > 18 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_evt, gs) => {
        if (gs.dx > 40 || gs.vx > 0.35) setDrawerOpen(true);
      },
    })
  ).current;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (profileTarget) {
        setProfileTarget(null);
        return true;
      }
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
    profileTarget,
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
    if (!booting) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [booting]);

  useEffect(() => {
    loadSession().then(({ token: savedToken, apiUrl: savedUrl, prefs }) => {
      setApiUrl(savedUrl);
      setToken(savedToken);
      if (prefs) {
        setThemeName(prefs.theme || 'dark');
        setLobbyTheme(prefs.lobbyTheme || 'midnight');
        setLobbyThemeExplicit(Boolean(prefs.lobbyThemeExplicit));
        setReducedMotion(Boolean(prefs.reducedMotion));
        setCompactMode(Boolean(prefs.compactMode));
      }
      if (!savedToken) setBooting(false);
    });
  }, []);

  const updatePref = (patch) => {
    const nextExplicit = patch.lobbyTheme !== undefined ? true : lobbyThemeExplicit;
    const next = {
      theme: themeName,
      lobbyTheme,
      lobbyThemeExplicit: nextExplicit,
      reducedMotion,
      compactMode,
      ...patch,
    };
    if (patch.theme !== undefined) setThemeName(patch.theme);
    if (patch.lobbyTheme !== undefined) {
      setLobbyTheme(patch.lobbyTheme);
      setLobbyThemeExplicit(true);
    }
    if (patch.reducedMotion !== undefined) setReducedMotion(patch.reducedMotion);
    if (patch.compactMode !== undefined) setCompactMode(patch.compactMode);
    const uid = currentUserRef.current?.id;
    savePrefs(next, uid).catch(() => {});
    if (uid && apiUrl && (patch.theme !== undefined || patch.lobbyTheme !== undefined)) {
      mobileApi
        .updateProfile(apiUrl, { theme: next.theme, lobbyTheme: next.lobbyTheme })
        .then(({ user }) => {
          if (!user) return;
          setCurrentUser((prev) => (prev ? { ...prev, ...user } : prev));
          setUsersMap((prev) => ({ ...prev, [user.id]: user }));
        })
        .catch(() => {});
      setNotice('Saved as your default theme');
      setTimeout(() => setNotice(''), 2400);
    }
  };

  useEffect(() => {
    if (!token || !apiUrl) return;
    let cancelled = false;
    setBooting(true);

    mobileApi
      .bootstrap(apiUrl, token)
      .then(async (data) => {
        if (cancelled) return;
        setCurrentUser(data.me);
        setUserStatus(data.me?.status || 'online');
        setDbMode(data.dbMode || 'postgres');
        const userPrefs = await loadUserPrefs(data.me?.id);
        const resolvedTheme = data.me?.theme || userPrefs?.theme || 'dark';
        const resolvedLobby = data.me?.lobbyTheme || userPrefs?.lobbyTheme || 'midnight';
        setThemeName(resolvedTheme);
        setLobbyTheme(resolvedLobby);
        savePrefs(
          {
            theme: resolvedTheme,
            lobbyTheme: resolvedLobby,
            lobbyThemeExplicit: true,
            reducedMotion: Boolean(userPrefs?.reducedMotion ?? reducedMotion),
            compactMode: Boolean(userPrefs?.compactMode ?? compactMode),
          },
          data.me?.id
        ).catch(() => {});
        setUsersMap(data.users || {});
        setServers(data.servers || []);
        setChannels(data.channels || []);
        setMessagesMap(data.messagesMap || {});
        setVoiceRooms(data.voiceRooms || {});
        setFriendships(data.friendships || []);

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
          getIceServers: () => mobileApi.voiceIce(apiUrl),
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

        socket.on('user:updated', (u) => {
          setUsersMap((prev) => ({ ...prev, [u.id]: u }));
          if (u.id === currentUserRef.current?.id) {
            setCurrentUser((prev) => ({ ...prev, ...u }));
          }
        });

        socket.on('friend:update', ({ action, friendship }) => {
          if (!friendship) return;
          setFriendships((prev) => {
            const without = prev.filter((f) => f.id !== friendship.id);
            return action === 'delete' ? without : [...without, friendship];
          });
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

  const authLobbyBg =
    lobbyTheme === 'studio'
      ? colors.bgBase
      : themeName === 'light'
      ? lobbyPreset.lightBg
      : lobbyPreset.swatch;

  if (booting) {
    return (
      <View
        style={[
          styles.centerBoot,
          {
            backgroundColor: authLobbyBg,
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
      <View style={{ flex: 1, backgroundColor: authLobbyBg }}>
        <StatusBar style={themeName === 'light' ? 'dark' : 'light'} translucent />
        {lobbyTheme !== 'studio' && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View style={[styles.lobbyGlowTop, { backgroundColor: lobbyPreset.accentTint }]} />
            <View style={[styles.lobbyGlowBottom, { backgroundColor: lobbyPreset.accentTint }]} />
          </View>
        )}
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
  const serverChannels = channels.filter(
    (c) => c.serverId === (activeServerId === 'home' ? 'home' : activeServer?.id)
  );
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

  const handleDeleteDm = (dm) => {
    const partnerId = dm.dmUsers?.find((id) => id !== currentUser.id);
    const label = (partnerId && usersMap[partnerId]?.name) || dm.name;
    Alert.alert(`Delete chat with ${label}?`, 'Removes this 1-on-1 direct message conversation.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete Chat',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteDm(apiUrl, dm.id);
            const rem = channels.filter((c) => c.id !== dm.id);
            setChannels(rem);
            if (activeChannelId === dm.id) {
              const fallback = rem.find((c) => c.kind !== 'voice');
              if (fallback) {
                setActiveServerId(fallback.serverId);
                setActiveChannelId(fallback.id);
              }
            }
          } catch (err) {
            Alert.alert('Delete DM', err.message);
          }
        },
      },
    ]);
  };

  const handleSaveProfile = async (payload) => {
    try {
      const { user } = await mobileApi.updateProfile(apiUrl, payload);
      setCurrentUser((prev) => ({ ...prev, ...user }));
      setUsersMap((prev) => ({ ...prev, [user.id]: user }));
      setProfileTarget(user);
      setNotice('Profile updated');
      setTimeout(() => setNotice(''), 2400);
    } catch (err) {
      Alert.alert('Profile', err.message);
    }
  };

  const handleSendFriendRequest = async (targetUserId) => {
    try {
      const { friendship } = await mobileApi.sendFriendRequest(apiUrl, targetUserId);
      setFriendships((prev) => [...prev.filter((f) => f.id !== friendship.id), friendship]);
      setNotice('Friend request sent');
      setTimeout(() => setNotice(''), 2400);
    } catch (err) {
      Alert.alert('Friend Request', err.message);
    }
  };

  const handleRespondFriendRequest = async (requestId, action) => {
    try {
      const { friendship } = await mobileApi.respondFriendRequest(apiUrl, requestId, action);
      setFriendships((prev) => {
        const without = prev.filter((f) => f.id !== requestId);
        return friendship.deleted ? without : [...without, friendship];
      });
    } catch (err) {
      Alert.alert('Friend Request', err.message);
    }
  };

  const handleRemoveFriend = async (userId) => {
    try {
      await mobileApi.removeFriend(apiUrl, userId);
      setFriendships((prev) =>
        prev.filter((f) => f.requesterId !== userId && f.addresseeId !== userId)
      );
      setNotice('Removed friend');
      setTimeout(() => setNotice(''), 2400);
    } catch (err) {
      Alert.alert('Friends', err.message);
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
    const uid = currentUser.id;
    setMessagesMap((prev) => ({
      ...prev,
      [activeChannel.id]: (prev[activeChannel.id] || []).map((m) => {
        if (m.id !== msgId) return m;
        const list = [...(m.reactions || [])];
        const idx = list.findIndex((r) => r.key === key);
        if (idx >= 0) {
          const curUsers = Array.isArray(list[idx].users) ? list[idx].users : [];
          const has = curUsers.includes(uid);
          const nextUsers = has ? curUsers.filter((id) => id !== uid) : [...curUsers, uid];
          if (nextUsers.length === 0) list.splice(idx, 1);
          else list[idx] = { ...list[idx], users: nextUsers, count: nextUsers.length };
        } else {
          list.push({ key, label: key, users: [uid], count: 1 });
        }
        return { ...m, reactions: list };
      }),
    }));
    socketRef.current?.emit('message:react', { messageId: msgId, key, label: key });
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
      await voiceRef.current?.joinRoom(vc.id, muted, deafened, speakerOn, vc.name);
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
  const lobbyBg =
    lobbyTheme === 'studio'
      ? colors.bgBase
      : themeName === 'light'
      ? lobbyPreset.lightBg
      : lobbyPreset.swatch;

  return (
    <View
      style={[styles.container, { backgroundColor: lobbyBg }]}
      {...edgeSwipeResponder.panHandlers}
    >
      <StatusBar style={themeName === 'light' ? 'dark' : 'light'} translucent />

      {/* Subtle Ambient Lobby Tint Layers */}
      {lobbyTheme !== 'studio' && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View
            style={[
              styles.lobbyGlowTop,
              { backgroundColor: lobbyPreset.accentTint },
            ]}
          />
          <View
            style={[
              styles.lobbyGlowBottom,
              { backgroundColor: lobbyPreset.accentTint },
            ]}
          />
        </View>
      )}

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
        <Pressable
          onPress={() => setDrawerOpen(true)}
          android_ripple={null}
          style={styles.iconBtn}
          hitSlop={6}
        >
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

        <Pressable
          onPress={() => setSearchOpen(true)}
          android_ripple={null}
          style={styles.iconBtn}
          hitSlop={6}
        >
          <Search size={18} color={colors.inkPrimary} />
        </Pressable>

        <Pressable
          onPress={() => {
            setSettingsTab('pinned');
            setSettingsOpen(true);
          }}
          android_ripple={null}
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
          android_ripple={null}
          style={styles.iconBtn}
          hitSlop={6}
        >
          <SlidersHorizontal size={18} color={colors.inkPrimary} />
        </Pressable>

        <Pressable
          onPress={() => setMembersOpen(true)}
          android_ripple={null}
          style={styles.iconBtn}
          hitSlop={6}
        >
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
              {activeVoiceChannel.name} ({(voiceRooms[activeVoiceChannel.id] || []).length})
            </Text>
          </View>
          <View style={styles.voiceBarActions}>
            <Pressable
              onPress={() => {
                const next = !speakerOn;
                setSpeakerOn(next);
                voiceRef.current?.setSpeaker(next);
              }}
              android_ripple={null}
              style={[
                styles.routeBtn,
                {
                  backgroundColor: speakerOn ? colors.accentSoft : colors.bgRaised,
                  borderColor: speakerOn ? colors.accent : colors.hairlineStrong,
                },
              ]}
              hitSlop={6}
            >
              {speakerOn ? (
                <Volume2 size={14} color={colors.accent} />
              ) : (
                <Phone size={14} color={colors.inkPrimary} />
              )}
              <Text
                style={[
                  styles.routeLabel,
                  { color: speakerOn ? colors.accent : colors.inkPrimary },
                ]}
              >
                {speakerOn ? 'Speaker' : 'Earpiece'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const next = !muted;
                setMuted(next);
                voiceRef.current?.setMuted(next);
              }}
              android_ripple={null}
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
              android_ripple={null}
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
              android_ripple={null}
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
              currentUserId={currentUser.id}
              isMe={item.senderId === currentUser.id}
              colors={colors}
              compactMode={compactMode}
              reducedMotion={reducedMotion}
              onReply={setReplyTarget}
              onReact={handleReact}
              onTogglePin={handleTogglePinMessage}
              onDelete={(m) => socketRef.current?.emit('message:delete', { messageId: m.id })}
              onViewProfile={(u) => setProfileTarget(usersMap[u.id] || u)}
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
            <Pressable onPress={() => setReplyTarget(null)} android_ripple={null} hitSlop={8}>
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
              android_ripple={null}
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
        onDeleteDm={handleDeleteDm}
        onOpenSettings={() => {
          setSettingsTab('appearance');
          setSettingsOpen(true);
        }}
        onOpenProfile={() => setProfileTarget(usersMap[currentUser.id] || currentUser)}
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

      {/* Members Online / Offline + Friend Requests Sheet */}
      <MembersSheet
        visible={membersOpen}
        onClose={() => setMembersOpen(false)}
        insets={insets}
        colors={colors}
        usersMap={usersMap}
        currentUser={currentUser}
        friendships={friendships}
        onStartDm={handleStartDm}
        onViewProfile={(u) => setProfileTarget(usersMap[u.id] || u)}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onRemoveFriend={handleRemoveFriend}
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

      {/* Settings Modal */}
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
        lobbyTheme={lobbyTheme}
        reducedMotion={reducedMotion}
        compactMode={compactMode}
        onToggleTheme={() => updatePref({ theme: themeName === 'dark' ? 'light' : 'dark' })}
        onSelectLobbyTheme={(id) => updatePref({ lobbyTheme: id })}
        onToggleReducedMotion={() => updatePref({ reducedMotion: !reducedMotion })}
        onToggleCompactMode={() => updatePref({ compactMode: !compactMode })}
        onOpenProfile={() => setProfileTarget(usersMap[currentUser.id] || currentUser)}
        onTogglePinMessage={handleTogglePinMessage}
        onTogglePinChannel={handleTogglePinChannel}
        onReplyToMessage={setReplyTarget}
        onOpenNewChannel={() => setCreateChannelOpen(true)}
        onDeleteChannel={handleDeleteChannel}
        onDeleteDm={handleDeleteDm}
        onDeleteServer={handleDeleteServer}
        onDeleteAccount={handleDeleteUser}
        onCycleStatus={handleCycleStatus}
        onLogout={handleLogout}
      />

      {/* Custom User Profile Viewer & Editor */}
      <ProfileModal
        visible={Boolean(profileTarget)}
        user={profileTarget ? usersMap[profileTarget.id] || profileTarget : null}
        currentUserId={currentUser.id}
        friendships={friendships}
        insets={insets}
        colors={colors}
        onClose={() => setProfileTarget(null)}
        onSaveProfile={handleSaveProfile}
        onStartDm={handleStartDm}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onRemoveFriend={handleRemoveFriend}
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
              <Pressable onPress={() => setDmPickerOpen(false)} android_ripple={null} hitSlop={8}>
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
                    android_ripple={null}
                    style={[styles.dmPickRow, { borderBottomColor: colors.hairline }]}
                  >
                    <View
                      style={[
                        styles.avatarBox,
                        { backgroundColor: colors.bgBase, borderColor: u.tone || colors.accent },
                      ]}
                    >
                      <Text style={[styles.avatarText, { color: colors.inkPrimary }]}>
                        {u.avatarIcon || u.initials}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.msgAuthor, { color: u.tone || colors.inkPrimary }]}>
                        {u.name}
                      </Text>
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
                  android_ripple={null}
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
                android_ripple={null}
                style={[styles.secBtn, { backgroundColor: colors.bgRaised }]}
              >
                <Text style={[styles.secBtnText, { color: colors.inkPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleCreateServer}
                android_ripple={null}
                style={[styles.primBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.primBtnText, { color: colors.accentInk }]}>Create</Text>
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
                  android_ripple={null}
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
                android_ripple={null}
                style={[styles.secBtn, { backgroundColor: colors.bgRaised }]}
              >
                <Text style={[styles.secBtnText, { color: colors.inkPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleCreateChannel}
                android_ripple={null}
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
  lobbyGlowTop: {
    position: 'absolute',
    top: 40,
    left: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  lobbyGlowBottom: {
    position: 'absolute',
    bottom: 60,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
  },
  centerBoot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  bootText: { fontSize: 13 },
  topbar: {
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    overflow: 'hidden',
  },
  pinBadgeCount: { fontSize: 12, fontWeight: '700' },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  voiceBarInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceDot: { width: 8, height: 8, borderRadius: 4 },
  voiceBarText: { fontSize: 12, fontWeight: '700', flex: 1 },
  voiceBarActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  routeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  routeLabel: { fontSize: 11, fontWeight: '700' },
  voiceCtrlBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBanner: { padding: 8, alignItems: 'center' },
  noticeText: { fontSize: 12, fontWeight: '600' },
  streamList: { padding: 14, gap: 10 },
  msgCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  msgHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  avatarBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontWeight: '600' },
  authorPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 7,
    borderWidth: 1,
    overflow: 'hidden',
    maxWidth: 155,
  },
  msgAuthor: { fontSize: 12, fontWeight: '700' },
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
    borderRadius: 6,
    overflow: 'hidden',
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
    gap: 4,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emojiGlyph: { fontSize: 13 },
  reactionCount: { fontSize: 11, fontWeight: '600' },
  reactionAdd: {
    width: 26,
    height: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiTray: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
  },
  emojiPickBtn: {
    width: 34,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiPickGlyph: { fontSize: 18 },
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
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    overflow: 'hidden',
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
    overflow: 'hidden',
    justifyContent: 'center',
  },
  secBtnText: { fontSize: 13, fontWeight: '500' },
  primBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
    overflow: 'hidden',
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
