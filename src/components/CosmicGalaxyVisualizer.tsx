import React, { useEffect, useRef } from 'react';
import { AssistantEmotion, AssistantState, VisualizerTheme } from '../types';
import { LiveAudioManager } from '../services/audioManager';

interface CosmicGalaxyVisualizerProps {
  state: AssistantState;
  emotion: AssistantEmotion;
  audioManager: LiveAudioManager | null;
  isActive: boolean;
  theme?: VisualizerTheme;
  size?: number;
}

interface GalaxyThemeConfig {
  nebulaActive1: string;
  nebulaActive2: string;
  nebulaActive3: string;
  particleColors: string[];
  ring1: { color1: string; color2: string; glow: string };
  ring2: { color1: string; color2: string; glow: string };
  ring3: { color1: string; color2: string; glow: string };
  ring4: { color1: string; color2: string; glow: string };
  coreHorizon1: string;
  coreHorizon2: string;
  coreEdge: string;
  coreGlow: string;
  singularityColor: string;
}

const GALAXY_THEMES: Record<VisualizerTheme, GalaxyThemeConfig> = {
  obsidian_noir: {
    nebulaActive1: 'rgba(255, 255, 255, 0.18)',
    nebulaActive2: 'rgba(161, 161, 170, 0.10)',
    nebulaActive3: 'rgba(63, 63, 70, 0.05)',
    particleColors: ['#ffffff', '#f4f4f5', '#e4e4e7', '#d4d4d8', '#a1a1aa', '#71717a', '#52525b', '#ffffff'],
    ring1: { color1: '#e4e4e7', color2: '#71717a', glow: 'rgba(255, 255, 255, 0.55)' },
    ring2: { color1: '#ffffff', color2: '#a1a1aa', glow: 'rgba(244, 244, 245, 0.6)' },
    ring3: { color1: '#d4d4d8', color2: '#52525b', glow: 'rgba(212, 212, 216, 0.5)' },
    ring4: { color1: '#f4f4f5', color2: '#71717a', glow: 'rgba(255, 255, 255, 0.55)' },
    coreHorizon1: '#000000',
    coreHorizon2: '#050505',
    coreEdge: '#e4e4e7',
    coreGlow: 'rgba(255, 255, 255, 0.45)',
    singularityColor: '#ffffff',
  },
  dark_aura: {
    nebulaActive1: 'rgba(255, 30, 39, 0.42)',
    nebulaActive2: 'rgba(220, 38, 38, 0.20)',
    nebulaActive3: 'rgba(153, 27, 27, 0.09)',
    particleColors: ['#ffffff', '#fecaca', '#f87171', '#ef4444', '#dc2626', '#b91c1c', '#991b1b', '#ffffff'],
    ring1: { color1: '#ff4d55', color2: '#990000', glow: 'rgba(255, 30, 39, 0.65)' },
    ring2: { color1: '#ff1e27', color2: '#f87171', glow: 'rgba(255, 77, 85, 0.7)' },
    ring3: { color1: '#ef4444', color2: '#7f1d1d', glow: 'rgba(239, 68, 68, 0.6)' },
    ring4: { color1: '#fca5a5', color2: '#b91c1c', glow: 'rgba(255, 30, 39, 0.65)' },
    coreHorizon1: '#020204',
    coreHorizon2: '#180406',
    coreEdge: '#ff1e27',
    coreGlow: 'rgba(255, 30, 39, 0.65)',
    singularityColor: '#ff4d55',
  },
  cosmic_sapphire: {
    nebulaActive1: 'rgba(6, 182, 212, 0.42)',
    nebulaActive2: 'rgba(59, 130, 246, 0.22)',
    nebulaActive3: 'rgba(30, 58, 138, 0.11)',
    particleColors: ['#ffffff', '#cffafe', '#a5f3fc', '#38bdf8', '#0ea5e9', '#3b82f6', '#1d4ed8', '#ffffff'],
    ring1: { color1: '#22d3ee', color2: '#3b82f6', glow: 'rgba(34, 211, 238, 0.65)' },
    ring2: { color1: '#38bdf8', color2: '#60a5fa', glow: 'rgba(56, 189, 248, 0.7)' },
    ring3: { color1: '#06b6d4', color2: '#2563eb', glow: 'rgba(6, 182, 212, 0.6)' },
    ring4: { color1: '#93c5fd', color2: '#0284c7', glow: 'rgba(147, 197, 253, 0.65)' },
    coreHorizon1: '#020408',
    coreHorizon2: '#081a2e',
    coreEdge: '#38bdf8',
    coreGlow: 'rgba(6, 182, 212, 0.65)',
    singularityColor: '#ffffff',
  },
  aurora: {
    nebulaActive1: 'rgba(255, 78, 0, 0.42)',
    nebulaActive2: 'rgba(234, 88, 12, 0.22)',
    nebulaActive3: 'rgba(142, 45, 226, 0.11)',
    particleColors: ['#ffffff', '#fed7aa', '#fb923c', '#ff4e00', '#f97316', '#c026d3', '#8e2de2', '#ffffff'],
    ring1: { color1: '#ff7832', color2: '#8e2de2', glow: 'rgba(255, 78, 0, 0.65)' },
    ring2: { color1: '#fb923c', color2: '#e11d48', glow: 'rgba(251, 146, 60, 0.65)' },
    ring3: { color1: '#f97316', color2: '#9333ea', glow: 'rgba(249, 115, 22, 0.6)' },
    ring4: { color1: '#fdba74', color2: '#7c3aed', glow: 'rgba(253, 186, 116, 0.65)' },
    coreHorizon1: '#050202',
    coreHorizon2: '#1a0803',
    coreEdge: '#ff4e00',
    coreGlow: 'rgba(255, 120, 50, 0.65)',
    singularityColor: '#ffffff',
  },
  cyberpunk: {
    nebulaActive1: 'rgba(0, 240, 255, 0.42)',
    nebulaActive2: 'rgba(255, 0, 127, 0.22)',
    nebulaActive3: 'rgba(123, 44, 191, 0.11)',
    particleColors: ['#ffffff', '#cffafe', '#00f0ff', '#f472b6', '#ff007f', '#a855f7', '#7b2cbf', '#ffffff'],
    ring1: { color1: '#00f0ff', color2: '#ff007f', glow: 'rgba(0, 240, 255, 0.65)' },
    ring2: { color1: '#ff007f', color2: '#7b2cbf', glow: 'rgba(255, 0, 127, 0.65)' },
    ring3: { color1: '#38bdf8', color2: '#ec4899', glow: 'rgba(56, 189, 248, 0.6)' },
    ring4: { color1: '#f43f5e', color2: '#06b6d4', glow: 'rgba(244, 63, 94, 0.65)' },
    coreHorizon1: '#020608',
    coreHorizon2: '#140312',
    coreEdge: '#00f0ff',
    coreGlow: 'rgba(255, 0, 127, 0.65)',
    singularityColor: '#ffffff',
  },
  emerald: {
    nebulaActive1: 'rgba(16, 185, 129, 0.42)',
    nebulaActive2: 'rgba(5, 150, 105, 0.20)',
    nebulaActive3: 'rgba(6, 182, 212, 0.11)',
    particleColors: ['#ffffff', '#d1fae5', '#6ee7b7', '#10b981', '#059669', '#14b8a6', '#06b6d4', '#ffffff'],
    ring1: { color1: '#34d399', color2: '#06b6d4', glow: 'rgba(52, 211, 153, 0.65)' },
    ring2: { color1: '#10b981', color2: '#14b8a6', glow: 'rgba(16, 185, 129, 0.7)' },
    ring3: { color1: '#6ee7b7', color2: '#0d9488', glow: 'rgba(110, 231, 183, 0.6)' },
    ring4: { color1: '#a7f3d0', color2: '#059669', glow: 'rgba(167, 243, 208, 0.65)' },
    coreHorizon1: '#010603',
    coreHorizon2: '#03140b',
    coreEdge: '#10b981',
    coreGlow: 'rgba(52, 211, 153, 0.65)',
    singularityColor: '#ffffff',
  },
  solar: {
    nebulaActive1: 'rgba(245, 158, 11, 0.42)',
    nebulaActive2: 'rgba(234, 88, 12, 0.22)',
    nebulaActive3: 'rgba(239, 68, 68, 0.11)',
    particleColors: ['#ffffff', '#fef3c7', '#fde047', '#f59e0b', '#ea580c', '#ef4444', '#b45309', '#ffffff'],
    ring1: { color1: '#fbbf24', color2: '#ef4444', glow: 'rgba(251, 191, 36, 0.65)' },
    ring2: { color1: '#f59e0b', color2: '#dc2626', glow: 'rgba(245, 158, 11, 0.7)' },
    ring3: { color1: '#f97316', color2: '#b45309', glow: 'rgba(249, 115, 22, 0.6)' },
    ring4: { color1: '#fef08a', color2: '#ea580c', glow: 'rgba(254, 240, 138, 0.65)' },
    coreHorizon1: '#060401',
    coreHorizon2: '#1a0e02',
    coreEdge: '#f59e0b',
    coreGlow: 'rgba(251, 191, 36, 0.65)',
    singularityColor: '#ffffff',
  },
  amethyst: {
    nebulaActive1: 'rgba(168, 85, 247, 0.42)',
    nebulaActive2: 'rgba(124, 58, 237, 0.22)',
    nebulaActive3: 'rgba(59, 130, 246, 0.11)',
    particleColors: ['#ffffff', '#f3e8ff', '#d8b4fe', '#a855f7', '#7c3aed', '#6366f1', '#3b82f6', '#ffffff'],
    ring1: { color1: '#c084fc', color2: '#6366f1', glow: 'rgba(192, 132, 252, 0.65)' },
    ring2: { color1: '#a855f7', color2: '#3b82f6', glow: 'rgba(168, 85, 247, 0.7)' },
    ring3: { color1: '#8b5cf6', color2: '#2563eb', glow: 'rgba(139, 92, 246, 0.6)' },
    ring4: { color1: '#e9d5ff', color2: '#7c3aed', glow: 'rgba(233, 213, 255, 0.65)' },
    coreHorizon1: '#040207',
    coreHorizon2: '#120521',
    coreEdge: '#a855f7',
    coreGlow: 'rgba(192, 132, 252, 0.65)',
    singularityColor: '#ffffff',
  },
};

