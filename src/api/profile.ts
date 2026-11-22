import api from './axios';
import { uploadFile } from './files';

export interface UserProfile {
  id: number;
  username: string;
  display_name?: string;
  email: string;
  avatar?: string;
  bio?: string;
  status: 'online' | 'offline' | 'away' | 'busy';
  created_at: string;
}

export interface UpdateProfileData {
  display_name?: string;
  bio?: string;
  status?: 'online' | 'offline' | 'away' | 'busy';
}

// Получить профиль текущего пользователя
export async function getProfile(): Promise<UserProfile> {
  const response = await api.get('/users/me');
  // API returns { success: true, user: { ... } }; extract the actual user object
  return response.data?.user ?? response.data;
}

// Обновить профиль
export async function updateProfile(data: UpdateProfileData): Promise<UserProfile> {
  const response = await api.put('/me', data);
  return response.data;
}

// Загрузить аватар
export async function uploadAvatar(file: File): Promise<string> {
  // Сначала загружаем файл
  const uploadedFile = await uploadFile(file);
  
  // Затем обновляем профиль с новым аватаром
  const response = await api.put('/me', {
    avatar: uploadedFile.url
  });
  
  return response.data.avatar || uploadedFile.url;
}

// Удалить аватар
export async function deleteAvatar(): Promise<void> {
  await api.put('/me', { avatar: null });
}

// Обновить статус
export async function updateStatus(status: 'online' | 'offline' | 'away' | 'busy'): Promise<void> {
  await api.put('/me', { status });
}

// Получить профиль другого пользователя
export async function getUserProfile(username: string): Promise<UserProfile> {
  const response = await api.get(`/users/${username}/profile`);
  return response.data;
}












