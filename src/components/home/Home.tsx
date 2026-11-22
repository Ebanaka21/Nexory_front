// src/components/home/Home.tsx
import React from "react";

export default function Home() {
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#291A3D] via-[#1a1a1a] to-black"></div>
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="text-center">
            <h1 className="text-4xl sm:text-6xl font-bold mb-6 bg-gradient-to-r from-[#5865f2] to-[#7113cf] bg-clip-text text-transparent">
              Добро пожаловать в Nexory
            </h1>
            <p className="text-xl sm:text-2xl text-[#b9bbbe] mb-8 max-w-3xl mx-auto">
              Современная платформа для общения, где вы можете создавать серверы, общаться с друзьями и управлять своими сообществами
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button className="px-8 py-4 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-lg font-semibold text-lg transition-colors">
                Начать общение
              </button>
              <button className="px-8 py-4 bg-[#2f3136] hover:bg-[#40444b] text-white rounded-lg font-semibold text-lg transition-colors border border-[#40444b]">
                Узнать больше
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-24 bg-[#0f0f0f]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Возможности платформы</h2>
            <p className="text-[#b9bbbe] text-lg">Все, что нужно для комфортного общения</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="bg-[#291A3D] rounded-lg p-6 hover:bg-[#2f1f45] transition-colors">
              <div className="w-12 h-12 bg-[#5865f2] rounded-lg flex items-center justify-center mb-4">
                <i className="bx bx-message text-2xl text-white"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Чат в реальном времени</h3>
              <p className="text-[#b9bbbe]">Мгновенные сообщения с поддержкой markdown, эмодзи и вложений</p>
            </div>

            {/* Feature 2 */}
            <div className="bg-[#291A3D] rounded-lg p-6 hover:bg-[#2f1f45] transition-colors">
              <div className="w-12 h-12 bg-[#5865f2] rounded-lg flex items-center justify-center mb-4">
                <i className="bx bx-group text-2xl text-white"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Серверы и каналы</h3>
              <p className="text-[#b9bbbe]">Организуйте общение по темам с помощью серверов и каналов</p>
            </div>

            {/* Feature 3 */}
            <div className="bg-[#291A3D] rounded-lg p-6 hover:bg-[#2f1f45] transition-colors">
              <div className="w-12 h-12 bg-[#5865f2] rounded-lg flex items-center justify-center mb-4">
                <i className="bx bx-shield text-2xl text-white"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Безопасность</h3>
              <p className="text-[#b9bbbe]">Двухфакторная аутентификация и продвинутые настройки приватности</p>
            </div>

            {/* Feature 4 */}
            <div className="bg-[#291A3D] rounded-lg p-6 hover:bg-[#2f1f45] transition-colors">
              <div className="w-12 h-12 bg-[#5865f2] rounded-lg flex items-center justify-center mb-4">
                <i className="bx bx-customize text-2xl text-white"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Персонализация</h3>
              <p className="text-[#b9bbbe]">Настраивайте свой профиль, статус и тему интерфейса</p>
            </div>

            {/* Feature 5 */}
            <div className="bg-[#291A3D] rounded-lg p-6 hover:bg-[#2f1f45] transition-colors">
              <div className="w-12 h-12 bg-[#5865f2] rounded-lg flex items-center justify-center mb-4">
                <i className="bx bx-mobile text-2xl text-white"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Мобильная адаптация</h3>
              <p className="text-[#b9bbbe]">Полноценная работа на всех устройствах</p>
            </div>

            {/* Feature 6 */}
            <div className="bg-[#291A3D] rounded-lg p-6 hover:bg-[#2f1f45] transition-colors">
              <div className="w-12 h-12 bg-[#5865f2] rounded-lg flex items-center justify-center mb-4">
                <i className="bx bx-data text-2xl text-white"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Управление данными</h3>
              <p className="text-[#b9bbbe]">Экспорт данных и полный контроль над своей информацией</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="py-24 bg-[#291A3D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl sm:text-4xl font-bold text-[#5865f2] mb-2">10K+</div>
              <div className="text-[#b9bbbe]">Активных пользователей</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-bold text-[#5865f2] mb-2">500+</div>
              <div className="text-[#b9bbbe]">Серверов</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-bold text-[#5865f2] mb-2">1M+</div>
              <div className="text-[#b9bbbe]">Сообщений в день</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-bold text-[#5865f2] mb-2">24/7</div>
              <div className="text-[#b9bbbe]">Работа сервиса</div>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-24 bg-black">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">Готовы начать?</h2>
          <p className="text-[#b9bbbe] text-lg mb-8">
            Присоединяйтесь к тысячам пользователей, которые уже общаются в Nexory
          </p>
          <button className="px-8 py-4 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-lg font-semibold text-lg transition-colors">
            Создать аккаунт
          </button>
        </div>
      </div>
    </div>
  );
}