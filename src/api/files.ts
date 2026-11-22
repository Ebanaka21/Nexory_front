import api from './axios';

export interface FileUpload {
  id: number;
  original_name: string;
  url: string;
  thumbnail_url?: string;
  type: 'file' | 'image' | 'video' | 'audio' | 'document';
  size: number;
  human_readable_size: string;
  mime_type: string;
  metadata?: {
    width?: number;
    height?: number;
  };
  created_at?: string;
}

export interface FileUploadResponse {
  success: boolean;
  file?: FileUpload;
  message?: string;
}

// Загрузить файл
export async function uploadFile(file: File): Promise<FileUpload> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post<FileUploadResponse>('/files/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  if (response.data.success && response.data.file) {
    return response.data.file;
  }

  throw new Error(response.data.message || 'Ошибка загрузки файла');
}

// Получить информацию о файле
export async function getFile(id: number): Promise<FileUpload> {
  const response = await api.get<FileUploadResponse>(`/files/${id}`);
  if (response.data.success && response.data.file) {
    return response.data.file;
  }
  throw new Error(response.data.message || 'Файл не найден');
}

// Скачать файл
export async function downloadFile(id: number, filename?: string): Promise<void> {
  const response = await api.get(`/files/${id}/download`, {
    responseType: 'blob',
  });

  // Создаем ссылку для скачивания
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename || 'file');
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// Удалить файл
export async function deleteFile(id: number): Promise<void> {
  const response = await api.delete<FileUploadResponse>(`/files/${id}`);
  if (!response.data.success) {
    throw new Error(response.data.message || 'Ошибка удаления файла');
  }
}

// Проверка, является ли файл изображением
export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

// Проверка, является ли файл видео
export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/');
}

// Проверка, является ли файл аудио
export function isAudioFile(file: File): boolean {
  return file.type.startsWith('audio/');
}

// Получить размер файла в человекочитаемом формате
export function getHumanReadableSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unit = 0;

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit++;
  }

  return `${Math.round(size * 100) / 100} ${units[unit]}`;
}












