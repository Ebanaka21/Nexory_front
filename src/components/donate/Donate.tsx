import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../../app/ui/Footer';

type DonateOption = {
  amount: number;
  title: string;
  subtitle: string;
  icon: string;
  accent: string;
};

const donateOptions: DonateOption[] = [
  { amount: 100, title: '100 ₽', subtitle: 'Кофе для разработчика', icon: 'bx-coffee', accent: '#57f287' },
  { amount: 300, title: '300 ₽', subtitle: 'Инфраструктура на день', icon: 'bx-server', accent: '#5865f2' },
  { amount: 700, title: '700 ₽', subtitle: 'Фича в бэклоге ближе', icon: 'bx-code-alt', accent: '#00b0f4' },
  { amount: 1500, title: '1500 ₽', subtitle: 'Сильная поддержка проекта', icon: 'bx-heart', accent: '#eb459e' },
  { amount: 3000, title: '3000 ₽', subtitle: 'Спонсор релиза', icon: 'bx-star', accent: '#faa61a' },
  { amount: 5000, title: '5000 ₽', subtitle: 'Меценат Nexory', icon: 'bx-crown', accent: '#ed4245' },
];

function parseAmount(value: string): number {
  const cleaned = value.replace(/[^\d]/g, '');
  if (!cleaned) return 0;
  return Number.parseInt(cleaned, 10) || 0;
}

type AmbientOrb = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: [number, number, number];
};

type AmbientDot = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
};

type LogoTarget = {
  x: number;
  y: number;
  group: 0 | 1 | 2; // 0 = N, 1 = eyes, 2 = aura
};

function clamp01(value: number) {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function easeInOut(value: number) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function rotatePoint(x: number, y: number, angle: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos,
  };
}

