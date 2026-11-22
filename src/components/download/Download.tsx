// src/components/download/Download.tsx
import React from "react";

export default function Download() {
  return (
    <div className="min-h-screen bg-[#291A3D] text-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-900/20 to-blue-900/20"></div>
        <div className="relative container mx-auto px-6 py-20">
          <div className="text-center max-w-4xl mx-auto">
            <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
              Nexory
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 mb-8">
              Приватный чат для анонимного общения
            </p>
            <p className="text-lg text-gray-400 mb-12">
              Безопасно • Анонимно • Быстро
            </p>

            {/* Download Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
              <button className="bg-[#5865f2] hover:bg-[#4752c4] text-white px-8 py-4 rounded-lg font-semibold text-lg transition-all duration-200 transform hover:scale-105 shadow-lg">
                Скачать для Windows
              </button>
              <button className="bg-[#2f3136] hover:bg-[#40444b] text-white px-8 py-4 rounded-lg font-semibold text-lg transition-all duration-200 transform hover:scale-105 shadow-lg">
                Скачать для macOS
              </button>
              <button className="bg-[#2f3136] hover:bg-[#40444b] text-white px-8 py-4 rounded-lg font-semibold text-lg transition-all duration-200 transform hover:scale-105 shadow-lg">
                Скачать для Linux
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="container mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">Почему Nexory?</h2>
          <p className="text-gray-400 text-lg">Лучший выбор для приватного общения</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {/* Feature 1 */}
          <div className="bg-[#2B1B3D] rounded-lg p-8 text-center hover:bg-[#3B2B4D] transition-colors">
                    <div className="w-16 h-16 bg-[#5865f2] rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold mb-4">Полная анонимность</h3>
            <p className="text-gray-400">
              Ваши данные защищены. Никто не узнает вашу личность без вашего согласия.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-[#2B1B3D] rounded-lg p-8 text-center hover:bg-[#3B2B4D] transition-colors">
                    <div className="w-16 h-16 bg-[#5865f2] rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold mb-4">Простой интерфейс</h3>
            <p className="text-gray-400">
              Интуитивно понятный дизайн, похожий на популярные мессенджеры.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-[#2B1B3D] rounded-lg p-8 text-center hover:bg-[#3B2B4D] transition-colors">
                    <div className="w-16 h-16 bg-[#5865f2] rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold mb-4">Быстрая синхронизация</h3>
            <p className="text-gray-400">
              Мгновенная доставка сообщений и синхронизация между устройствами.
            </p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-[#2B1B3D] py-20">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold mb-4">Готовы начать?</h2>
          <p className="text-gray-400 text-lg mb-8">
            Скачайте Nexory и присоединяйтесь к приватному общению
          </p>
          <button className="bg-[#5865f2] hover:bg-[#4752c4] text-white px-12 py-4 rounded-lg font-semibold text-xl transition-all duration-200 transform hover:scale-105 shadow-lg">
            Скачать бесплатно
          </button>
        </div>
      </div>
    </div>
  );
}