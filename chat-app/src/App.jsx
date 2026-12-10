import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Hash, Menu, Pin, Users } from 'lucide-react';
import AuthGate from './components/AuthGate.jsx';
import WelcomeSplash from './components/WelcomeSplash.jsx';
import ServerRail from './components/ServerRail.jsx';
import Sidebar from './components/Sidebar.jsx';
import MessageStream from './components/MessageStream.jsx';
import MemberList from './components/MemberList.jsx';
import AdvancedHoverMenu from './components/AdvancedHoverMenu.jsx';
import ToastStack from './components/ToastStack.jsx';
import OdometerNumber from './components/OdometerNumber.jsx';
import ProfileModal from './components/ProfileModal.jsx';
import { Tooltip, TooltipProvider } from './components/Tooltip.jsx';
import {
  BottomSheet,
  CommandPalette,
  CreateServerModal,
  DeleteConfirmModal,
  InviteModal,
  NewChannelModal,
  SharedLightbox,
} from './components/Overlays.jsx';
import { MEDIA_ASSETS } from './data/mockChat.js';
import {
  API_URL,
  apiCreateChannel,
  apiCreateDm,
  apiCreateServer,
  apiDeleteChannel,
  apiDeleteDm,
  apiDeleteServer,
  apiDeleteUser,
  apiLogout,
  apiRemoveFriend,
  apiRespondFriendRequest,
  apiSendFriendRequest,
  apiTogglePinChannel,
  apiUpdateProfile,
  fetchBootstrap,
  fetchVoiceIce,
  getStoredPrefs,
  getStoredToken,
  saveStoredPrefs,
  setStoredToken,
} from './utils/api.js';
import { LOBBY_THEMES } from './data/customization.js';
import { createVoiceManager } from './utils/webrtc.js';

const STATUS_CYCLE = ['online', 'away', 'offline'];

