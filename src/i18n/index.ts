// Система локализации для Nexory

export type Locale = 'ru' | 'en';

export interface Translations {
  // Общие
  common: {
    loading: string;
    error: string;
    success: string;
    cancel: string;
    save: string;
    delete: string;
    edit: string;
    create: string;
    search: string;
    close: string;
    back: string;
    next: string;
    send: string;
    copy: string;
    copied: string;
  };
  // Авторизация
  auth: {
    login: string;
    register: string;
    logout: string;
    email: string;
    password: string;
    username: string;
    forgotPassword: string;
    loginButton: string;
    registerButton: string;
    noAccount: string;
    hasAccount: string;
  };
  // Навигация
  nav: {
    home: string;
    dialogs: string;
    friends: string;
    servers: string;
    profile: string;
    settings: string;
    requests: string;
  };
  // Друзья
  friends: {
    title: string;
    online: string;
    offline: string;
    all: string;
    pending: string;
    blocked: string;
    addFriend: string;
    removeFriend: string;
    blockUser: string;
    unblockUser: string;
    sendRequest: string;
    acceptRequest: string;
    declineRequest: string;
    cancelRequest: string;
  };
  // Сообщения
  messages: {
    placeholder: string;
    noMessages: string;
    typing: string;
    edited: string;
    deleted: string;
    attachment: string;
  };
  // Серверы
  servers: {
    title: string;
    create: string;
    join: string;
    leave: string;
    settings: string;
    invite: string;
    channels: string;
    members: string;
    createChannel: string;
    textChannel: string;
    voiceChannel: string;
  };
  // Профиль
  profile: {
    title: string;
    displayName: string;
    bio: string;
    status: string;
    avatar: string;
    changeAvatar: string;
    online: string;
    offline: string;
    away: string;
    busy: string;
  };
  // Настройки
  settings: {
    title: string;
    theme: string;
    themeLight: string;
    themeDark: string;
    themeSystem: string;
    language: string;
    notifications: string;
    privacy: string;
    security: string;
  };
  // Уведомления
  notifications: {
    title: string;
    noNotifications: string;
    markAllRead: string;
    newMessage: string;
    friendRequest: string;
    serverInvite: string;
  };
}

// Русский язык
export const ru: Translations = {
  common: {
    loading: 'Загрузка...',
    error: 'Ошибка',
    success: 'Успешно',
    cancel: 'Отмена',
    save: 'Сохранить',
    delete: 'Удалить',
    edit: 'Редактировать',
    create: 'Создать',
    search: 'Поиск',
    close: 'Закрыть',
    back: 'Назад',
    next: 'Далее',
    send: 'Отправить',
    copy: 'Копировать',
    copied: 'Скопировано',
  },
  auth: {
    login: 'Войти',
    register: 'Регистрация',
    logout: 'Выйти',
    email: 'Email',
    password: 'Пароль',
    username: 'Имя пользователя',
    forgotPassword: 'Забыли пароль?',
    loginButton: 'Войти',
    registerButton: 'Зарегистрироваться',
    noAccount: 'Нет аккаунта?',
    hasAccount: 'Уже есть аккаунт?',
  },
  nav: {
    home: 'Главная',
    dialogs: 'Диалоги',
    friends: 'Друзья',
    servers: 'Серверы',
    profile: 'Профиль',
    settings: 'Настройки',
    requests: 'Запросы',
  },
  friends: {
    title: 'Друзья',
    online: 'В сети',
    offline: 'Не в сети',
    all: 'Все',
    pending: 'Ожидающие',
    blocked: 'Заблокированные',
    addFriend: 'Добавить друга',
    removeFriend: 'Удалить друга',
    blockUser: 'Заблокировать',
    unblockUser: 'Разблокировать',
    sendRequest: 'Отправить запрос',
    acceptRequest: 'Принять',
    declineRequest: 'Отклонить',
    cancelRequest: 'Отменить',
  },
  messages: {
    placeholder: 'Написать сообщение...',
    noMessages: 'Нет сообщений',
    typing: 'печатает...',
    edited: '(изменено)',
    deleted: 'Сообщение удалено',
    attachment: 'Вложение',
  },
  servers: {
    title: 'Серверы',
    create: 'Создать сервер',
    join: 'Присоединиться',
    leave: 'Покинуть',
    settings: 'Настройки сервера',
    invite: 'Пригласить',
    channels: 'Каналы',
    members: 'Участники',
    createChannel: 'Создать канал',
    textChannel: 'Текстовый',
    voiceChannel: 'Голосовой',
  },
  profile: {
    title: 'Профиль',
    displayName: 'Отображаемое имя',
    bio: 'О себе',
    status: 'Статус',
    avatar: 'Аватар',
    changeAvatar: 'Изменить аватар',
    online: 'В сети',
    offline: 'Не в сети',
    away: 'Отошел',
    busy: 'Не беспокоить',
  },
  settings: {
    title: 'Настройки',
    theme: 'Тема',
    themeLight: 'Светлая',
    themeDark: 'Темная',
    themeSystem: 'Системная',
    language: 'Язык',
    notifications: 'Уведомления',
    privacy: 'Приватность',
    security: 'Безопасность',
  },
  notifications: {
    title: 'Уведомления',
    noNotifications: 'Нет уведомлений',
    markAllRead: 'Прочитать все',
    newMessage: 'Новое сообщение',
    friendRequest: 'Заявка в друзья',
    serverInvite: 'Приглашение на сервер',
  },
};