function hash01(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function getLogoCenter(width: number, height: number, time: number) {
  return {
    x: width * 0.73 + Math.sin(time * 0.3) * width * 0.018,
    y: height * 0.31 + Math.cos(time * 0.25) * height * 0.018,
  };
}

function getLogoTarget(
  index: number,
  total: number,
  width: number,
  height: number,
  time: number,
  rotation: number,
  dissolve: number
): LogoTarget {
  const center = getLogoCenter(width, height, time);
  const centerX = center.x;
  const centerY = center.y;

  const logoHeight = Math.max(92, Math.min(width, height) * 0.24);
  const logoWidth = logoHeight * 1.03;
  const stroke = logoWidth * 0.235;
  const halfW = logoWidth / 2;
  const halfH = logoHeight / 2;

  const nCount = Math.max(52, Math.floor(total * 0.86));
  const leftCount = Math.max(18, Math.floor(nCount * 0.4));
  const rightCount = Math.max(18, Math.floor(nCount * 0.4));
  const diagonalCount = Math.max(18, nCount - leftCount - rightCount);

  const eyeEach = Math.max(5, Math.floor(total * 0.035));
  const nEnd = leftCount + rightCount + diagonalCount;
  const eye1End = nEnd + eyeEach;
  const eye2End = eye1End + eyeEach;

  let localX = 0;
  let localY = 0;
  let group: 0 | 1 | 2 = 0;

  if (index < leftCount) {
    const t = index / Math.max(leftCount - 1, 1);
    localX = -halfW * 0.49 + (hash01(index + 11.3) - 0.5) * stroke * 0.34;
    localY = -halfH + t * logoHeight + (hash01(index + 3.1) - 0.5) * stroke * 0.14;
  } else if (index < leftCount + rightCount) {
    const i = index - leftCount;
    const t = i / Math.max(rightCount - 1, 1);
    localX = halfW * 0.47 + (hash01(index + 19.9) - 0.5) * stroke * 0.34;
    localY = -halfH + t * logoHeight + (hash01(index + 5.7) - 0.5) * stroke * 0.14;
  } else if (index < nEnd) {
    const i = index - leftCount - rightCount;
    const t = i / Math.max(diagonalCount - 1, 1);
    const x1 = -halfW * 0.44;
    const y1 = -halfH + stroke * 0.2;
    const x2 = halfW * 0.42;
    const y2 = halfH - stroke * 0.15;
    const baseX = x1 + (x2 - x1) * t;
    const baseY = y1 + (y2 - y1) * t;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
    const nx = -dy / len;
    const ny = dx / len;
    const offset = (hash01(index + 27.2) - 0.5) * stroke * 0.26;

    localX = baseX + nx * offset;
    localY = baseY + ny * offset;
  } else if (index < eye1End) {
    const i = index - nEnd;
    const t = i / Math.max(eyeEach - 1, 1);
    const arc = -0.95 + t * 1.9;
    localX = -logoWidth * 0.105 + Math.cos(arc) * logoWidth * 0.062;
    localY = -logoHeight * 0.345 + Math.sin(arc) * logoHeight * 0.088;
    group = 1;
  } else if (index < eye2End) {
    const i = index - eye1End;
    const t = i / Math.max(eyeEach - 1, 1);
    const arc = -0.95 + t * 1.9;
    localX = logoWidth * 0.005 + Math.cos(arc) * logoWidth * 0.058;
    localY = -logoHeight * 0.325 + Math.sin(arc) * logoHeight * 0.082;
    group = 1;
  } else {
    const i = index - eye2End;
    const angle = i * 0.68 + time * 0.9;
    const radius = logoWidth * (0.34 + ((i % 13) / 13) * 0.52);
    localX = Math.cos(angle) * radius;
    localY = Math.sin(angle) * radius;
    group = 2;
  }

  // Slight italic slant to mimic the logo silhouette.
  localX += localY * 0.13;

  const rotated = rotatePoint(localX, localY, rotation);

  const burstAngle = index * 0.77 + time * 1.55;
  const burstPower = dissolve * logoWidth * (0.48 + (index % 17) / 13);
  const dissolvedX = rotated.x + Math.cos(burstAngle) * burstPower;
  const dissolvedY = rotated.y + Math.sin(burstAngle) * burstPower;

  return {
    x: centerX + dissolvedX,
    y: centerY + dissolvedY,
    group,
  };
}

function DonatePremiumStyles() {
  return (
    <style>{`
      .donate-grid {
        position: absolute;
        inset: 0;
        background-image:
          linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
        background-size: 42px 42px;
        mask-image: radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.85), transparent 82%);
        opacity: 0.48;
      }

      .donate-card-shine {
        position: absolute;
        top: 0;
        left: -60%;
        width: 45%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
        transform: skewX(-18deg);
        opacity: 0;
      }

      .group:hover .donate-card-shine {
        opacity: 1;
        animation: donateShine 1.1s ease-out;
      }

      .donate-cta {
        background-size: 200% 200%;
        animation: donateGradient 7s ease infinite;
      }

      @keyframes donateShine {
        0% { left: -60%; }
        100% { left: 135%; }
      }

      @keyframes donateGradient {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }

      @media (prefers-reduced-motion: reduce) {
        .donate-cta,
        .group:hover .donate-card-shine {
          animation: none !important;
        }
      }
    `}</style>
  );
}

function DonateAnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const context = canvas.getContext('2d', { alpha: true });
    if (!context) return undefined;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let animationFrame = 0;
    let lastTime = 0;

    let orbs: AmbientOrb[] = [];
    let dots: AmbientDot[] = [];

    const randomInRange = (min: number, max: number) => min + Math.random() * (max - min);

    const reinitializeScene = () => {
      const area = width * height;
      const dotsCount = Math.max(70, Math.min(180, Math.floor(area / 13000)));

      const palette: Array<[number, number, number]> = [
        [124, 58, 237],
        [96, 165, 250],
        [236, 72, 153],
        [147, 197, 253],
      ];

      orbs = Array.from({ length: 5 }, (_, index) => ({
        x: randomInRange(0, width),
        y: randomInRange(0, height),
        vx: randomInRange(-6, 6),
        vy: randomInRange(-5, 5),
        radius: randomInRange(Math.min(width, height) * 0.2, Math.min(width, height) * 0.34),
        alpha: randomInRange(0.1, 0.2),
        color: palette[index % palette.length],
      }));

      dots = Array.from({ length: dotsCount }, () => ({
        x: randomInRange(0, width),
        y: randomInRange(0, height),
        vx: randomInRange(-18, 18),
        vy: randomInRange(-16, 16),
        size: randomInRange(0.8, 2.15),
        alpha: randomInRange(0.45, 0.92),
        phase: Math.random(),
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      reinitializeScene();
    };

    const drawFrame = (timestamp: number) => {
      const current = timestamp * 0.001;
      if (!lastTime) lastTime = current;
      const dt = Math.min(0.05, current - lastTime);
      lastTime = current;

      const buildEnd = 5.2;
      const spinEnd = 11.2;
      const dissolveEnd = 16.8;
      const cycleLength = 22;
      const cycleTime = current % cycleLength;

      const buildProgress = easeInOut(cycleTime / buildEnd);
      const spinProgress = easeInOut((cycleTime - buildEnd) / (spinEnd - buildEnd));
      const dissolveProgress = easeInOut((cycleTime - spinEnd) / (dissolveEnd - spinEnd));
      const cooldownProgress = easeInOut((cycleTime - dissolveEnd) / (cycleLength - dissolveEnd));

      let shapeBlend = 0;
      if (cycleTime < buildEnd) {
        shapeBlend = buildProgress;
      } else if (cycleTime < spinEnd) {
        shapeBlend = 1;
      } else if (cycleTime < dissolveEnd) {
        shapeBlend = 1 - dissolveProgress;
      } else {
        shapeBlend = (1 - cooldownProgress) * 0.08;
      }

      const logoRotation = Math.sin(spinProgress * Math.PI) * 0.52 + Math.sin(current * 0.55) * 0.05;
      const dissolvePower = cycleTime >= spinEnd && cycleTime < dissolveEnd ? Math.pow(dissolveProgress, 1.08) * 1.55 : 0;

      // Eyes: appear only near assembled state, disappear quickly on dissolve.
      const eyesBuildIn = easeInOut((cycleTime - 2.7) / 1.35);
      const eyesFadeOut = 1 - easeInOut((cycleTime - spinEnd) / 0.95);
      let eyeVisibility = 0;
      if (cycleTime < spinEnd) {
        eyeVisibility = eyesBuildIn;
      } else if (cycleTime < dissolveEnd) {
        eyeVisibility = eyesFadeOut;
      }
      eyeVisibility = clamp01(eyeVisibility);

      const linkDistance = Math.max(56, Math.min(width, height) * 0.09);
      const linkDistanceSq = linkDistance * linkDistance;
      const dotGroups = new Array<number>(dots.length);
      const dotSideMask = new Array<number>(dots.length);

      const particleMaskAt = (x: number) => {
        const start = width * 0.6;
        const end = width * 0.76;
        const t = clamp01((x - start) / Math.max(1, end - start));
        return t * t * (3 - 2 * t);
      };

      context.clearRect(0, 0, width, height);

      for (const orb of orbs) {
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;

        if (orb.x < -orb.radius) orb.x = width + orb.radius;
        if (orb.x > width + orb.radius) orb.x = -orb.radius;
        if (orb.y < -orb.radius) orb.y = height + orb.radius;
        if (orb.y > height + orb.radius) orb.y = -orb.radius;

        const [r, g, b] = orb.color;
        const gradient = context.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius);
        gradient.addColorStop(0, `rgba(${r},${g},${b},${orb.alpha.toFixed(3)})`);
        gradient.addColorStop(0.55, `rgba(${r},${g},${b},${(orb.alpha * 0.45).toFixed(3)})`);
        gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);

        context.fillStyle = gradient;
        context.beginPath();
        context.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
        context.fill();
      }

      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i];
        dot.x += dot.vx * dt;
        dot.y += dot.vy * dt;

        if (dot.x < -10) dot.x = width + 10;
        if (dot.x > width + 10) dot.x = -10;
        if (dot.y < -10) dot.y = height + 10;
        if (dot.y > height + 10) dot.y = -10;

        const target = getLogoTarget(i, dots.length, width, height, current, logoRotation, dissolvePower);
        const group = target.group;
        dotGroups[i] = group;
        const groupAttraction = group === 0 ? 1.75 : group === 1 ? 1.35 * eyeVisibility : 0.82;
        const attraction = (0.005 + dot.phase * 0.01 + shapeBlend * (0.02 + dot.phase * 0.014)) * groupAttraction;
        dot.x += (target.x - dot.x) * shapeBlend * attraction;
        dot.y += (target.y - dot.y) * shapeBlend * attraction;

        const driftAmplitude =
          group === 0
            ? 0.014 + (1 - shapeBlend) * 0.09 + dissolvePower * 0.08
            : group === 1
              ? 0.03 + (1 - eyeVisibility) * 0.24 + (1 - shapeBlend) * 0.1
              : 0.08 + (1 - shapeBlend) * 0.3 + dissolvePower * 0.36;
        dot.x += Math.sin(current * 1.35 + dot.phase * 14) * driftAmplitude;
        dot.y += Math.cos(current * 1.22 + dot.phase * 16) * driftAmplitude;

        dotSideMask[i] = particleMaskAt(dot.x);
      }

      context.lineWidth = 1.06;
      for (let i = 0; i < dots.length; i += 1) {
        const from = dots[i];
        const fromGroup = dotGroups[i];
        for (let j = i + 1; j < dots.length; j += 1) {
          const to = dots[j];
          const toGroup = dotGroups[j];

          // Keep links clean: only N links. Eyes and aura have no web.
          if (fromGroup !== 0 || toGroup !== 0) continue;

          const dx = from.x - to.x;
          const dy = from.y - to.y;
          const distanceSq = dx * dx + dy * dy;
          const localDistanceSq = linkDistanceSq * 0.9;
          if (distanceSq > localDistanceSq) continue;

          const sideMask = Math.min(dotSideMask[i], dotSideMask[j]);
          if (sideMask < 0.02) continue;
          const opacity = (1 - distanceSq / localDistanceSq) * (0.09 + shapeBlend * 0.24) * sideMask;
          context.strokeStyle = `rgba(172,123,255,${opacity.toFixed(3)})`;
          context.beginPath();
          context.moveTo(from.x, from.y);
          context.lineTo(to.x, to.y);
          context.stroke();
        }
      }

      // Volumetric glow pass for particles.
      context.save();
      context.globalCompositeOperation = 'lighter';
      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i];
        const group = dotGroups[i];
        const sideMask = dotSideMask[i];
        if (sideMask < 0.02) continue;

        const glowBoost =
          group === 0
            ? 0.42 + shapeBlend * 0.9 + dissolvePower * 0.4
            : group === 1
              ? 0.24 + eyeVisibility * 0.7
              : 0.12 + (1 - shapeBlend) * 0.55 + dissolvePower * 0.75;

        const glowRadius = dot.size * (group === 0 ? 4.2 : group === 1 ? 3.1 : 3.7) * glowBoost;
        if (glowRadius < 0.6) continue;

        const gradient = context.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, glowRadius);
        if (group === 1) {
          gradient.addColorStop(0, `rgba(255,255,255,${(0.18 * eyeVisibility * sideMask).toFixed(3)})`);
          gradient.addColorStop(0.42, `rgba(245,245,255,${(0.08 * eyeVisibility * sideMask).toFixed(3)})`);
        } else {
          const core = group === 0 ? 0.26 : 0.18;
          const mid = group === 0 ? 0.12 : 0.08;
          gradient.addColorStop(0, `rgba(187,145,255,${(core * glowBoost * sideMask).toFixed(3)})`);
          gradient.addColorStop(0.42, `rgba(138,96,239,${(mid * glowBoost * sideMask).toFixed(3)})`);
        }
        gradient.addColorStop(1, 'rgba(120,80,220,0)');

        context.fillStyle = gradient;
        context.beginPath();
        context.arc(dot.x, dot.y, glowRadius, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();

      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i];
        const group = dotGroups[i];
        const sideMask = dotSideMask[i];
        if (sideMask < 0.02) continue;
        if (group === 1) {
          context.fillStyle = `rgba(252,252,255,${(dot.alpha * (0.82 + shapeBlend * 0.18) * eyeVisibility * sideMask).toFixed(3)})`;
        } else if (group === 2) {
          context.fillStyle = `rgba(180,140,255,${(dot.alpha * (0.18 + (1 - shapeBlend) * 0.2) * sideMask).toFixed(3)})`;
        } else {
          context.fillStyle = `rgba(214,183,255,${(dot.alpha * (0.74 + shapeBlend * 0.36) * sideMask).toFixed(3)})`;
        }
        context.beginPath();
        context.arc(dot.x, dot.y, group === 0 ? dot.size * 1.34 : group === 1 ? dot.size * 1.12 : dot.size * 1.05, 0, Math.PI * 2);
        context.fill();
      }

      // Structured eye arcs over dots, no web noise.
      if (shapeBlend > 0.08 && eyeVisibility > 0.02) {
        const center = getLogoCenter(width, height, current);
        const logoHeight = Math.max(92, Math.min(width, height) * 0.24);
        const logoWidth = logoHeight * 1.03;
        const eyeOpacity = (0.25 + shapeBlend * 0.6) * eyeVisibility;

        context.save();
        context.translate(center.x, center.y);
        context.rotate(logoRotation);
        context.transform(1, 0, 0.13, 1, 0, 0);
        context.strokeStyle = `rgba(250,250,255,${eyeOpacity.toFixed(3)})`;
        context.lineWidth = 2.05;
        context.lineCap = 'round';

        context.beginPath();
        context.arc(-logoWidth * 0.105, -logoHeight * 0.345, logoWidth * 0.07, -1.0, 0.95);
        context.stroke();

        context.beginPath();
        context.arc(logoWidth * 0.005, -logoHeight * 0.325, logoWidth * 0.062, -1.0, 0.95);
        context.stroke();
        context.restore();
      }

      animationFrame = window.requestAnimationFrame(drawFrame);
    };

    resize();
    animationFrame = window.requestAnimationFrame(drawFrame);

    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(124,58,237,0.22),transparent_45%),radial-gradient(circle_at_85%_20%,rgba(96,165,250,0.18),transparent_42%),radial-gradient(circle_at_50%_90%,rgba(236,72,153,0.18),transparent_52%)]" />
      <div className="donate-grid" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(5,5,7,0.45)_100%)]" />
    </div>
  );
}