export default function App() {
  const initialPrefs = getStoredPrefs();
  const [theme, setTheme] = useState(initialPrefs.theme);
  const [lobbyTheme, setLobbyTheme] = useState(initialPrefs.lobbyTheme);
  const [reducedMotion, setReducedMotion] = useState(initialPrefs.reducedMotion);
  const [compactMode, setCompactMode] = useState(initialPrefs.compactMode);

  const [token, setToken] = useState(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState(null);
  const [booting, setBooting] = useState(() => Boolean(getStoredToken()));
  const [showWelcome, setShowWelcome] = useState(false);
  const [dbMode, setDbMode] = useState('memory');

  const [usersMap, setUsersMap] = useState({});
  const [servers, setServers] = useState([]);
  const [channels, setChannels] = useState([]);
  const [messagesMap, setMessagesMap] = useState({});
  const [voiceRooms, setVoiceRooms] = useState({});
  const [friendships, setFriendships] = useState([]);
  const [profileTarget, setProfileTarget] = useState(null);

  const [activeServerId, setActiveServerId] = useState('');
  const [activeChannelId, setActiveChannelId] = useState('');
  const [activeVoiceId, setActiveVoiceId] = useState(null);

  const [userStatus, setUserStatus] = useState('online');
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);

  const [membersOpen, setMembersOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 960
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newChannelOpen, setNewChannelOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  const [replyTarget, setReplyTarget] = useState(null);
  const [typingByChannel, setTypingByChannel] = useState({});
  const [toasts, setToasts] = useState([]);
  const [announcement, setAnnouncement] = useState('');

  const pinBadgeRef = useRef(null);
  const socketRef = useRef(null);
  const voiceRef = useRef(null);
  const activeChannelRef = useRef(activeChannelId);
  const currentUserRef = useRef(currentUser);

  useEffect(() => {
    activeChannelRef.current = activeChannelId;
  }, [activeChannelId]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
  }, [reducedMotion]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushToast = useCallback((toast) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, expiresAt: Date.now() + 5000, ...toast }, ...prev]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateAppearancePrefs = useCallback(
    (patch, toastTitle) => {
      const nextTheme = patch.theme ?? theme;
      const nextLobby = patch.lobbyTheme ?? lobbyTheme;
      const nextMotion = patch.reducedMotion ?? reducedMotion;
      const nextCompact = patch.compactMode ?? compactMode;
      if (patch.theme !== undefined) setTheme(patch.theme);
      if (patch.lobbyTheme !== undefined) setLobbyTheme(patch.lobbyTheme);
      if (patch.reducedMotion !== undefined) setReducedMotion(patch.reducedMotion);
      if (patch.compactMode !== undefined) setCompactMode(patch.compactMode);

      const uid = currentUserRef.current?.id;
      saveStoredPrefs(uid, {
        theme: nextTheme,
        lobbyTheme: nextLobby,
        reducedMotion: nextMotion,
        compactMode: nextCompact,
      });

      if (uid && (patch.theme !== undefined || patch.lobbyTheme !== undefined)) {
        apiUpdateProfile({ theme: nextTheme, lobbyTheme: nextLobby })
          .then(({ user }) => {
            setCurrentUser((prev) => (prev ? { ...prev, ...user } : prev));
            setUsersMap((prev) => (user ? { ...prev, [user.id]: user } : prev));
          })
          .catch(() => {});
      }

      if (toastTitle) {
        pushToast({
          title: toastTitle,
          detail: 'Saved as your default across reloads',
          tone: 'positive',
        });
      }
    },
    [theme, lobbyTheme, reducedMotion, compactMode, pushToast]
  );

  // Load workspace bootstrap + connect Socket.IO + WebRTC voice manager
  useEffect(() => {
    if (!token) {
      setBooting(false);
      return;
    }

    let cancelled = false;
    setBooting(true);

    fetchBootstrap(token)
      .then((data) => {
        if (cancelled) return;
        setCurrentUser(data.me);
        setDbMode(data.dbMode || 'memory');
        const userPrefs = getStoredPrefs(data.me?.id);
        const resolvedTheme = data.me?.theme || userPrefs.theme || 'dark';
        const resolvedLobby = data.me?.lobbyTheme || userPrefs.lobbyTheme || 'midnight';
        setTheme(resolvedTheme);
        setLobbyTheme(resolvedLobby);
        setReducedMotion(Boolean(userPrefs.reducedMotion));
        setCompactMode(Boolean(userPrefs.compactMode));
        saveStoredPrefs(data.me?.id, {
          theme: resolvedTheme,
          lobbyTheme: resolvedLobby,
          reducedMotion: Boolean(userPrefs.reducedMotion),
          compactMode: Boolean(userPrefs.compactMode),
        });
        setUsersMap(data.users || {});
        setServers(data.servers || []);
        setChannels(data.channels || []);
        setMessagesMap(data.messagesMap || {});
        setVoiceRooms(data.voiceRooms || {});
        setFriendships(data.friendships || []);

        const firstSrv = data.servers?.[0]?.id || 'home';
        const firstCh =
          data.channels?.find((c) => c.serverId === firstSrv && c.kind !== 'voice')?.id ||
          data.channels?.[0]?.id ||
          '';
        setActiveServerId(firstSrv);
        setActiveChannelId(firstCh);
        setBooting(false);

        const socket = io(API_URL, { auth: { token } });
        socketRef.current = socket;

        const voiceMgr = createVoiceManager(socket, {
          onStatusToast: pushToast,
          getIceServers: fetchVoiceIce,
        });
        voiceRef.current = voiceMgr;

        socket.on('message:new', (msg) => {
          setMessagesMap((prev) => {
            const list = prev[msg.channelId] || [];
            if (list.some((m) => m.id === msg.id)) return prev;
            return {
              ...prev,
              [msg.channelId]: [
                ...list,
                { ...msg, justAdded: true },
              ],
            };
          });
          if (msg.channelId !== activeChannelRef.current) {
            setChannels((prev) =>
              prev.map((c) =>
                c.id === msg.channelId ? { ...c, unread: (c.unread || 0) + 1 } : c
              )
            );
          }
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
          setServers((prev) =>
            prev.some((s) => s.id === server.id) ? prev : [...prev, server]
          );
          setChannels((prev) => {
            const existingIds = new Set(prev.map((c) => c.id));
            return [...prev, ...newChs.filter((c) => !existingIds.has(c.id))];
          });
          if (initialMessages) {
            setMessagesMap((prev) => ({ ...initialMessages, ...prev }));
          }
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
          setChannels((prev) =>
            prev.map((c) => (c.id === id ? { ...c, pinned } : c))
          );
        });

        socket.on('user:joined', (user) => {
          setUsersMap((prev) => ({ ...prev, [user.id]: user }));
        });

        socket.on('user:updated', (user) => {
          setUsersMap((prev) => ({ ...prev, [user.id]: user }));
          if (user.id === currentUserRef.current?.id) {
            setCurrentUser((prev) => ({ ...prev, ...user }));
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
        });

        socket.on('user:deleted', ({ userId }) => {
          setUsersMap((prev) => {
            const next = { ...prev };
            delete next[userId];
            return next;
          });
          setMessagesMap((prev) => {
            const next = {};
            Object.entries(prev).forEach(([cid, list]) => {
              next[cid] = list.filter((m) => m.senderId !== userId);
            });
            return next;
          });
        });

        socket.on('session:revoked', () => {
          voiceRef.current?.leaveRoom();
          socketRef.current?.disconnect();
          setStoredToken('');
          setToken('');
          setCurrentUser(null);
          setActiveVoiceId(null);
          pushToast({ title: 'Account deleted', tone: 'neutral' });
        });

        socket.on('typing:update', ({ channelId, userId, name, isTyping }) => {
          if (userId === currentUserRef.current?.id) return;
          setTypingByChannel((prev) => ({
            ...prev,
            [channelId]: isTyping ? name : null,
          }));
        });

        socket.on('voice:rooms', (rooms) => {
          setVoiceRooms(rooms || {});
        });

        socket.on('voice:peers', ({ peers }) => {
          voiceMgr.handlePeersList(peers || []);
        });

        socket.on('voice:signal', (payload) => {
          voiceMgr.handleSignal(payload);
        });

        socket.on('voice:peer-left', ({ socketId }) => {
          voiceMgr.handlePeerLeft(socketId);
        });
      })
      .catch(() => {
        if (cancelled) return;
        setStoredToken('');
        setToken('');
        setCurrentUser(null);
        setBooting(false);
      });

    return () => {
      cancelled = true;
      voiceRef.current?.leaveRoom();
      socketRef.current?.disconnect();
      socketRef.current = null;
      voiceRef.current = null;
    };
  }, [token, pushToast]);

  const handleAuthenticated = ({ token: nextToken }) => {
    setShowWelcome(true);
    setStoredToken(nextToken);
    setToken(nextToken);
  };

  const handleSignOut = async () => {
    try {
      if (token) await apiLogout();
    } catch {
      // Proceed with local logout even if server is unreachable
    }
    voiceRef.current?.leaveRoom();
    socketRef.current?.disconnect();
    setStoredToken('');
    setToken('');
    setCurrentUser(null);
    setActiveVoiceId(null);
  };

  if (!token || (!booting && !currentUser)) {
    return (
      <>
        <AuthGate lobbyTheme={lobbyTheme} onAuthenticated={handleAuthenticated} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (booting) {
    return (
      <div className="auth-shell" data-lobby={lobbyTheme}>
        <div className="boot-pill">
          <span className="mini-spinner" />
          <span>Connecting to Chattingo</span>
        </div>
      </div>
    );
  }

  const activeServer =
    activeServerId === 'home'
      ? null
      : servers.find((s) => s.id === activeServerId) || servers[0];

  const serverChannels = channels.filter((c) => c.serverId === activeServerId);
  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ||
    serverChannels.find((c) => c.kind !== 'voice') ||
    channels[0] || {
      id: 'empty',
      name: 'general',
      kind: 'text',
      description: 'Select or create a channel',
    };

  const activeMessages = messagesMap[activeChannel.id] || [];
  const pinnedCount = activeMessages.filter((m) => m.pinned).length;

  const handleSelectChannel = (channelId, { keepDrawerOpen = false } = {}) => {
    if (!keepDrawerOpen) setMobileNavOpen(false);
    setReplyTarget(null);
    const nextCh = channels.find((c) => c.id === channelId);
    if (!nextCh) return;
    setActiveServerId(nextCh.serverId);
    setActiveChannelId(channelId);
    setChannels((prev) =>
      prev.map((c) => (c.id === channelId ? { ...c, unread: 0 } : c))
    );
  };

  const handleSelectServer = (serverId) => {
    setActiveServerId(serverId);
    const firstText = channels.find(
      (c) => c.serverId === serverId && c.kind !== 'voice'
    );
    if (firstText) handleSelectChannel(firstText.id, { keepDrawerOpen: true });
  };

  const handleCreateServer = async ({ name, initials, color, template }) => {
    try {
      const created = await apiCreateServer({ name, initials, color, template });
      setServers((prev) =>
        prev.some((s) => s.id === created.server.id) ? prev : [...prev, created.server]
      );
      setChannels((prev) => {
        const ids = new Set(prev.map((c) => c.id));
        return [...prev, ...created.channels.filter((c) => !ids.has(c.id))];
      });
      setMessagesMap((prev) => ({ ...created.initialMessages, ...prev }));
      setActiveServerId(created.server.id);
      setActiveChannelId(created.channels[0].id);
      pushToast({
        title: `Created server ${name}`,
        detail: 'Synced to all connected users',
        tone: 'positive',
      });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleCreateChannel = async (slug, kind) => {
    try {
      const targetServerId = activeServerId === 'home' ? servers[0]?.id : activeServerId;
      if (!targetServerId) return;
      const ch = await apiCreateChannel({
        serverId: targetServerId,
        name: slug,
        kind,
        description: `${kind === 'voice' ? 'Voice room' : 'Channel'} in ${activeServer?.name || 'server'}`,
      });
      setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
      if (ch.kind === 'text') {
        setMessagesMap((prev) => ({ ...prev, [ch.id]: prev[ch.id] || [] }));
        setActiveChannelId(ch.id);
      }
      pushToast({
        title: kind === 'text' ? `Created #${slug}` : `Created voice room ${slug}`,
        tone: 'positive',
      });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleConfirmDelete = async (target) => {
    try {
      if (target.type === 'channel') {
        await apiDeleteChannel(target.item.id);
        const remaining = channels.filter((c) => c.id !== target.item.id);
        setChannels(remaining);
        if (activeChannelId === target.item.id) {
          const fallback = remaining.find((c) => c.kind !== 'voice');
          if (fallback) handleSelectChannel(fallback.id);
        }
        pushToast({ title: `Deleted #${target.item.name}`, tone: 'neutral' });
      } else if (target.type === 'server') {
        await apiDeleteServer(target.item.id);
        const remServers = servers.filter((s) => s.id !== target.item.id);
        const remChannels = channels.filter((c) => c.serverId !== target.item.id);
        setServers(remServers);
        setChannels(remChannels);
        if (activeServerId === target.item.id && remServers[0]) {
          setActiveServerId(remServers[0].id);
          const ch = remChannels.find((c) => c.serverId === remServers[0].id && c.kind !== 'voice');
          if (ch) setActiveChannelId(ch.id);
        }
        pushToast({ title: `Deleted server ${target.item.name}`, tone: 'neutral' });
      } else if (target.type === 'dm') {
        await apiDeleteDm(target.item.id);
        const remaining = channels.filter((c) => c.id !== target.item.id);
        setChannels(remaining);
        if (activeChannelId === target.item.id) {
          const fallback = remaining.find((c) => c.kind !== 'voice');
          if (fallback) handleSelectChannel(fallback.id);
          else setActiveServerId(servers[0]?.id || 'home');
        }
        pushToast({ title: `Deleted DM with ${target.item.name}`, tone: 'neutral' });
      } else if (target.type === 'user') {
        await apiDeleteUser(target.item.id);
        if (target.item.id === currentUser?.id) {
          voiceRef.current?.leaveRoom();
          socketRef.current?.disconnect();
          setStoredToken('');
          setToken('');
          setCurrentUser(null);
          setActiveVoiceId(null);
        }
        pushToast({ title: `Deleted user ${target.item.name}`, tone: 'neutral' });
      }
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleTogglePinChannel = async (channelId) => {
    try {
      await apiTogglePinChannel(channelId);
    } catch {
      // Handled by socket event
    }
  };

  const handleStartDm = async (member) => {
    try {
      const dm = await apiCreateDm(member.id);
      setChannels((prev) => (prev.some((c) => c.id === dm.id) ? prev : [...prev, dm]));
      setMessagesMap((prev) => ({ ...prev, [dm.id]: prev[dm.id] || [] }));
      setActiveServerId('home');
      setActiveChannelId(dm.id);
      pushToast({ title: `Opened DM with ${member.name}`, tone: 'positive' });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleReorderPinned = (channelId, targetPinnedIndex) => {
    setChannels((prev) => {
      const pinned = prev.filter(
        (c) => c.serverId === activeServerId && c.kind === 'text' && c.pinned
      );
      const others = prev.filter(
        (c) => !(c.serverId === activeServerId && c.kind === 'text' && c.pinned)
      );
      const fromIdx = pinned.findIndex((c) => c.id === channelId);
      if (fromIdx < 0 || targetPinnedIndex < 0 || targetPinnedIndex >= pinned.length) {
        return prev;
      }
      const nextPinned = pinned.slice();
      const [moved] = nextPinned.splice(fromIdx, 1);
      nextPinned.splice(targetPinnedIndex, 0, moved);
      return [...nextPinned, ...others];
    });
  };

  const handleToggleVoice = async (voiceId) => {
    const vc = channels.find((c) => c.id === voiceId);
    if (activeVoiceId === voiceId) {
      voiceRef.current?.leaveRoom();
      setActiveVoiceId(null);
      pushToast({ title: `Left ${vc?.name || 'voice'}`, tone: 'neutral' });
    } else {
      await voiceRef.current?.joinRoom(voiceId, muted);
      setActiveVoiceId(voiceId);
      pushToast({
        title: `Connected to ${vc?.name || 'voice'}`,
        detail: 'WebRTC audio channel active',
        tone: 'positive',
      });
    }
  };

  const handleSendMessage = (text, stagedFile) => {
    if (!socketRef.current || !activeChannel.id) return;
    socketRef.current.emit(
      'message:send',
      {
        channelId: activeChannel.id,
        text: text || 'Shared studio layout reference.',
        replyTo: replyTarget
          ? {
              author: usersMap[replyTarget.senderId]?.name || 'Member',
              text: replyTarget.text,
            }
          : undefined,
        attachment: stagedFile
          ? {
              id: `att-${Date.now()}`,
              title: stagedFile,
              caption: 'Attached from workspace',
              src: MEDIA_ASSETS.studioDesk,
              kind: 'image',
            }
          : undefined,
      },
      (ack) => {
        if (ack && !ack.ok && ack.error) {
          pushToast({ title: ack.error, tone: 'neutral' });
        }
      }
    );
    setReplyTarget(null);
  };

  const handleToggleReaction = (msgId, key) => {
    const uid = currentUser?.id;
    if (!uid) return;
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

  const handleSaveProfile = async (payload) => {
    try {
      const { user } = await apiUpdateProfile(payload);
      setCurrentUser((prev) => ({ ...prev, ...user }));
      setUsersMap((prev) => ({ ...prev, [user.id]: user }));
      setProfileTarget(user);
      pushToast({ title: 'Profile updated', tone: 'positive' });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleSendFriendRequest = async (targetUserId) => {
    try {
      const { friendship } = await apiSendFriendRequest(targetUserId);
      setFriendships((prev) => [...prev.filter((f) => f.id !== friendship.id), friendship]);
      pushToast({ title: 'Friend request sent', tone: 'positive' });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleRespondFriendRequest = async (requestId, action) => {
    try {
      const { friendship } = await apiRespondFriendRequest(requestId, action);
      setFriendships((prev) => {
        const without = prev.filter((f) => f.id !== requestId);
        return friendship.deleted ? without : [...without, friendship];
      });
      pushToast({
        title: action === 'accept' ? 'Friend added' : 'Request declined',
        tone: action === 'accept' ? 'positive' : 'neutral',
      });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleRemoveFriend = async (userId) => {
    try {
      await apiRemoveFriend(userId);
      setFriendships((prev) =>
        prev.filter((f) => f.requesterId !== userId && f.addresseeId !== userId)
      );
      pushToast({ title: 'Friend removed', tone: 'neutral' });
    } catch (err) {
      pushToast({ title: err.message, tone: 'neutral' });
    }
  };

  const handleTogglePinMessage = (msgId) => {
    socketRef.current?.emit('message:pin', { messageId: msgId });
    setAnnouncement('Updated pinned message');
  };

  const handleDeleteMessage = (msg) => {
    socketRef.current?.emit('message:delete', { messageId: msg.id }, (ack) => {
      if (ack && !ack.ok) {
        pushToast({ title: ack.error || 'Cannot delete message', tone: 'neutral' });
        return;
      }
      pushToast({
        title: 'Message deleted',
        detail: 'Removed for everyone',
        tone: 'neutral',
        undoLabel: 'Undo',
        onUndo: () => {
          socketRef.current?.emit('message:restore', { msg });
        },
      });
    });
  };

  return (
    <TooltipProvider>
      <div
        className={`app-shell ${compactMode ? 'is-compact' : ''}`}
        data-lobby={lobbyTheme}
      >
        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>

        {mobileNavOpen && (
          <div className="mobile-nav-scrim" onClick={() => setMobileNavOpen(false)} />
        )}

        <div className={`left-cluster ${mobileNavOpen ? 'is-mobile-open' : ''}`}>
          <ServerRail
            servers={servers}
            channels={channels}
            activeServerId={activeServerId}
            onSelectServer={handleSelectServer}
            onOpenCreateServer={() => setCreateServerOpen(true)}
          />

          <Sidebar
            currentUser={currentUser}
            usersMap={usersMap}
            activeServer={activeServer}
            channels={serverChannels}
            activeChannelId={activeChannel.id}
            activeVoiceId={activeVoiceId}
            voiceRooms={voiceRooms}
            userStatus={userStatus}
            muted={muted}
            deafened={deafened}
            reducedMotion={reducedMotion}
            isMobileOpen={mobileNavOpen}
            onSelectChannel={handleSelectChannel}
            onToggleVoice={handleToggleVoice}
            onReorderPinned={handleReorderPinned}
            onTogglePinChannel={handleTogglePinChannel}
            onDeleteChannelPrompt={(ch) => setDeleteTarget({ type: 'channel', item: ch })}
            onDeleteDmPrompt={(ch) => setDeleteTarget({ type: 'dm', item: ch })}
            onDeleteServerPrompt={(srv) => setDeleteTarget({ type: 'server', item: srv })}
            onOpenNewChannel={() => setNewChannelOpen(true)}
            onOpenInvite={() => setInviteOpen(true)}
            onOpenSearch={() => setPaletteOpen(true)}
            onOpenMyProfile={() => setProfileTarget(usersMap[currentUser.id] || currentUser)}
            onCycleUserStatus={() => {
              const next =
                STATUS_CYCLE[(STATUS_CYCLE.indexOf(userStatus) + 1) % STATUS_CYCLE.length];
              setUserStatus(next);
              socketRef.current?.emit('status:change', { status: next });
            }}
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
            onSignOut={handleSignOut}
          />
        </div>

        <main className="main-pane">
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="mobile-menu-btn icon-btn-sm"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
              >
                <Menu size={18} strokeWidth={1.5} />
              </button>

              <div className="channel-title-lockup">
                <Hash size={18} strokeWidth={1.5} className="channel-hash" />
                <h1 className="channel-heading">
                  {activeChannel.kind === 'dm'
                    ? usersMap[activeChannel.dmUsers?.find((id) => id !== currentUser.id)]?.name ||
                      activeChannel.name
                    : activeChannel.name}
                </h1>
                <span className="channel-topic">{activeChannel.description}</span>
              </div>
            </div>

            <div className="topbar-right">
              <div
                ref={pinBadgeRef}
                className="pinned-counter-pill"
                title="Pinned messages in channel"
              >
                <Pin size={14} strokeWidth={1.5} />
                <OdometerNumber value={pinnedCount} />
              </div>

              <AdvancedHoverMenu
                channel={activeChannel}
                server={activeServer}
                usersMap={usersMap}
                messages={activeMessages}
                theme={theme}
                lobbyTheme={lobbyTheme}
                reducedMotion={reducedMotion}
                compactMode={compactMode}
                dbMode={dbMode}
                onToggleTheme={() => {
                  const nextTheme = theme === 'dark' ? 'light' : 'dark';
                  updateAppearancePrefs(
                    { theme: nextTheme },
                    `Switched to ${nextTheme === 'dark' ? 'Dark Studio' : 'Light Paper'}`
                  );
                }}
                onSelectLobbyTheme={(id) => {
                  const label = LOBBY_THEMES.find((lt) => lt.id === id)?.label || id;
                  updateAppearancePrefs({ lobbyTheme: id }, `Theme: ${label}`);
                }}
                onToggleReducedMotion={() =>
                  updateAppearancePrefs({ reducedMotion: !reducedMotion })
                }
                onToggleCompactMode={() =>
                  updateAppearancePrefs({ compactMode: !compactMode })
                }
                onOpenProfile={() => setProfileTarget(usersMap[currentUser.id] || currentUser)}
                onOpenSheet={() => setSheetOpen(true)}
                onOpenNewChannel={() => setNewChannelOpen(true)}
                onOpenInvite={() => setInviteOpen(true)}
                onDeleteChannel={(ch) => setDeleteTarget({ type: 'channel', item: ch })}
                onDeleteDm={(ch) => setDeleteTarget({ type: 'dm', item: ch })}
                onDeleteServer={(srv) => setDeleteTarget({ type: 'server', item: srv })}
                onDeleteAccount={() => setDeleteTarget({ type: 'user', item: currentUser })}
                onSignOut={handleSignOut}
                onToast={pushToast}
              />

              <Tooltip label={membersOpen ? 'Hide members' : 'Show members'}>
                <button
                  type="button"
                  className={`icon-btn-sm press-squash ${membersOpen ? 'is-toggled' : ''}`}
                  onClick={() => setMembersOpen((v) => !v)}
                  aria-pressed={membersOpen}
                  aria-label="Toggle member list"
                >
                  <Users size={16} strokeWidth={1.5} />
                </button>
              </Tooltip>
            </div>
          </header>

          <div className="workspace-body">
            <MessageStream
              channel={activeChannel}
              currentUserId={currentUser.id}
              usersMap={usersMap}
              messages={activeMessages}
              loading={false}
              typingAuthor={typingByChannel[activeChannel.id] || null}
              replyTarget={replyTarget}
              pinBadgeEl={pinBadgeRef.current}
              onClearReply={() => setReplyTarget(null)}
              onSetReply={setReplyTarget}
              onSendMessage={handleSendMessage}
              onTypingChange={(isTyping) =>
                socketRef.current?.emit(isTyping ? 'typing:start' : 'typing:stop', {
                  channelId: activeChannel.id,
                })
              }
              onToggleReaction={handleToggleReaction}
              onTogglePinMessage={handleTogglePinMessage}
              onDeleteMessage={handleDeleteMessage}
              onOpenLightbox={(attachment, sourceEl) =>
                setLightbox({
                  attachment,
                  sourceRect: sourceEl.getBoundingClientRect(),
                })
              }
              onViewProfile={(u) => setProfileTarget(usersMap[u.id] || u)}
            />

            {membersOpen && (
              <MemberList
                usersMap={usersMap}
                memberIds={Object.keys(usersMap)}
                currentUserId={currentUser.id}
                friendships={friendships}
                onStartDm={handleStartDm}
                onViewProfile={(u) => setProfileTarget(usersMap[u.id] || u)}
                onSendFriendRequest={handleSendFriendRequest}
                onRespondFriendRequest={handleRespondFriendRequest}
                onRemoveFriend={handleRemoveFriend}
                onDeleteUserPrompt={(user) => setDeleteTarget({ type: 'user', item: user })}
              />
            )}
          </div>
        </main>

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
        <SharedLightbox lightbox={lightbox} onClose={() => setLightbox(null)} />
        {showWelcome && currentUser && (
          <WelcomeSplash
            userName={currentUser.name}
            onDone={() => setShowWelcome(false)}
          />
        )}

        <CommandPalette
          open={paletteOpen}
          channels={channels}
          messagesMap={messagesMap}
          onSelectChannel={handleSelectChannel}
          onClose={() => setPaletteOpen(false)}
        />

        <CreateServerModal
          open={createServerOpen}
          onClose={() => setCreateServerOpen(false)}
          onCreateServer={handleCreateServer}
        />

        <InviteModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          onInviteSuccess={(name, phone) =>
            pushToast({
              title: `Invited ${name}`,
              detail: `Share ${window.location.origin} (${phone})`,
              tone: 'positive',
            })
          }
        />

        <NewChannelModal
          open={newChannelOpen}
          onClose={() => setNewChannelOpen(false)}
          onCreate={handleCreateChannel}
        />

        <DeleteConfirmModal
          target={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />

        <ProfileModal
          user={profileTarget ? usersMap[profileTarget.id] || profileTarget : null}
          currentUserId={currentUser.id}
          friendships={friendships}
          onClose={() => setProfileTarget(null)}
          onSaveProfile={handleSaveProfile}
          onStartDm={handleStartDm}
          onSendFriendRequest={handleSendFriendRequest}
          onRespondFriendRequest={handleRespondFriendRequest}
          onRemoveFriend={handleRemoveFriend}
        />

        <BottomSheet
          open={sheetOpen}
          title="Quick motion & theme"
          onClose={() => setSheetOpen(false)}
        >
          <p className="sheet-intro">
            Drag the top handle downward past 25% height or flick fast to dismiss.
          </p>
          <div className="sheet-controls">
            <div className="setting-row">
              <span>Theme ({theme})</span>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  const nextTheme = theme === 'dark' ? 'light' : 'dark';
                  updateAppearancePrefs(
                    { theme: nextTheme },
                    `Switched to ${nextTheme === 'dark' ? 'Dark Studio' : 'Light Paper'}`
                  );
                }}
              >
                Switch to {theme === 'dark' ? 'light' : 'dark'}
              </button>
            </div>
            <div className="setting-row">
              <span>Reduced motion</span>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                className={`bouncy-switch ${reducedMotion ? 'is-on' : ''}`}
                onClick={() => updateAppearancePrefs({ reducedMotion: !reducedMotion })}
              >
                <span className="switch-thumb" />
              </button>
            </div>
          </div>
        </BottomSheet>
      </div>
    </TooltipProvider>
  );
}
