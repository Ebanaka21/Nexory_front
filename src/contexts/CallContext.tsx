/**
 * CallContext — global call state that survives page navigation.
 *
 * Manages the entire WebRTC lifecycle:
 *   - active call (peer connection, streams, ICE)
 *   - incoming call notifications
 *   - reconnect timer on `disconnected` state
 *   - hard failure cleanup on `failed` state
 *   - beforeunload warning when a call is active
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Conversation } from '../api/conversations';
import { useWebSocket } from '../hooks/useWebSocket';
import {
  AudioCore,
  VoiceProcessingModule,
  optimizeSdpForVoice,
  VOICE_CALL_CONSTRAINTS,
} from '../utils/audio';
import {
  answerCall,
  declineCall as apiDeclineCall,
  endCall as apiEndCall,
  getCallConfig,
  initiateCall,
  sendIceCandidate,
} from '../api/calls';
import {
  CALL_ICE_SERVERS,
  getSdpString,
  serializeSdpPayload,
  setRemoteDescriptionSafely,
} from '../components/chat/messageDialog.helpers';
import type { ActiveCallState } from '../components/chat/messageDialog.types';
import type { User } from '../types/types';

// ─── Public types ────────────────────────────────────────────────────────────

export interface CallParticipant {
  id: number;
  username: string;
  avatar?: string | null;
}

export interface IncomingCallState {
  callId: number;
  caller: CallParticipant;
  sdpOffer: string;
}

export interface CallContextValue {
  activeCall: ActiveCallState | null;
  incomingCall: IncomingCallState | null;
  /** Who we are currently in a call with (set on start/accept, cleared on end). */
  callFriend: CallParticipant | null;
  /** True while WebRTC is in 'disconnected' state trying to recover. */
  isReconnecting: boolean;
  /** True when the full call dialog is collapsed to the mini floating bar. */
  isCallMinimized: boolean;
  setCallMinimized: (v: boolean) => void;
  handleStartCall: (conversation: Conversation, friend: CallParticipant) => Promise<void>;
  handleAcceptIncoming: () => Promise<void>;
  handleDeclineIncoming: (callIdOverride?: number) => Promise<void>;
  handleEndActiveCall: () => Promise<void>;
}

// ─── Context ─────────────────────────────────────────────────────────────────

const CallContext = createContext<CallContextValue | null>(null);

export function useCallContext(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCallContext must be used within <CallProvider>');
  return ctx;
}

// ─── Provider ────────────────────────────────────────────────────────────────

interface CallProviderProps {
  user: User | null;
  children: React.ReactNode;
}