export default function Donate() {
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [donorName, setDonorName] = useState('');
  const [message, setMessage] = useState('');
  const [showThankYou, setShowThankYou] = useState(false);

  const finalAmount = useMemo(() => {
    if (selectedAmount && selectedAmount > 0) return selectedAmount;
    return parseAmount(customAmount);
  }, [selectedAmount, customAmount]);

  const canSubmit = finalAmount >= 10;

  const handleDonate = () => {
    if (!canSubmit) {
      alert('Минимальная сумма доната — 10 ₽');
      return;
    }
    setShowThankYou(true);
  };

  if (showThankYou) {
    return (
      <div className="relative isolate min-h-screen bg-[#050507] text-white flex flex-col overflow-hidden">
        <DonatePremiumStyles />
        <DonateAnimatedBackground />

        <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-16">
          <div className="relative w-full max-w-xl rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_top,#7c3aed22,transparent_50%),#0d0d12] p-8 sm:p-10 shadow-[0_24px_90px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#7c3aed]/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-20 w-56 h-56 rounded-full bg-[#00b0f4]/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 text-center">
              <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-[#7c3aed] to-[#eb459e] flex items-center justify-center shadow-[0_0_40px_rgba(124,58,237,0.45)] mb-6">
                <i className="bx bxs-heart text-4xl text-white" />
              </div>

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">Спасибо за поддержку</h1>
              <p className="text-white/65 leading-relaxed mb-6">
                Ваш донат помогает держать Nexory быстрым, независимым и без рекламы.
              </p>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 mb-6">
                <div className="text-xs uppercase tracking-wide text-white/45">Сумма</div>
                <div className="text-3xl font-black text-white mt-1">{finalAmount} ₽</div>
                {donorName.trim() ? (
                  <div className="text-sm text-white/60 mt-2">От: {donorName.trim()}</div>
                ) : null}
              </div>

              <Link
                to="/"
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] transition-colors font-semibold"
              >
                <i className="bx bx-home-alt" />
                Вернуться на главную
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="relative isolate min-h-screen bg-[#050507] text-white flex flex-col overflow-x-hidden">
      <DonatePremiumStyles />
      <DonateAnimatedBackground />

      <main className="relative z-10 flex-1">
        <section className="relative pt-18 pb-10 px-4 sm:px-6">
          <div className="relative z-10 max-w-5xl" style={{ paddingLeft: '220px' }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.03] text-white/70 text-xs uppercase tracking-wide mt-6 backdrop-blur-md">
              <i className="bx bx-heart text-[#eb459e]" />
              Поддержка проекта
            </div>

            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.04]">
              Сделайте вклад
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] to-[#60a5fa]">
                в развитие Nexory
              </span>
            </h1>

            <p className="mt-5 text-white/65 max-w-3xl leading-relaxed text-base sm:text-lg">
              Nexory развивается без рекламных интеграций. Донаты идут на серверы, стабильность и выпуск новых функций.
            </p>
          </div>
        </section>

        <section className="px-4 sm:px-6 pb-16">
          <div className="max-w-5xl grid gap-6 lg:grid-cols-[1.55fr_1fr]" style={{ paddingLeft: '220px' }}>
            <div className="rounded-4xl border rounded-xl border-white/10 bg-[#0c0c11]/72 backdrop-blur-2xl p-6 sm:p-4">
              <h2 className="text-xl font-bold mb-4">Выберите сумму</h2>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-5">
                {donateOptions.map((option) => {
                  const active = selectedAmount === option.amount;
                  return (
                    <button
                      key={option.amount}
                      onClick={() => {
                        setSelectedAmount(option.amount);
                        setCustomAmount('');
                      }}
                      className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? 'border-[#7c3aed] bg-[#7c3aed]/10 shadow-[0_0_25px_rgba(124,58,237,0.22)]'
                          : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="donate-card-shine" />
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                        style={{ backgroundColor: `${option.accent}22`, color: option.accent }}
                      >
                        <i className={`bx ${option.icon} text-xl`} />
                      </div>
                      <div className="font-bold text-base">{option.title}</div>
                      <div className="text-xs text-white/55 mt-1 leading-snug">{option.subtitle}</div>
                    </button>
                  );
                })}
              </div>

              <div className="mb-4">
                <label className="block text-sm text-white/70 mb-2">Или введите свою сумму</label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customAmount}
                    onChange={(e) => {
                      setCustomAmount(e.target.value);
                      setSelectedAmount(null);
                    }}
                    placeholder="Например, 1200"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 pr-12 text-white placeholder:text-white/35 focus:outline-none focus:border-[#7c3aed]"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-white/45">₽</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mb-5">
                <div>
                  <label className="block text-sm text-white/70 mb-2">Имя (необязательно)</label>
                  <input
                    type="text"
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="Аноним"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white placeholder:text-white/35 focus:outline-none focus:border-[#7c3aed]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-white/70 mb-2">Комментарий (необязательно)</label>
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Спасибо за Nexory"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white placeholder:text-white/35 focus:outline-none focus:border-[#7c3aed]"
                  />
                </div>
              </div>

              <button
                onClick={handleDonate}
                disabled={!canSubmit}
                className="donate-cta w-full rounded-xl py-4 font-bold bg-gradient-to-r from-[#7c3aed] via-[#8b5cf6] to-[#eb459e] hover:brightness-110 transition disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Поддержать проект {finalAmount > 0 ? `— ${finalAmount} ₽` : ''}
              </button>
            </div>

          <div className="space-y-4">
              <div className="rounded-3xl border border-white/10 bg-[#0c0c11]/72 backdrop-blur-2xl p-5">
                <h3 className="text-lg font-bold mb-3">На что идут средства</h3>
                <div className="space-y-3 text-sm text-white/70">
                  <div className="flex items-start gap-3">
                    <i className="bx bx-server text-[#60a5fa] text-lg mt-0.5" />
                    <span>Оплата серверов и CDN для стабильной доставки сообщений.</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <i className="bx bx-shield-quarter text-[#57f287] text-lg mt-0.5" />
                    <span>Усиление безопасности, антиспам и защита аккаунтов.</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <i className="bx bx-rocket text-[#c084fc] text-lg mt-0.5" />
                    <span>Новые функции в вебе и мобильных приложениях.</span>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-[#0c0c11]/72 backdrop-blur-2xl p-5">
                <h3 className="text-lg font-bold mb-3">Способы оплаты</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    { icon: 'bxl-visa', label: 'Visa / MC' },
                    { icon: 'bx-credit-card-front', label: 'МИР' },
                    { icon: 'bx-qr', label: 'СБП' },
                    { icon: 'bx-wallet-alt', label: 'Кошелёк' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 flex items-center gap-2 text-white/75">
                      <i className={`bx ${item.icon} text-lg text-white/80`} />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-white/45 mt-3">Платёжные данные не хранятся на стороне Nexory.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
