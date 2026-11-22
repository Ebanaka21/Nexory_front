/**
 * VoiceProcessingModule — real-time call audio pipeline.
 *
 * Attach to AudioCore via: AudioCore.getInstance().use('voice', new VoiceProcessingModule())
 * Detach when the call ends: AudioCore.getInstance().unuse('voice')
 *
 * Calls and voice messages use different processing:
 * - Calls:         browser WebRTC audio processing + lightweight WebAudio shaping (this module).
 * - Voice messages: server-side ffmpeg pipeline in rust-voice-engine.
 */

import type { AudioModule } from '../core';

const WORKLET_CODE = /* js */ `
class SoftExpanderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.noiseFloor = 0.004;
    this.envelope = 0;
    this.gain = 1.0;
    this.holdSamples = 0;
    this.quietFrames = 0;
  }

  process(inputs, outputs) {
    const input = inputs[0]?.[0];
    const output = outputs[0]?.[0];
    if (!input || !output) return true;

    const len = input.length;
    let sum = 0;
    for (let i = 0; i < len; i += 1) {
      sum += input[i] * input[i];
    }
    const rms = Math.sqrt(sum / len);

    const envCoef = rms > this.envelope ? 0.24 : 0.008;
    this.envelope += (rms - this.envelope) * envCoef;

    const threshold = this.noiseFloor * 2.8;
    if (rms < threshold * 1.2) {
      this.quietFrames += 1;
      if (this.quietFrames > 14) {
        this.noiseFloor += (rms - this.noiseFloor) * 0.0002;
        if (this.noiseFloor < 0.001) this.noiseFloor = 0.001;
        if (this.noiseFloor > 0.05) this.noiseFloor = 0.05;
      }
    } else {
      this.quietFrames = 0;
    }

    const floorGain = 0.06;
    let targetGain = 1.0;
    if (this.envelope > threshold) {
      targetGain = 1.0;
      this.holdSamples = (sampleRate * 0.16) | 0;
    } else if (this.holdSamples > 0) {
      targetGain = 1.0;
      this.holdSamples -= len;
    } else {
      const ratio = this.envelope / Math.max(threshold, 0.00001);
      const curved = ratio * ratio;
      targetGain = floorGain + (1.0 - floorGain) * curved;
    }

    const gainUp = 0.05;
    const gainDown = 0.0025;
    for (let i = 0; i < len; i += 1) {
      const c = targetGain > this.gain ? gainUp : gainDown;
      this.gain += (targetGain - this.gain) * c;
      output[i] = input[i] * this.gain;
    }

    return true;
  }
}

registerProcessor('soft-expander', SoftExpanderProcessor);
`;

// Tracks which AudioContexts already have the worklet registered — avoids re-registration.
const registeredContexts = new WeakSet<AudioContext>();

// ─── Public types ─────────────────────────────────────────────────────────────

export interface VoiceSdpOptions {
  maxAverageBitrate?: number;
  useDtx?: boolean;
  useInbandFec?: boolean;
  ptimeMs?: number;
  maxPlaybackRate?: number;
}

// ─── SDP helpers (stateless utilities, no AudioContext needed) ────────────────

const DEFAULT_SDP_OPTIONS: Required<VoiceSdpOptions> = {
  maxAverageBitrate: 64000,
  useDtx: true,
  useInbandFec: true,
  ptimeMs: 20,
  maxPlaybackRate: 48000,
};

const clampNumber = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const resolveSdpOptions = (options?: VoiceSdpOptions): Required<VoiceSdpOptions> => ({
  maxAverageBitrate: clampNumber(
    Number.isFinite(options?.maxAverageBitrate)
      ? Number(options?.maxAverageBitrate)
      : DEFAULT_SDP_OPTIONS.maxAverageBitrate,
    16000,
    128000,
  ),
  useDtx: options?.useDtx ?? DEFAULT_SDP_OPTIONS.useDtx,
  useInbandFec: options?.useInbandFec ?? DEFAULT_SDP_OPTIONS.useInbandFec,
  ptimeMs: clampNumber(
    Number.isFinite(options?.ptimeMs) ? Number(options?.ptimeMs) : DEFAULT_SDP_OPTIONS.ptimeMs,
    10,
    60,
  ),
  maxPlaybackRate: clampNumber(
    Number.isFinite(options?.maxPlaybackRate)
      ? Number(options?.maxPlaybackRate)
      : DEFAULT_SDP_OPTIONS.maxPlaybackRate,
    8000,
    48000,
  ),
});

