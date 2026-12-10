/**
 * Free WebRTC Voice Channel Manager using Socket.IO signaling + dynamic STUN/TURN.
 * Supports nearby LAN/direct peers and long-distance relay peers via /api/voice/ice,
 * with ICE candidate queuing, glare resolution, and automatic ICE restarts.
 */
const FALLBACK_STUN = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export function createVoiceManager(socket, { onStatusToast, onAudioState, getIceServers } = {}) {
  const peers = new Map(); // socketId -> RTCPeerConnection
  const pendingCandidates = new Map(); // socketId -> RTCIceCandidateInit[]
  const remoteAudios = new Map(); // socketId -> HTMLAudioElement
  const restartedPeers = new Set();
  let localStream = null;
  let isDeafened = false;

  let activeIceServers = buildFallbackIceServers();
  let hasTurnServer = Boolean(import.meta.env.VITE_TURN_URL);
  let lastIceFetchAt = 0;

  function buildFallbackIceServers() {
    const list = [...FALLBACK_STUN];
    if (import.meta.env.VITE_TURN_URL) {
      list.push({
        urls: import.meta.env.VITE_TURN_URL,
        username: import.meta.env.VITE_TURN_USERNAME || '',
        credential: import.meta.env.VITE_TURN_CREDENTIAL || '',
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
        hasTurnServer = Boolean(data.hasTurn || import.meta.env.VITE_TURN_URL);
        lastIceFetchAt = Date.now();
      }
    } catch {
      // Keep fallback STUN servers if /api/voice/ice fails
    }
    return activeIceServers;
  }

  async function ensureMicrophone(muted) {
    if (localStream) return localStream;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
      localStream = stream;
      onAudioState?.({ hasMic: true });
      return stream;
    } catch {
      onAudioState?.({ hasMic: false });
      onStatusToast?.({
        title: 'Joined voice as listener',
        detail: 'Microphone access unavailable — audio output remains active',
        tone: 'neutral',
      });
      return null;
    }
  }

  async function flushPendingCandidates(remoteSocketId, pc) {
    const queued = pendingCandidates.get(remoteSocketId);
    if (!queued || queued.length === 0) return;
    pendingCandidates.delete(remoteSocketId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidate after ICE restart/close
      }
    }
  }

  function createPeerConnection(remoteSocketId) {
    if (peers.has(remoteSocketId)) return peers.get(remoteSocketId);

    const pc = new RTCPeerConnection({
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
      let audioEl = remoteAudios.get(remoteSocketId);
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.muted = isDeafened;
        remoteAudios.set(remoteSocketId, audioEl);
      }
      audioEl.srcObject = event.streams?.[0] || new MediaStream([event.track]);
      audioEl.play().catch(() => {});
    };

    pc.oniceconnectionstatechange = async () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        restartedPeers.delete(remoteSocketId);
      } else if (pc.iceConnectionState === 'failed') {
        if (!restartedPeers.has(remoteSocketId) && socket.id > remoteSocketId) {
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
          onStatusToast?.({
            title: 'Long-distance voice blocked by firewall',
            detail: 'Add free TURN env keys on Render to relay calls across networks',
            tone: 'neutral',
          });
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
    const audioEl = remoteAudios.get(remoteSocketId);
    if (audioEl) {
      audioEl.srcObject = null;
      remoteAudios.delete(remoteSocketId);
    }
  }

  async function joinRoom(channelId, muted = false) {
    await Promise.all([ensureMicrophone(muted), refreshIceServers()]);
    socket.emit('voice:join', { channelId, muted });
  }

  function leaveRoom() {
    socket.emit('voice:leave');
    Array.from(peers.keys()).forEach(cleanupPeer);
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      localStream = null;
    }
  }

  function setMuted(muted) {
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    }
    socket.emit('voice:mute', { muted });
  }

  function setDeafened(deafened) {
    isDeafened = deafened;
    remoteAudios.forEach((audioEl) => {
      audioEl.muted = deafened;
    });
  }

  async function handlePeersList(peerList) {
    await refreshIceServers();
    for (const peer of peerList) {
      const pc = createPeerConnection(peer.socketId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      socket.emit('voice:signal', {
        toSocketId: peer.socketId,
        signal: { type: 'sdp', sdp: pc.localDescription },
      });
    }
  }

  async function handleSignal({ fromSocketId, signal }) {
    await refreshIceServers();
    const pc = createPeerConnection(fromSocketId);
    if (signal.type === 'sdp') {
      const isOffer = signal.sdp.type === 'offer';
      if (isOffer && pc.signalingState !== 'stable') {
        const isPolite = (socket.id || '') < fromSocketId;
        if (!isPolite) return;
        try {
          await pc.setLocalDescription({ type: 'rollback' });
        } catch {
          // Ignore if rollback unavailable
        }
      }
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      await flushPendingCandidates(fromSocketId, pc);
      if (isOffer) {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('voice:signal', {
          toSocketId: fromSocketId,
          signal: { type: 'sdp', sdp: pc.localDescription },
        });
      }
    } else if (signal.type === 'candidate' && signal.candidate) {
      if (pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } catch {
          // Ignore stale candidate
        }
      } else {
        const q = pendingCandidates.get(fromSocketId) || [];
        q.push(signal.candidate);
        pendingCandidates.set(fromSocketId, q);
      }
    }
  }

  function handlePeerLeft(socketId) {
    cleanupPeer(socketId);
  }

  return {
    joinRoom,
    leaveRoom,
    setMuted,
    setDeafened,
    handlePeersList,
    handleSignal,
    handlePeerLeft,
  };
}
