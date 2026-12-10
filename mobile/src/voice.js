import { PermissionsAndroid, Platform } from 'react-native';

let webrtcLib = null;
try {
  webrtcLib = require('react-native-webrtc');
  if (typeof webrtcLib.registerGlobals === 'function') {
    webrtcLib.registerGlobals();
  }
} catch {
  webrtcLib = null;
}

let InCallManager = null;
try {
  const mod = require('react-native-incall-manager');
  InCallManager = mod.default || mod;
} catch {
  InCallManager = null;
}

let BackgroundService = null;
try {
  const mod = require('react-native-background-actions');
  BackgroundService = mod.default || mod;
} catch {
  BackgroundService = null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const FALLBACK_STUN = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

/**
 * Mobile WebRTC Voice Manager for Phone <-> Web and Phone <-> Phone calls.
 * Supports nearby LAN and long-distance TURN relay via /api/voice/ice,
 * ICE candidate queuing, ICE restart, Speaker <-> Earpiece audio routing,
 * and Android background Foreground Service keep-alive.
 */
export function createMobileVoiceManager(socket, { onNotice, getIceServers } = {}) {
  const PeerConn = webrtcLib?.RTCPeerConnection || globalThis.RTCPeerConnection;
  const SessDesc = webrtcLib?.RTCSessionDescription || globalThis.RTCSessionDescription;
  const IceCand = webrtcLib?.RTCIceCandidate || globalThis.RTCIceCandidate;
  const mediaDevices = webrtcLib?.mediaDevices || globalThis.navigator?.mediaDevices;
  const hasNativeRtc = Boolean(PeerConn && mediaDevices?.getUserMedia);

  const peers = new Map();
  const pendingCandidates = new Map();
  const remoteStreams = new Map();
  const restartedPeers = new Set();
  let localStream = null;
  let isDeafened = false;
  let keepAliveActive = false;

  let activeIceServers = buildFallbackIceServers();
  let hasTurnServer = Boolean(process.env.EXPO_PUBLIC_TURN_URL);
  let lastIceFetchAt = 0;

  function buildFallbackIceServers() {
    const list = [...FALLBACK_STUN];
    if (process.env.EXPO_PUBLIC_TURN_URL) {
      list.push({
        urls: process.env.EXPO_PUBLIC_TURN_URL,
        username: process.env.EXPO_PUBLIC_TURN_USERNAME || '',
        credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL || '',
      });
    }
    return list;
  }

  async function refreshIceServers() {
    if (!getIceServers) return activeIceServers;
    if (Date.now() - lastIceFetchAt < 5 * 60_000 && activeIceServers.length > 0) {
      return activeIceServers;
    }
    try {
      const data = await getIceServers();
      if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
        activeIceServers = data.iceServers;
        hasTurnServer = Boolean(data.hasTurn || process.env.EXPO_PUBLIC_TURN_URL);
        lastIceFetchAt = Date.now();
      }
    } catch {
      // Keep fallback STUN servers if /api/voice/ice fails
    }
    return activeIceServers;
  }

  async function requestAndroidAudioPermissions() {
    if (Platform.OS !== 'android') return true;
    const reqs = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    if (Platform.Version >= 33 && PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) {
      reqs.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }
    const res = await PermissionsAndroid.requestMultiple(reqs);
    return res[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
  }

  async function ensureMic(muted) {
    if (!hasNativeRtc) return null;
    if (localStream) return localStream;
    try {
      const ok = await requestAndroidAudioPermissions();
      if (!ok) {
        onNotice?.('Joined as listener (microphone permission denied)');
        return null;
      }
      const stream = await mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
      localStream = stream;
      return stream;
    } catch {
      onNotice?.('Joined voice as listener (mic unavailable)');
      return null;
    }
  }

  async function startForegroundKeepAlive(roomName) {
    if (Platform.OS !== 'android' || !BackgroundService) return;
    try {
      if (BackgroundService.isRunning()) {
        await BackgroundService.stop();
      }
      keepAliveActive = true;
      await BackgroundService.start(
        async () => {
          while (keepAliveActive && BackgroundService.isRunning()) {
            await sleep(4000);
          }
        },
        {
          taskName: 'ChattingoVoice',
          taskTitle: 'Chattingo Voice Active',
          taskDesc: `${roomName || 'Voice room'} · Running in background`,
          taskIcon: { name: 'ic_launcher', type: 'mipmap' },
          color: '#e87b35',
          linkingURI: 'chattingo://',
          parameters: {},
        }
      );
    } catch {
      // Non-fatal if OS blocks foreground notification
    }
  }

  async function stopForegroundKeepAlive() {
    keepAliveActive = false;
    if (Platform.OS !== 'android' || !BackgroundService) return;
    try {
      if (BackgroundService.isRunning()) {
        await BackgroundService.stop();
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  function applySpeakerRoute(speakerOn) {
    if (!InCallManager) return;
    try {
      InCallManager.setForceSpeakerphoneOn(Boolean(speakerOn));
      if (typeof InCallManager.setSpeakerphoneOn === 'function') {
        InCallManager.setSpeakerphoneOn(Boolean(speakerOn));
      }
    } catch {
      // Ignore audio route errors on unsupported simulators
    }
  }

  async function flushPendingCandidates(remoteSocketId, pc) {
    const queued = pendingCandidates.get(remoteSocketId);
    if (!queued || queued.length === 0 || !IceCand) return;
    pendingCandidates.delete(remoteSocketId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new IceCand(cand));
      } catch {
        // Ignore stale candidates
      }
    }
  }

  function createPeer(remoteSocketId) {
    if (!hasNativeRtc) return null;
    if (peers.has(remoteSocketId)) return peers.get(remoteSocketId);

    const pc = new PeerConn({
      iceServers: activeIceServers,
      iceCandidatePoolSize: 4,
    });
    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    } else if (typeof pc.addTransceiver === 'function') {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('voice:signal', {
          toSocketId: remoteSocketId,
          signal: { type: 'candidate', candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      const stream = event.streams?.[0];
      if (stream) {
        remoteStreams.set(remoteSocketId, stream);
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !isDeafened;
        });
      } else if (event.track) {
        event.track.enabled = !isDeafened;
      }
    };

    pc.oniceconnectionstatechange = async () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        restartedPeers.delete(remoteSocketId);
      } else if (pc.iceConnectionState === 'failed') {
        if (!restartedPeers.has(remoteSocketId) && (socket.id || '') > remoteSocketId) {
          restartedPeers.add(remoteSocketId);
          try {
            const offer = await pc.createOffer({ iceRestart: true, offerToReceiveAudio: true });
            await pc.setLocalDescription(offer);
            socket.emit('voice:signal', {
              toSocketId: remoteSocketId,
              signal: { type: 'sdp', sdp: pc.localDescription },
            });
            return;
          } catch {
            // Fall through to notice below
          }
        }
        if (!hasTurnServer) {
          onNotice?.('Network firewall blocked direct audio (TURN relay needed on Render)');
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'closed') {
        cleanupPeer(remoteSocketId);
      }
    };

    peers.set(remoteSocketId, pc);
    return pc;
  }

  function cleanupPeer(remoteSocketId) {
    restartedPeers.delete(remoteSocketId);
    pendingCandidates.delete(remoteSocketId);
    const pc = peers.get(remoteSocketId);
    if (pc) {
      pc.close();
      peers.delete(remoteSocketId);
    }
    remoteStreams.delete(remoteSocketId);
  }

  return {
    isNativeAudioSupported: hasNativeRtc,

    async joinRoom(channelId, muted = false, deafened = false, speakerOn = true, roomName = '') {
      isDeafened = deafened;
      await Promise.all([ensureMic(muted), refreshIceServers()]);

      if (InCallManager) {
        try {
          InCallManager.start({ media: 'audio', auto: true, ringback: '' });
          applySpeakerRoute(speakerOn);
        } catch {
          // Ignore audio manager error
        }
      }

      await startForegroundKeepAlive(roomName);
      socket.emit('voice:join', { channelId, muted });
      if (!hasNativeRtc) {
        onNotice?.('Connected to room (native WebRTC build required for mic)');
      }
    },

    leaveRoom() {
      socket.emit('voice:leave');
      Array.from(peers.keys()).forEach(cleanupPeer);
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        localStream = null;
      }
      if (InCallManager) {
        try {
          InCallManager.stop();
        } catch {
          // Ignore stop errors
        }
      }
      stopForegroundKeepAlive();
    },

    setMuted(muted) {
      if (localStream) {
        localStream.getAudioTracks().forEach((t) => {
          t.enabled = !muted;
        });
      }
      socket.emit('voice:mute', { muted });
    },

    setDeafened(deafened) {
      isDeafened = deafened;
      remoteStreams.forEach((stream) => {
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !deafened;
        });
      });
    },

    setSpeaker(speakerOn) {
      applySpeakerRoute(speakerOn);
    },

    async handlePeersList(peerList) {
      if (!hasNativeRtc) return;
      await refreshIceServers();
      for (const peer of peerList) {
        const pc = createPeer(peer.socketId);
        if (!pc) continue;
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        socket.emit('voice:signal', {
          toSocketId: peer.socketId,
          signal: { type: 'sdp', sdp: pc.localDescription },
        });
      }
    },

    async handleSignal({ fromSocketId, signal }) {
      if (!hasNativeRtc || !SessDesc) return;
      await refreshIceServers();
      const pc = createPeer(fromSocketId);
      if (!pc) return;
      if (signal.type === 'sdp') {
        const isOffer = signal.sdp.type === 'offer';
        if (isOffer && pc.signalingState !== 'stable') {
          const isPolite = (socket.id || '') < fromSocketId;
          if (!isPolite) return;
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // Ignore rollback if unsupported
          }
        }
        await pc.setRemoteDescription(new SessDesc(signal.sdp));
        await flushPendingCandidates(fromSocketId, pc);
        if (isOffer) {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            toSocketId: fromSocketId,
            signal: { type: 'sdp', sdp: pc.localDescription },
          });
        }
      } else if (signal.type === 'candidate' && signal.candidate && IceCand) {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          try {
            await pc.addIceCandidate(new IceCand(signal.candidate));
          } catch {
            // Ignore stale candidates
          }
        } else {
          const q = pendingCandidates.get(fromSocketId) || [];
          q.push(signal.candidate);
          pendingCandidates.set(fromSocketId, q);
        }
      }
    },

    handlePeerLeft(socketId) {
      cleanupPeer(socketId);
    },
  };
}
