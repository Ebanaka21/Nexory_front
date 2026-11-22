import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

export default function Forbidden() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Matrix-like falling characters in purple
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let animId: number;

    const fontSize = 14;
    const chars = '01アイウエオカキクケコサシスセソNEXORY';
    let columns: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const colCount = Math.floor(canvas.width / fontSize);
      columns = Array.from({ length: colCount }, () => Math.random() * canvas.height / fontSize);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.fillStyle = 'rgba(11, 6, 16, 0.06)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${fontSize}px monospace`;

      for (let i = 0; i < columns.length; i++) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        const x = i * fontSize;
        const y = columns[i] * fontSize;

        const brightness = 0.08 + Math.random() * 0.12;
        ctx.fillStyle = `rgba(147, 86, 228, ${brightness})`;
        ctx.fillText(char, x, y);

        if (y > canvas.height && Math.random() > 0.975) {
          columns[i] = 0;
        }
        columns[i] += 0.5;
      }

      animId = requestAnimationFrame(draw);
    };

    ctx.fillStyle = '#0b0610';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0b0610] flex items-center justify-center text-white relative overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      {/* Vignette */}
      <div className="absolute inset-0 z-[1]"
        style={{ background: 'radial-gradient(ellipse at center, transparent 40%, rgba(11,6,16,0.85) 100%)' }}
      />

      <div className="relative z-10 text-center px-6">
        {/* Full logo */}
        <div className="mx-auto mb-10 flex items-center justify-center">
          <img
            src="/logo_full.svg"
            alt="Nexory"
            className="h-20 sm:h-24 opacity-50"
            style={{ filter: 'drop-shadow(0 0 24px rgba(147,86,228,0.25))' }}
          />
        </div>

        {/* 403 */}
        <div className="relative mb-4 select-none">
          <h1 className="text-[120px] sm:text-[160px] font-black leading-none tracking-tighter error-gradient-text-purple">
            403
          </h1>
        </div>

        <h2 className="text-xl sm:text-2xl font-semibold mb-3 text-white/90">
          Доступ запрещён
        </h2>
        <p className="text-[#8a8e94] mb-10 max-w-sm mx-auto text-sm sm:text-base leading-relaxed">
          У вас нет прав для просмотра этой страницы.
          Войдите в аккаунт или обратитесь к администратору.
        </p>

        <div className="flex gap-3 justify-center flex-wrap">
          <Link
            to="/"
            className="px-7 py-3 bg-[#9356E4] hover:bg-[#7d48c9] text-white rounded-full font-semibold text-sm shadow-[0_0_24px_rgba(147,86,228,0.35)] hover:shadow-[0_0_32px_rgba(147,86,228,0.5)] hover:scale-105 active:scale-95 transition-all duration-300"
          >
            На главную
          </Link>
          <button
            onClick={() => window.history.back()}
            className="px-7 py-3 bg-white/5 hover:bg-white/10 text-[#b5bac1] hover:text-white rounded-full font-semibold text-sm border border-white/10 hover:border-white/20 hover:scale-105 active:scale-95 transition-all duration-300"
          >
            Назад
          </button>
        </div>
      </div>
    </div>
  );
}
