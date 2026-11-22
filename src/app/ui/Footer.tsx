// src/components/ui/Footer.tsx
import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative w-full border-t border-white/[0.06] bg-[#030303]">
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-purple-900/5 to-transparent pointer-events-none" />
      
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 md:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 md:gap-12 mb-8 sm:mb-10 md:mb-12">
          {/* Brand */}
          <div className="space-y-4 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <img 
                className="h-20 sm:h-24 md:h-28 object-contain opacity-90 hover:opacity-100 transition-opacity" 
                src="/logo_full.svg" 
                alt="Nexory Logo" 
              />
            </div>
            <p className="text-white/50 text-sm sm:text-base leading-relaxed max-w-xs mx-auto sm:mx-0">
              Приватный чат и голосовые комнаты для современного общения.
            </p>
          </div>

          {/* Product */}
          <div className="text-center sm:text-left">
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Продукт</h3>
            <ul className="space-y-3">
              <li>
                <Link to="/" className="text-white/50 hover:text-purple-400 transition-colors text-sm sm:text-base block">
                  Главная
                </Link>
              </li>
              <li>
                <Link to="/donate" className="text-white/50 hover:text-purple-400 transition-colors text-sm sm:text-base block">
                  Поддержка
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div className="text-center sm:text-left">
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Правовая информация</h3>
            <ul className="space-y-3">
              <li>
                <a href="/terms" className="text-white/50 hover:text-purple-400 transition-colors text-sm sm:text-base block">
                  Условия использования
                </a>
              </li>
              <li>
                <a href="/privacy" className="text-white/50 hover:text-purple-400 transition-colors text-sm sm:text-base block">
                  Политика конфиденциальности
                </a>
              </li>
              <li>
                <a href="/contact" className="text-white/50 hover:text-purple-400 transition-colors text-sm sm:text-base block">
                  Контакты
                </a>
              </li>
            </ul>
          </div>

          {/* Social */}
          <div className="text-center sm:text-left">
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Сообщество</h3>
            <div className="flex items-center justify-center sm:justify-start gap-4">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/5 border border-white/[0.06] hover:border-purple-500/30 hover:bg-purple-500/10 flex items-center justify-center text-white/50 hover:text-purple-400 transition-all duration-300 hover:scale-110"
                aria-label="GitHub"
              >
                <i className="bx bxl-github text-xl sm:text-2xl" />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/5 border border-white/[0.06] hover:border-purple-500/30 hover:bg-purple-500/10 flex items-center justify-center text-white/50 hover:text-purple-400 transition-all duration-300 hover:scale-110"
                aria-label="Twitter"
              >
                <i className="bx bxl-twitter text-xl sm:text-2xl" />
              </a>
              <a
                href="https://discord.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/5 border border-white/[0.06] hover:border-purple-500/30 hover:bg-purple-500/10 flex items-center justify-center text-white/50 hover:text-purple-400 transition-all duration-300 hover:scale-110"
                aria-label="Discord"
              >
                <i className="bx bxl-discord text-xl sm:text-2xl" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 sm:pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-4">
          <p className="text-white/40 text-sm sm:text-base text-center sm:text-left">
            © {currentYear} Nexory. Все права защищены.
          </p>
          <div className="flex items-center justify-center gap-2 text-white/40 text-sm sm:text-base">
            <span>Сделано с</span>
            <i className="bx bxs-heart text-purple-500 animate-pulse" />
            <span>для сообщества</span>
          </div>
        </div>
      </div>
    </footer>
  );
}