export function CallProvider({ user, children }: CallProviderProps) {
  const { subscribe } = useWebSocket(user);

  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallState | null>(null);
  const [callFriend, setCallFriend] = useState<CallParticipant | null>(null);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isCallMinimized, setIsCallMinimized] = useState(false);

  const callPeerRef = useRef<RTCPeerConnection | null>(null);
  const activeCallIdRef = useRef<number | null>(null);
  const remoteCallStreamRef = useRef<MediaStream | null>(null);
  const pendingLocalIceRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingRemoteIceRef = useRef<Map<number, RTCIceCandidateInit[]>>(new Map());
  const endingCallRef = useRef(false);
  const waitingForAnswerRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Beforeunload warning ────────────────────────────────────────────────

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!activeCallIdRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // ── Helpers ─────────────────────────────────────────────────────────────

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const cleanupPeerConnection = useCallback(() => {
    const peer = callPeerRef.current;
    if (!peer) return;
    peer.onicecandidate = null;
    peer.ontrack = null;
    peer.onconnectionstatechange = null;
    peer.onnegotiationneeded = null;
    peer.close();
    callPeerRef.current = null;
  }, []);

  const cleanupActiveCall = useCallback(() => {
    clearReconnectTimer();
    AudioCore.getInstance().unuse('voice');
    setIsReconnecting(false);
    setCallFriend(null);
    setIsCallMinimized(false);

    setActiveCall(prev => {
      prev?.stream.getTracks().forEach(t => t.stop());
      return null;
    });

    activeCallIdRef.current = null;
    waitingForAnswerRef.current = false;
    remoteCallStreamRef.current = null;
    pendingLocalIceRef.current = [];
    pendingRemoteIceRef.current.clear();
    cleanupPeerConnection();
  }, [cleanupPeerConnection, clearReconnectTimer]);

  const queueRemoteIce = useCallback((callId: number, candidate: RTCIceCandidateInit) => {
    const queued = pendingRemoteIceRef.current.get(callId) ?? [];
    queued.push(candidate);
    pendingRemoteIceRef.current.set(callId, queued);
  }, []);

  const flushPendingRemoteIce = useCallback(async (callId: number) => {
    const peer = callPeerRef.current;
    if (!peer || activeCallIdRef.current !== callId || !peer.remoteDescription) return;
    const queued = pendingRemoteIceRef.current.get(callId);
    if (!queued?.length) return;
    pendingRemoteIceRef.current.delete(callId);
    for (const candidate of queued) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale candidates
      }
    }
  }, []);

  const addRemoteIceCandidate = useCallback(
    async (callId: number, candidate: RTCIceCandidateInit) => {
      const peer = callPeerRef.current;
      if (!peer || activeCallIdRef.current !== callId || !peer.remoteDescription) {
        queueRemoteIce(callId, candidate);
        return;
      }
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        queueRemoteIce(callId, candidate);
      }
    },
    [queueRemoteIce],
  );

  const flushPendingLocalIce = useCallback((callId: number) => {
    const queued = pendingLocalIceRef.current;
    if (!queued.length) return;
    pendingLocalIceRef.current = [];
    queued.forEach(candidate => {
      sendIceCandidate(callId, candidate).catch(console.error);
    });
  }, []);

  // ── Peer connection factory ──────────────────────────────────────────────

  const createCallPeerConnection = useCallback(
    (iceServers?: RTCIceServer[]) => {
      cleanupPeerConnection();
      remoteCallStreamRef.current = null;

      const peer = new RTCPeerConnection({ iceServers: iceServers ?? CALL_ICE_SERVERS });
      callPeerRef.current = peer;

      peer.ontrack = event => {
        const remoteStream = event.streams?.[0] ?? null;
        if (!remoteStream) return;
        remoteCallStreamRef.current = remoteStream;
        setActiveCall(prev => (prev ? { ...prev, remoteStream, status: 'connected' } : prev));
        clearReconnectTimer();
        setIsReconnecting(false);
      };

      peer.onicecandidate = event => {
        if (!event.candidate) return;
        const callId = activeCallIdRef.current;
        const candidate = event.candidate.toJSON();
        if (!callId) {
          pendingLocalIceRef.current.push(candidate);
          return;
        }
        sendIceCandidate(callId, candidate).catch(console.error);
      };

      peer.onconnectionstatechange = () => {
        const state = peer.connectionState;

        if (state === 'connected') {
          clearReconnectTimer();
          setIsReconnecting(false);
          setActiveCall(prev => (prev ? { ...prev, status: 'connected' } : prev));
          return;
        }

        if (state === 'disconnected') {
          // WebRTC may recover on its own — give it 10 seconds before ending.
          setIsReconnecting(true);
          clearReconnectTimer();
          reconnectTimerRef.current = setTimeout(() => {
            if (
              callPeerRef.current?.connectionState !== 'connected' &&
              activeCallIdRef.current &&
              !endingCallRef.current
            ) {
              const id = activeCallIdRef.current;
              endingCallRef.current = true;
              apiEndCall(id)
                .catch(() => {})
                .finally(() => {
                  cleanupActiveCall();
                  endingCallRef.current = false;
                });
            }
          }, 10_000);
          return;
        }

        if (state === 'failed' && activeCallIdRef.current && !endingCallRef.current) {
          clearReconnectTimer();
          const id = activeCallIdRef.current;
          endingCallRef.current = true;
          apiEndCall(id)
            .catch(() => {})
            .finally(() => {
              cleanupActiveCall();
              endingCallRef.current = false;
            });
        }
      };

      return peer;
    },
    [cleanupPeerConnection, cleanupActiveCall, clearReconnectTimer],
  );

  // ── Call actions ─────────────────────────────────────────────────────────

  const handleEndActiveCall = useCallback(async () => {
    const callId = activeCallIdRef.current;
    if (!callId || endingCallRef.current) {
      cleanupActiveCall();
      return;
    }
    endingCallRef.current = true;
    try {
      await apiEndCall(callId);
    } catch {
      // ignore network race when call already ended remotely
    } finally {
      cleanupActiveCall();
      endingCallRef.current = false;
    }
  }, [cleanupActiveCall]);

  const handleStartCall = useCallback(
    async (conversation: Conversation, friend: CallParticipant) => {
      if (activeCallIdRef.current) {
        console.warn('[Call] Already in a call, ignoring start request');
        return;
      }

      console.log('[Call] Starting call to', friend.username, 'in conversation', conversation.id);
      let localStream: MediaStream | null = null;
      try {
        console.log('[Call] Requesting microphone...');
        const [stream, callCfg] = await Promise.all([
          navigator.mediaDevices.getUserMedia(VOICE_CALL_CONSTRAINTS),
          getCallConfig().catch((e) => { console.warn('[Call] getCallConfig failed (non-fatal):', e); return null; }),
        ]);
        localStream = stream;
        console.log('[Call] Microphone obtained, tracks:', stream.getTracks().length, '| callCfg:', callCfg);

        console.log('[Call] Setting up audio processing...');
        const engine = AudioCore.getInstance().use('voice', new VoiceProcessingModule());
        const processedStream = await engine.process(localStream);
        console.log('[Call] Audio processing ready, processed tracks:', processedStream.getTracks().length);

        console.log('[Call] Creating peer connection...');
        const peer = createCallPeerConnection(callCfg?.ice_servers);
        processedStream.getTracks().forEach(track => peer.addTrack(track, processedStream));

        console.log('[Call] Creating SDP offer...');
        const offer = await peer.createOffer();
        const sdpOptions = callCfg
          ? {
              maxAverageBitrate: callCfg.bitrate_kbps * 1000,
              useDtx: callCfg.enable_dtx,
              useInbandFec: callCfg.enable_fec,
              ptimeMs: callCfg.ptime_ms,
            }
          : undefined;
        const optimizedOffer = { ...offer, sdp: optimizeSdpForVoice(offer.sdp || '', sdpOptions) };
        await peer.setLocalDescription(optimizedOffer);
        waitingForAnswerRef.current = true;

        const offerSdp = getSdpString(optimizedOffer);
        if (!offerSdp) throw new Error('SDP offer is empty');
        console.log('[Call] SDP offer created, length:', offerSdp.length);

        console.log('[Call] Sending call initiation to server...');
        const response = await initiateCall(conversation.id, friend.id, offerSdp);
        console.log('[Call] Server response:', response);

        const callId = Number(response.call_id);
        if (!Number.isFinite(callId) || callId <= 0) throw new Error(`Invalid call id: ${String(response.call_id)}`);

        console.log('[Call] Call initiated, callId:', callId, '— opening call dialog');
        activeCallIdRef.current = callId;
        setCallFriend(friend);
        setActiveCall({
          callId,
          stream: localStream,
          remoteStream: remoteCallStreamRef.current,
          status: 'connecting',
          role: 'caller',
        });
        flushPendingLocalIce(callId);
      } catch (err) {
        console.error('[Call] Failed to start call:', err);
        localStream?.getTracks().forEach(t => t.stop());
        cleanupActiveCall();
      }
    },
    [cleanupActiveCall, createCallPeerConnection, flushPendingLocalIce],
  );

  const handleAcceptIncoming = useCallback(async () => {
    if (!incomingCall || activeCallIdRef.current) return;

    let localStream: MediaStream | null = null;
    try {
      const [stream, callCfg] = await Promise.all([
        navigator.mediaDevices.getUserMedia(VOICE_CALL_CONSTRAINTS),
        getCallConfig().catch(() => null),
      ]);
      localStream = stream;

      const engine = AudioCore.getInstance().use('voice', new VoiceProcessingModule());
      const processedStream = await engine.process(localStream);

      const peer = createCallPeerConnection(callCfg?.ice_servers);
      processedStream.getTracks().forEach(track => peer.addTrack(track, processedStream));

      activeCallIdRef.current = incomingCall.callId;
      setCallFriend(incomingCall.caller);
      setActiveCall({
        callId: incomingCall.callId,
        stream: localStream,
        remoteStream: remoteCallStreamRef.current,
        status: 'connecting',
        role: 'callee',
      });

      await setRemoteDescriptionSafely(peer, incomingCall.sdpOffer, 'offer');
      await flushPendingRemoteIce(incomingCall.callId);

      const answer = await peer.createAnswer();
      const sdpOptions = callCfg
        ? {
            maxAverageBitrate: callCfg.bitrate_kbps * 1000,
            useDtx: callCfg.enable_dtx,
            useInbandFec: callCfg.enable_fec,
            ptimeMs: callCfg.ptime_ms,
          }
        : undefined;
      const optimizedAnswer = {
        ...answer,
        sdp: optimizeSdpForVoice(answer.sdp || '', sdpOptions),
      };
      await peer.setLocalDescription(optimizedAnswer);

      const answerSdp = getSdpString(optimizedAnswer);
      if (!answerSdp) throw new Error('SDP answer is empty');

      await answerCall(incomingCall.callId, answerSdp);
      setIncomingCall(null);
      flushPendingLocalIce(incomingCall.callId);
    } catch (err) {
      console.error('Failed to accept call:', err);
      localStream?.getTracks().forEach(t => t.stop());
      cleanupActiveCall();
      setIncomingCall(null);
    }
  }, [
    incomingCall,
    cleanupActiveCall,
    createCallPeerConnection,
    flushPendingLocalIce,
    flushPendingRemoteIce,
  ]);

  const handleDeclineIncoming = useCallback(
    async (callIdOverride?: number) => {
      const callId = callIdOverride ?? incomingCall?.callId;
      if (!callId) return;
      try {
        await apiDeclineCall(callId);
      } catch {
        // ignore
      }
      setIncomingCall(prev => (prev?.callId === callId ? null : prev));
    },
    [incomingCall?.callId],
  );

  // ── WebSocket subscriptions ──────────────────────────────────────────────

  useEffect(() => {
    const unsubIncoming = subscribe('call:incoming', payload => {
      const data = payload as Record<string, unknown>;
      const callId = Number(data.call_id);
      if (!Number.isFinite(callId)) return;

      if (activeCallIdRef.current) {
        apiDeclineCall(callId).catch(() => {});
        return;
      }

      setIncomingCall({
        callId,
        caller: data.caller as CallParticipant,
        sdpOffer: serializeSdpPayload(data.sdp_offer),
      });
    });

    const unsubAnswered = subscribe('call:answered', payload => {
      const data = payload as Record<string, unknown>;
      const callId = Number(data.call_id);
      if (!Number.isFinite(callId) || callId !== activeCallIdRef.current) return;
      if (!waitingForAnswerRef.current) return;

      const peer = callPeerRef.current;
      if (!peer || peer.signalingState !== 'have-local-offer') return;
      waitingForAnswerRef.current = false;

      void (async () => {
        try {
          await setRemoteDescriptionSafely(peer, data.sdp_answer, 'answer');
          await flushPendingRemoteIce(callId);
        } catch {
          // ignore race
        }
      })();
    });

    const unsubDeclined = subscribe('call:declined', payload => {
      const data = payload as Record<string, unknown>;
      const callId = Number(data.call_id);
      if (Number.isFinite(callId) && activeCallIdRef.current && callId !== activeCallIdRef.current)
        return;
      cleanupActiveCall();
    });

    const unsubEnded = subscribe('call:ended', payload => {
      const data = payload as Record<string, unknown>;
      const callId = Number(data.call_id);
      if (Number.isFinite(callId) && activeCallIdRef.current && callId !== activeCallIdRef.current)
        return;
      cleanupActiveCall();
    });

    const unsubIce = subscribe('call:ice_candidate', payload => {
      const data = payload as Record<string, unknown>;
      const callId = Number(data.call_id);
      if (!Number.isFinite(callId)) return;

      const candidate = data.candidate as RTCIceCandidateInit | undefined;
      if (!candidate || typeof candidate.candidate !== 'string') return;

      addRemoteIceCandidate(callId, candidate).catch(console.error);
    });

    return () => {
      unsubIncoming?.();
      unsubAnswered?.();
      unsubDeclined?.();
      unsubEnded?.();
      unsubIce?.();
    };
  }, [subscribe, addRemoteIceCandidate, cleanupActiveCall, flushPendingRemoteIce]);

  // ── Cleanup on logout ────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (activeCallIdRef.current) {
        apiEndCall(activeCallIdRef.current).catch(() => {});
      }
      cleanupActiveCall();
    };
  }, [cleanupActiveCall]);

  // ── Context value ────────────────────────────────────────────────────────

  return (
    <CallContext.Provider
      value={{
        activeCall,
        incomingCall,
        callFriend,
        isReconnecting,
        isCallMinimized,
        setCallMinimized: setIsCallMinimized,
        handleStartCall,
        handleAcceptIncoming,
        handleDeclineIncoming,
        handleEndActiveCall,
      }}
    >
      {children}
    </CallContext.Provider>
  );
}
