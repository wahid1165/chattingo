/**
 * Free WebRTC Voice Channel Manager using Socket.IO signaling + STUN/TURN.
 */
export function createVoiceManager(socket, { onStatusToast, onAudioState }) {
  const peers = new Map(); // socketId -> RTCPeerConnection
  const remoteAudios = new Map(); // socketId -> HTMLAudioElement
  let localStream = null;
  let isDeafened = false;

  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  if (import.meta.env.VITE_TURN_URL) {
    iceServers.push({
      urls: import.meta.env.VITE_TURN_URL,
      username: import.meta.env.VITE_TURN_USERNAME || '',
      credential: import.meta.env.VITE_TURN_CREDENTIAL || '',
    });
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

  function createPeerConnection(remoteSocketId) {
    if (peers.has(remoteSocketId)) return peers.get(remoteSocketId);

    const pc = new RTCPeerConnection({ iceServers });

    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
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
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        cleanupPeer(remoteSocketId);
      }
    };

    peers.set(remoteSocketId, pc);
    return pc;
  }

  function cleanupPeer(remoteSocketId) {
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
    await ensureMicrophone(muted);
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
    const pc = createPeerConnection(fromSocketId);
    if (signal.type === 'sdp') {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      if (signal.sdp.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('voice:signal', {
          toSocketId: fromSocketId,
          signal: { type: 'sdp', sdp: pc.localDescription },
        });
      }
    } else if (signal.type === 'candidate' && signal.candidate) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      } catch {
        // Ignore stale candidates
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