export function optimizeSdpForVoice(sdp: string, options?: VoiceSdpOptions): string {
  if (!sdp) return sdp;

  const resolved = resolveSdpOptions(options);
  const lines = sdp.split('\r\n');
  const out: string[] = [];
  let opusPT: string | null = null;
  let hasOpusFmtp = false;
  let inAudioSection = false;
  let audioSectionClosed = false;

  for (const line of lines) {
    const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (match) {
      opusPT = match[1];
      break;
    }
  }

  // Called exactly once when we finish writing the audio section.
  // Adds a=fmtp (if opus had none) and a=ptime into the audio section.
  const closeAudioSection = () => {
    if (audioSectionClosed) return;
    audioSectionClosed = true;
    if (opusPT && !hasOpusFmtp) {
      out.push(
        `a=fmtp:${opusPT} minptime=10;maxaveragebitrate=${resolved.maxAverageBitrate};stereo=0;sprop-stereo=0;usedtx=${
          resolved.useDtx ? 1 : 0
        };useinbandfec=${resolved.useInbandFec ? 1 : 0};cbr=0;maxplaybackrate=${
          resolved.maxPlaybackRate
        };sprop-maxcapturerate=${resolved.maxPlaybackRate}`,
      );
    }
    out.push(`a=ptime:${resolved.ptimeMs}`);
  };

  for (const line of lines) {
    if (!line) continue;

    // When a new m= section starts, close out the audio section first
    if (line.startsWith('m=')) {
      if (inAudioSection) closeAudioSection();
      inAudioSection = line.startsWith('m=audio');
    }

    if (line.startsWith('a=ptime:')) continue; // replaced by closeAudioSection

    if (opusPT && line.startsWith('m=audio')) {
      const parts = line.split(' ');
      if (parts.length > 3) {
        const header = parts.slice(0, 3);
        const payloads = parts.slice(3).filter((part) => part !== opusPT);
        out.push([...header, opusPT, ...payloads].join(' '));
        continue;
      }
    }

    if (opusPT && line.startsWith(`a=fmtp:${opusPT}`)) {
      hasOpusFmtp = true;
      // SDP requires "a=fmtp:<pt> <params>" — space between payload type and params.
      out.push(
        `a=fmtp:${opusPT} minptime=10;maxaveragebitrate=${resolved.maxAverageBitrate};stereo=0;sprop-stereo=0;usedtx=${
          resolved.useDtx ? 1 : 0
        };useinbandfec=${resolved.useInbandFec ? 1 : 0};cbr=0;maxplaybackrate=${
          resolved.maxPlaybackRate
        };sprop-maxcapturerate=${resolved.maxPlaybackRate}`,
      );
      continue;
    }

    out.push(line);
  }

  // If audio section was the last section, close it now
  if (inAudioSection) closeAudioSection();

  return out.join('\r\n') + '\r\n';
}

// ─── Media constraints ────────────────────────────────────────────────────────

export const VOICE_CALL_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
    sampleRate: 48000,
    sampleSize: 16,
  },
  video: false,
};

export const VOICE_MESSAGE_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
    sampleRate: 48000,
  },
  video: false,
};

// ─── Module ───────────────────────────────────────────────────────────────────

export class VoiceProcessingModule implements AudioModule {
  private ctx: AudioContext | null = null;
  private nodes: AudioNode[] = [];

  attach(ctx: AudioContext): void {
    this.ctx = ctx;
  }

  async process(inputStream: MediaStream): Promise<MediaStream> {
    if (!this.ctx) throw new Error('VoiceProcessingModule: call attach() before process()');

    this.disconnectNodes();

    const ctx = this.ctx;

    // AudioContext may be suspended after async getUserMedia (user-gesture context expires).
    // Await resume before building the audio graph — otherwise nodes process silence.
    if (ctx.state !== 'running') {
      try { await ctx.resume(); } catch { /* ignore — browser may still allow it */ }
    }

    const source = ctx.createMediaStreamSource(inputStream);

    const highPass = ctx.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 90;
    highPass.Q.value = 0.6;

    const lowPass = ctx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 7800;
    lowPass.Q.value = 0.7;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;

    const makeupGain = ctx.createGain();
    makeupGain.gain.value = 1.03;

    const destination = ctx.createMediaStreamDestination();

    source.connect(highPass);
    highPass.connect(lowPass);
    lowPass.connect(compressor);

    const canUseWorklet =
      typeof AudioWorkletNode !== 'undefined' &&
      !!ctx.audioWorklet &&
      typeof ctx.audioWorklet.addModule === 'function';

    let workletReady = registeredContexts.has(ctx);

    if (canUseWorklet && !workletReady) {
      const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      try {
        await ctx.audioWorklet.addModule(url);
        registeredContexts.add(ctx);
        workletReady = true;
      } catch (e) {
        // CSP or browser restriction — fall back to non-worklet path silently
        console.warn('[VoiceProcessingModule] AudioWorklet unavailable, using fallback:', e);
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    if (workletReady) {
      const expander = new AudioWorkletNode(ctx, 'soft-expander');
      compressor.connect(expander);
      expander.connect(makeupGain);
      this.nodes = [source, highPass, lowPass, compressor, expander, makeupGain, destination];
    } else {
      compressor.connect(makeupGain);
      this.nodes = [source, highPass, lowPass, compressor, makeupGain, destination];
    }

    makeupGain.connect(destination);
    return destination.stream;
  }

  detach(): void {
    this.disconnectNodes();
    this.ctx = null;
  }

  private disconnectNodes(): void {
    for (const node of this.nodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.nodes = [];
  }
}