interface GalaxyParticle {
  angle: number;
  orbitRadius: number;
  orbitSpeed: number;
  radius: number;
  colorIdx: number;
  alpha: number;
}

const CosmicGalaxyVisualizerComponent: React.FC<CosmicGalaxyVisualizerProps> = ({
  state,
  emotion,
  audioManager,
  isActive,
  theme = 'obsidian_noir',
  size = 460,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const propsRef = useRef({ state, emotion, audioManager, isActive, theme, size });
  propsRef.current = { state, emotion, audioManager, isActive, theme, size };

  const physicsRef = useRef({
    horiz: 0,
    vert: 0,
    diag1: 0,
    diag2: 0,
    coreSpin: 0,
    pulse: 0,
    smoothedVol: 0.05,
    smoothedSpeed: 0.4,
    smoothedActive: 0,
    lastTime: 0,
  });

  const particlesRef = useRef<GalaxyParticle[] | null>(null);
  if (!particlesRef.current) {
    const parts: GalaxyParticle[] = [];
    for (let i = 0; i < 120; i++) {
      parts.push({
        angle: Math.random() * Math.PI * 2,
        orbitRadius: 28 + Math.random() * 162,
        orbitSpeed: 0.24 + Math.random() * 0.68,
        radius: 0.8 + Math.random() * 2.0,
        colorIdx: i % 8,
        alpha: 0.22 + Math.random() * 0.72,
      });
    }
    particlesRef.current = parts;
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let isRunning = true;
    physicsRef.current.lastTime = performance.now();

    const drawOrbitRing = (
      cx: number,
      cy: number,
      tiltAngle: number,
      phase: number,
      radiusX: number,
      radiusY: number,
      ringData: { color1: string; color2: string; glow: string },
      lineWidth: number,
      beadCount: number,
      effectiveVol: number,
      activeMix: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tiltAngle);

      const scaleZ = Math.cos(phase);
      ctx.scale(1, Math.abs(scaleZ) * 0.7 + 0.3);

      ctx.strokeStyle = ringData.glow;
      ctx.globalAlpha = 0.22 + activeMix * 0.2 + effectiveVol * 0.18;
      ctx.lineWidth = lineWidth + 5.5 + effectiveVol * 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();

      const grad = ctx.createLinearGradient(-radiusX, 0, radiusX, 0);
      grad.addColorStop(0, ringData.color1);
      grad.addColorStop(0.5, ringData.color2);
      grad.addColorStop(1, ringData.color1);

      ctx.globalAlpha = 0.72 + activeMix * 0.28;
      ctx.strokeStyle = grad;
      ctx.lineWidth = lineWidth + effectiveVol * 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let b = 0; b < beadCount; b++) {
        const beadAngle = phase * 1.45 + (b * Math.PI * 2) / beadCount;
        const bx = Math.cos(beadAngle) * radiusX;
        const by = Math.sin(beadAngle) * radiusY;

        ctx.fillStyle = ringData.glow;
        ctx.globalAlpha = 0.45 + effectiveVol * 0.35;
        ctx.beginPath();
        ctx.arc(bx, by, 7.5 + effectiveVol * 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(bx, by, 3.0 + effectiveVol * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const render = (now: number) => {
      if (!isRunning) return;

      if (document.hidden) {
        physicsRef.current.lastTime = now;
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const phys = physicsRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (now - phys.lastTime) / 1000));
      phys.lastTime = now;

      const {
        state: curState,
        audioManager: curAudio,
        isActive: curActive,
        theme: curTheme,
        size: curSize,
      } = propsRef.current;
      const cfg = GALAXY_THEMES[curTheme] || GALAXY_THEMES.obsidian_noir;

      const cx = curSize / 2;
      const cy = curSize / 2;

      const rawVol = curAudio ? curAudio.getRealtimeLevel() : 0;
      const isSpeaking = curState === 'SPEAKING';
      const isListening = curState === 'LISTENING';
      const isUnderstanding = curState === 'UNDERSTANDING' || curState === 'EXECUTING';
      const isLiveActive = curActive || isSpeaking || isListening || isUnderstanding;

      const targetVol = isSpeaking
        ? Math.max(rawVol * 1.15, 0.32)
        : isListening
        ? Math.max(rawVol * 0.9, 0.16)
        : isUnderstanding
        ? 0.28
        : isLiveActive
        ? 0.14
        : 0.04;

      const targetActive = isLiveActive ? 1 : 0;
      const targetSpeed = isLiveActive ? 1.15 + targetVol * 2.1 : 0.38;

      const lerpFast = 1 - Math.exp(-8.5 * dt);
      const lerpSlow = 1 - Math.exp(-4.5 * dt);
      phys.smoothedVol += (targetVol - phys.smoothedVol) * lerpFast;
      phys.smoothedSpeed += (targetSpeed - phys.smoothedSpeed) * lerpSlow;
      phys.smoothedActive += (targetActive - phys.smoothedActive) * lerpSlow;

      const effectiveVol = phys.smoothedVol;
      const speedMult = phys.smoothedSpeed;
      const activeMix = phys.smoothedActive;

      phys.horiz += 1.15 * speedMult * dt;
      phys.vert += 1.32 * speedMult * dt;
      phys.diag1 += 1.02 * speedMult * dt;
      phys.diag2 += 1.48 * speedMult * dt;
      phys.coreSpin += 0.85 * speedMult * dt;
      phys.pulse += 2.4 * dt;

      const breathe = Math.sin(phys.pulse) * (3 + activeMix * 5 + effectiveVol * 14);
      const coreRadius = 38 + breathe * 0.75;

      ctx.clearRect(0, 0, curSize, curSize);

      const nebulaRadius = 175 + effectiveVol * 38;
      const nebulaGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, nebulaRadius);
      nebulaGrad.addColorStop(0, activeMix > 0.3 ? cfg.nebulaActive1 : cfg.nebulaActive3);
      nebulaGrad.addColorStop(0.32, cfg.nebulaActive2);
      nebulaGrad.addColorStop(0.68, cfg.nebulaActive3);
      nebulaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = nebulaGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, nebulaRadius, 0, Math.PI * 2);
      ctx.fill();

      const particles = particlesRef.current!;
      const pColors = cfg.particleColors;
      const alphaScale = 0.42 + activeMix * 0.58;
      const pulseSin = Math.sin(phys.pulse);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.angle += p.orbitSpeed * speedMult * dt;
        const currentR = p.orbitRadius + Math.sin(phys.pulse + p.angle) * (effectiveVol * 13);
        const px = cx + Math.cos(p.angle) * currentR;
        const py = cy + Math.sin(p.angle) * (currentR * 0.86);

        ctx.fillStyle = pColors[p.colorIdx % pColors.length];
        ctx.globalAlpha = p.alpha * alphaScale;
        ctx.beginPath();
        ctx.arc(px, py, p.radius * (1 + effectiveVol * 0.35 + pulseSin * 0.04), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const baseRx = 132 + breathe;
      const baseRy = 64 + breathe * 0.5;
      const ringW = 1.8 + activeMix * 0.9;

      drawOrbitRing(cx, cy, 0, phys.horiz, baseRx * 1.15, baseRy * 1.05, cfg.ring1, ringW, 3, effectiveVol, activeMix);
      drawOrbitRing(cx, cy, Math.PI / 2, phys.vert, baseRx * 1.12, baseRy * 1.02, cfg.ring2, ringW, 3, effectiveVol, activeMix);
      drawOrbitRing(cx, cy, Math.PI / 4, phys.diag1, baseRx * 1.08, baseRy * 0.98, cfg.ring3, ringW * 0.92, 2, effectiveVol, activeMix);
      drawOrbitRing(cx, cy, -Math.PI / 4, phys.diag2, baseRx * 1.05, baseRy * 0.95, cfg.ring4, ringW * 0.92, 2, effectiveVol, activeMix);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phys.coreSpin);

      const coronaR = coreRadius * (1.65 + effectiveVol * 0.35);
      const coronaGrad = ctx.createRadialGradient(0, 0, coreRadius * 0.45, 0, 0, coronaR);
      coronaGrad.addColorStop(0, activeMix > 0.3 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.45)');
      coronaGrad.addColorStop(0.32, cfg.ring1.glow);
      coronaGrad.addColorStop(0.68, cfg.ring2.glow);
      coronaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = coronaGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coronaR, 0, Math.PI * 2);
      ctx.fill();

      const eventHorizon = ctx.createRadialGradient(0, 0, 0, 0, 0, coreRadius);
      eventHorizon.addColorStop(0, cfg.coreHorizon1);
      eventHorizon.addColorStop(0.75, cfg.coreHorizon2);
      eventHorizon.addColorStop(1, cfg.coreEdge);

      ctx.fillStyle = eventHorizon;
      ctx.beginPath();
      ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = activeMix > 0.3 ? '#ffffff' : 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 1.4 + activeMix * 0.8 + effectiveVol * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
      ctx.stroke();

      const singR = 11 + effectiveVol * 10;
      const singGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, singR);
      singGrad.addColorStop(0, '#ffffff');
      singGrad.addColorStop(0.45, cfg.coreGlow);
      singGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = singGrad;
      ctx.beginPath();
      ctx.arc(0, 0, singR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cfg.singularityColor;
      ctx.beginPath();
      ctx.arc(0, 0, 3.6 + effectiveVol * 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [size]);

  return (
    <div className="relative flex items-center justify-center select-none w-full h-full max-w-[500px] max-h-[500px] will-change-transform">
      <canvas ref={canvasRef} className="w-full h-full object-contain" />
    </div>
  );
};

export const CosmicGalaxyVisualizer = React.memo(CosmicGalaxyVisualizerComponent);