// Английский язык
export const en: Translations = {
  common: {
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    edit: 'Edit',
    create: 'Create',
    search: 'Search',
    close: 'Close',
    back: 'Back',
    next: 'Next',
    send: 'Send',
    copy: 'Copy',
    copied: 'Copied',
  },
  auth: {
    login: 'Login',
    register: 'Register',
    logout: 'Logout',
    email: 'Email',
    password: 'Password',
    username: 'Username',
    forgotPassword: 'Forgot password?',
    loginButton: 'Sign In',
    registerButton: 'Sign Up',
    noAccount: "Don't have an account?",
    hasAccount: 'Already have an account?',
  },
  nav: {
    home: 'Home',
    dialogs: 'Messages',
    friends: 'Friends',
    servers: 'Servers',
    profile: 'Profile',
    settings: 'Settings',
    requests: 'Requests',
  },
  friends: {
    title: 'Friends',
    online: 'Online',
    offline: 'Offline',
    all: 'All',
    pending: 'Pending',
    blocked: 'Blocked',
    addFriend: 'Add Friend',
    removeFriend: 'Remove Friend',
    blockUser: 'Block',
    unblockUser: 'Unblock',
    sendRequest: 'Send Request',
    acceptRequest: 'Accept',
    declineRequest: 'Decline',
    cancelRequest: 'Cancel',
  },
  messages: {
    placeholder: 'Type a message...',
    noMessages: 'No messages',
    typing: 'is typing...',
    edited: '(edited)',
    deleted: 'Message deleted',
    attachment: 'Attachment',
  },
  servers: {
    title: 'Servers',
    create: 'Create Server',
    join: 'Join',
    leave: 'Leave',
    settings: 'Server Settings',
    invite: 'Invite',
    channels: 'Channels',
    members: 'Members',
    createChannel: 'Create Channel',
    textChannel: 'Text',
    voiceChannel: 'Voice',
  },
  profile: {
    title: 'Profile',
    displayName: 'Display Name',
    bio: 'About',
    status: 'Status',
    avatar: 'Avatar',
    changeAvatar: 'Change Avatar',
    online: 'Online',
    offline: 'Offline',
    away: 'Away',
    busy: 'Do Not Disturb',
  },
  settings: {
    title: 'Settings',
    theme: 'Theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System',
    language: 'Language',
    notifications: 'Notifications',
    privacy: 'Privacy',
    security: 'Security',
  },
  notifications: {
    title: 'Notifications',
    noNotifications: 'No notifications',
    markAllRead: 'Mark all as read',
    newMessage: 'New message',
    friendRequest: 'Friend request',
    serverInvite: 'Server invite',
  },
};

// Все переводы
export const translations: Record<Locale, Translations> = {
  ru,
  en,
};

// Получить перевод
export function getTranslations(locale: Locale): Translations {
  return translations[locale] || translations.ru;
}












