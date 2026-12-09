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

/**
 * Mobile WebRTC Voice Manager for Phone <-> Web and Phone <-> Phone calls.
 * Uses react-native-webrtc + Socket.IO signaling + free Google STUN (and optional TURN).
 */
export function createMobileVoiceManager(socket, { onNotice }) {
  const PeerConn = webrtcLib?.RTCPeerConnection || globalThis.RTCPeerConnection;
  const SessDesc = webrtcLib?.RTCSessionDescription || globalThis.RTCSessionDescription;
  const IceCand = webrtcLib?.RTCIceCandidate || globalThis.RTCIceCandidate;
  const mediaDevices = webrtcLib?.mediaDevices || globalThis.navigator?.mediaDevices;
  const hasNativeRtc = Boolean(PeerConn && mediaDevices?.getUserMedia);

  const peers = new Map(); // socketId -> RTCPeerConnection
  const remoteStreams = new Map(); // socketId -> MediaStream
  let localStream = null;
  let isDeafened = false;

  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  if (process.env.EXPO_PUBLIC_TURN_URL) {
    iceServers.push({
      urls: process.env.EXPO_PUBLIC_TURN_URL,
      username: process.env.EXPO_PUBLIC_TURN_USERNAME || '',
      credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL || '',
    });
  }

  async function requestAndroidMicPermission() {
    if (Platform.OS !== 'android') return true;
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message: 'Chattingo needs microphone access for voice channels.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      }
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }

  async function ensureMic(muted) {
    if (!hasNativeRtc) return null;
    if (localStream) return localStream;
    try {
      const ok = await requestAndroidMicPermission();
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
    remoteStreams.delete(remoteSocketId);
  }

  return {
    isNativeAudioSupported: hasNativeRtc,

    async joinRoom(channelId, muted = false, deafened = false) {
      isDeafened = deafened;
      await ensureMic(muted);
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
      if (!hasNativeRtc || !SessDesc) return;
      const pc = createPeer(fromSocketId);
      if (!pc) return;
      if (signal.type === 'sdp') {
        await pc.setRemoteDescription(new SessDesc(signal.sdp));
        if (signal.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            toSocketId: fromSocketId,
            signal: { type: 'sdp', sdp: pc.localDescription },
          });
        }
      } else if (signal.type === 'candidate' && signal.candidate && IceCand) {
        try {
          await pc.addIceCandidate(new IceCand(signal.candidate));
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
