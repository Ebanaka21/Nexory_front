import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  twinkleSpeed: number;
  twinkleOffset: number;
  hue: number;
}

export default function NotFound() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [glitch, setGlitch] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let animId: number;
    let stars: Star[] = [];

    const createStars = () => {
      stars = [];
      const count = Math.floor((canvas.width * canvas.height) / 3000);
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          size: Math.random() * 2.2,
          alpha: 0.15 + Math.random() * 0.55,
          twinkleSpeed: 0.4 + Math.random() * 2,
          twinkleOffset: Math.random() * Math.PI * 2,
          hue: 255 + Math.random() * 25,
        });
      }
    };

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      createStars();
    };
    resize();
    window.addEventListener('resize', resize);

    let time = 0;
    const draw = () => {
      time += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const s of stars) {
        const twinkle = Math.sin(time * s.twinkleSpeed + s.twinkleOffset) * 0.5 + 0.5;
        const alpha = s.alpha * (0.25 + twinkle * 0.75);

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue}, 65%, 72%, ${alpha})`;
        ctx.fill();

        if (s.size > 1.3) {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 4, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${s.hue}, 70%, 60%, ${alpha * 0.1})`;
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setGlitch(true);
      setTimeout(() => setGlitch(false), 200);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="h-screen max-h-screen bg-[#0b0610] flex items-center justify-center text-white relative overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      <div className="relative z-10 text-center px-6">
        <div className="mx-auto mb-10 flex items-center justify-center">
          <img
            src="/logo_full.svg"
            alt="Nexory"
            className="h-20 sm:h-24 opacity-60"
            style={{ filter: 'drop-shadow(0 0 24px rgba(147,86,228,0.25))' }}
          />
        </div>

        <div className={`relative mb-4 select-none ${glitch ? 'error-glitch-active' : ''}`}>
          <h1 className="text-[120px] sm:text-[160px] font-black leading-none tracking-tighter error-gradient-text-purple">
            404
          </h1>
          {glitch && (
            <>
              <h1
                className="absolute inset-0 text-[120px] sm:text-[160px] font-black leading-none tracking-tighter"
                style={{
                  color: '#ff3e6c',
                  clipPath: 'inset(20% 0 40% 0)',
                  transform: 'translate(-4px, 0)',
                }}
              >
                404
              </h1>
              <h1
                className="absolute inset-0 text-[120px] sm:text-[160px] font-black leading-none tracking-tighter"
                style={{
                  color: '#00d4ff',
                  clipPath: 'inset(50% 0 10% 0)',
                  transform: 'translate(4px, 0)',
                }}
              >
                404
              </h1>
            </>
          )}
        </div>

        <h2 className="text-xl sm:text-2xl font-semibold mb-3 text-white/90">
          Страница не найдена
        </h2>
        <p className="text-[#8a8e94] mb-10 max-w-sm mx-auto text-sm sm:text-base leading-relaxed">
          Похоже, эта страница растворилась в цифровом пространстве.
          Проверьте URL или вернитесь на главную.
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
