// src/types/types.ts
export interface User {
  id?: number;
  name?: string;
  username?: string;
  display_name?: string;
  email?: string;
  status?: 'online' | 'offline' | 'away';
  presence?: 'online' | 'offline' | 'away' | 'busy';
  bio?: string;
  custom_status?: string;
  last_seen_at?: string;
  notification_sound_enabled?: boolean;
  timezone?: string;
  language?: string;
  theme_color?: string;
  avatar?: string;
  presence_visibility?: 'public' | 'friends' | 'off';
  last_seen_visibility?: 'public' | 'friends' | 'off';
  profile_media_visibility?: 'public' | 'friends' | 'off';
  show_activity?: boolean;
  geo_opt_in?: boolean;
}

export interface Message {
  user: string;
  message: string;
}
