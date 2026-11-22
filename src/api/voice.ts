import { voiceApi } from './voiceAxios';

export async function uploadVoiceMessage(
  conversationId: number,
  audioBlob: Blob,
  durationMs: number,
  waveform: number[],
) {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'voice.webm');
  formData.append('conversation_id', String(conversationId));
  formData.append('duration_ms', String(durationMs));
  formData.append('waveform', JSON.stringify(waveform));

  const response = await voiceApi.post('/api/voice/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return response.data.message;
}
