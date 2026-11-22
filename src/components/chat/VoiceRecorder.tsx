import React, { useState, useRef, useCallback, useEffect } from 'react';
import { uploadVoiceMessage } from '../../api/voice';
import { AudioCore, VOICE_MESSAGE_CONSTRAINTS } from '../../utils/audio';

interface VoiceRecorderProps {
  conversationId: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSent: (message?: any) => void;
  onRecordingStart?: () => void;
  onRecordingStop?: () => void;
}

export default function VoiceRecorder({ conversationId, onSent, onRecordingStart, onRecordingStop }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [sending, setSending] = useState(false);
  const [waveformBars, setWaveformBars] = useState<number[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  // Source node must be tracked separately to disconnect it on cleanup
  const analyserSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animFrameRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      stopAllTracks();
      disconnectAnalyser();
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const stopAllTracks = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  };

  const disconnectAnalyser = () => {
    try { analyserSourceRef.current?.disconnect(); } catch { /* ok */ }
    try { analyserRef.current?.disconnect(); } catch { /* ok */ }
    analyserSourceRef.current = null;
    analyserRef.current = null;
  };

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(VOICE_MESSAGE_CONSTRAINTS);
      streamRef.current = stream;

      // Reuse shared AudioContext from AudioCore — no leak
      const ctx = AudioCore.getInstance().getContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserSourceRef.current = source;
      analyserRef.current = analyser;

      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.start(100);
      mediaRecorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setIsRecording(true);
      setDuration(0);
      setWaveformBars([]);
      onRecordingStart?.();

      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 200);

      const updateWaveform = () => {
        if (!analyserRef.current) return;
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length / 255;
        setWaveformBars(prev => [...prev.slice(-60), Math.max(0.05, avg)]);
        animFrameRef.current = requestAnimationFrame(updateWaveform);
      };
      updateWaveform();
    } catch (err) {
      console.error('Microphone access denied:', err);
    }
  }, [onRecordingStart]);

  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;

    return new Promise<{ blob: Blob; durationMs: number; waveform: number[] }>((resolve) => {
      const recorder = mediaRecorderRef.current!;
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        const durationMs = Date.now() - startTimeRef.current;
        const sampled = sampleWaveform(waveformBars, 64);
        resolve({ blob, durationMs, waveform: sampled });
      };
      recorder.stop();
      stopAllTracks();
      disconnectAnalyser();
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    });
  }, [waveformBars]);

  const handleSend = useCallback(async () => {
    onRecordingStop?.();
    const result = await stopRecording();
    if (!result || result.blob.size === 0) return;

    setIsRecording(false);
    setSending(true);

    try {
      const msg = await uploadVoiceMessage(conversationId, result.blob, result.durationMs, result.waveform);
      onSent(msg);
    } catch (err) {
      console.error('Failed to send voice message:', err);
    } finally {
      setSending(false);
      setWaveformBars([]);
    }
  }, [conversationId, onSent, onRecordingStop, stopRecording]);

  const handleCancel = useCallback(() => {
    onRecordingStop?.();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    stopAllTracks();
    disconnectAnalyser();
    if (timerRef.current) clearInterval(timerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setIsRecording(false);
    setDuration(0);
    setWaveformBars([]);
  }, [onRecordingStop]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!isRecording && !sending) {
    return (
      <button
        onClick={startRecording}
        className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 hover:bg-[#5865f2] text-[#8a8e94] hover:text-white transition-all"
        title="Голосовое сообщение"
      >
        <i className="bx bx-microphone text-xl" />
      </button>
    );
  }

  if (sending) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-2xl">
        <div className="w-4 h-4 border-2 border-[#5865f2] border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-[#8a8e94]">Отправка...</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-1 bg-white/5 rounded-2xl px-3 py-2">
      <button
        onClick={handleCancel}
        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 text-[#ed4245] transition-colors"
        title="Отмена"
      >
        <i className="bx bx-trash text-lg" />
      </button>

      <div className="w-2 h-2 rounded-full bg-[#ed4245] animate-pulse" />
      <span className="text-sm text-[#ed4245] font-mono w-10">{formatTime(duration)}</span>

      <div className="flex items-center gap-[2px] flex-1 h-8 overflow-hidden">
        {waveformBars.slice(-40).map((v, i) => (
          <div
            key={i}
            className="w-[3px] rounded-full bg-[#5865f2] transition-all duration-75"
            style={{ height: `${Math.max(4, v * 32)}px` }}
          />
        ))}
      </div>

      <button
        onClick={handleSend}
        className="w-10 h-10 flex items-center justify-center rounded-full bg-[#5865f2] hover:bg-[#4752c4] text-white transition-colors"
        title="Отправить"
      >
        <i className="bx bx-send text-lg" />
      </button>
    </div>
  );
}

function sampleWaveform(data: number[], targetLength: number): number[] {
  if (data.length <= targetLength) {
    const padded = [...data];
    while (padded.length < targetLength) padded.push(0.05);
    return padded.map(v => Math.round(v * 100) / 100);
  }
  const step = data.length / targetLength;
  const result: number[] = [];
  for (let i = 0; i < targetLength; i++) {
    const start = Math.floor(i * step);
    const end = Math.floor((i + 1) * step);
    const slice = data.slice(start, end);
    const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
    result.push(Math.round(avg * 100) / 100);
  }
  return result;
}
