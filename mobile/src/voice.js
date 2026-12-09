/**
 * Mobile WebRTC Voice Manager.
 * - When `react-native-webrtc` (`registerGlobals()`) is active in an Expo Development Build,
 *   globalThis.RTCPeerConnection and navigator.mediaDevices stream real two-way audio
 *   with Web and Mobile peers via Socket.IO signaling.
 * - In Expo Go (no native WebRTC C++), gracefully syncs voice room state without crashing.
 */
export function createMobileVoiceManager(socket, { onNotice }) {
  const PeerConn = globalThis.RTCPeerConnection;
  const mediaDevices = globalThis.navigator?.mediaDevices;
  const hasNativeRtc = Boolean(PeerConn && mediaDevices?.getUserMedia);

  const peers = new Map();
  let localStream = null;
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  async function ensureMic(muted) {
    if (!hasNativeRtc) return null;
    if (localStream) return localStream;
    try {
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

  function createPeer(remoteSocketId) {
    if (!hasNativeRtc) return null;
    if (peers.has(remoteSocketId)) return peers.get(remoteSocketId);

    const pc = new PeerConn({ iceServers });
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

    peers.set(remoteSocketId, pc);
    return pc;
  }

  function cleanupPeer(remoteSocketId) {
    const pc = peers.get(remoteSocketId);
    if (pc) {
      pc.close();
      peers.delete(remoteSocketId);
    }
  }

  return {
    isNativeAudioSupported: hasNativeRtc,

    async joinRoom(channelId, muted = false) {
      await ensureMic(muted);
      socket.emit('voice:join', { channelId, muted });
      if (!hasNativeRtc) {
        onNotice?.('Connected to room (use Expo Dev Build + react-native-webrtc for mobile mic)');
      }
    },

    leaveRoom() {
      socket.emit('voice:leave');
      Array.from(peers.keys()).forEach(cleanupPeer);
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        localStream = null;
      }
    },

    setMuted(muted) {
      if (localStream) {
        localStream.getAudioTracks().forEach((t) => {
          t.enabled = !muted;
        });
      }
      socket.emit('voice:mute', { muted });
    },

    async handlePeersList(peerList) {
      if (!hasNativeRtc) return;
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
      if (!hasNativeRtc || !globalThis.RTCSessionDescription) return;
      const pc = createPeer(fromSocketId);
      if (!pc) return;
      if (signal.type === 'sdp') {
        await pc.setRemoteDescription(new globalThis.RTCSessionDescription(signal.sdp));
        if (signal.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            toSocketId: fromSocketId,
            signal: { type: 'sdp', sdp: pc.localDescription },
          });
        }
      } else if (signal.type === 'candidate' && signal.candidate && globalThis.RTCIceCandidate) {
        try {
          await pc.addIceCandidate(new globalThis.RTCIceCandidate(signal.candidate));
        } catch {
          // Ignore stale candidates
        }
      }
    },

    handlePeerLeft(socketId) {
      cleanupPeer(socketId);
    },
  };
}
