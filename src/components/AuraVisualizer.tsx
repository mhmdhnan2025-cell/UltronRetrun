import React, { useEffect, useRef } from 'react';
import { AssistantEmotion, AssistantState, VisualizerStyle, VisualizerTheme } from '../types';
import { LiveAudioManager } from '../services/audioManager';
import { CosmicGalaxyVisualizer } from './CosmicGalaxyVisualizer';

interface AuraVisualizerProps {
  state: AssistantState;
  emotion: AssistantEmotion;
  audioManager: LiveAudioManager | null;
  isActive: boolean;
  visualizerStyle?: VisualizerStyle;
  visualizerTheme?: VisualizerTheme;
}

interface ThemePalette {
  primary: string;
  secondary: string;
  glow: string;
  highlight: string;
  bgGlow: string;
}

const THEME_PALETTES: Record<VisualizerTheme, ThemePalette> = {
  aurora: {
    primary: '#FF4E00',
    secondary: '#8E2DE2',
    glow: 'rgba(255, 78, 0, 0.55)',
    highlight: '#FFF7ED',
    bgGlow: 'rgba(255, 78, 0, 0.12)',
  },
  cyberpunk: {
    primary: '#00F0FF',
    secondary: '#FF007F',
    glow: 'rgba(0, 240, 255, 0.6)',
    highlight: '#E0FFFF',
    bgGlow: 'rgba(0, 240, 255, 0.12)',
  },
  emerald: {
    primary: '#10B981',
    secondary: '#06B6D4',
    glow: 'rgba(16, 185, 129, 0.6)',
    highlight: '#E6FFFA',
    bgGlow: 'rgba(16, 185, 129, 0.12)',
  },
  solar: {
    primary: '#F59E0B',
    secondary: '#EF4444',
    glow: 'rgba(245, 158, 11, 0.6)',
    highlight: '#FFFBEB',
    bgGlow: 'rgba(245, 158, 11, 0.12)',
  },
  amethyst: {
    primary: '#A855F7',
    secondary: '#3B82F6',
    glow: 'rgba(168, 85, 247, 0.6)',
    highlight: '#FAF5FF',
    bgGlow: 'rgba(168, 85, 247, 0.12)',
  },
  dark_aura: {
    primary: '#FF1E27',
    secondary: '#18181B',
    glow: 'rgba(255, 30, 39, 0.65)',
    highlight: '#FFFFFF',
    bgGlow: 'rgba(255, 30, 39, 0.18)',
  },
  obsidian_noir: {
    primary: '#71717A',
    secondary: '#18181B',
    glow: 'rgba(255, 255, 255, 0.4)',
    highlight: '#FFFFFF',
    bgGlow: 'rgba(255, 255, 255, 0.05)',
  },
  cosmic_sapphire: {
    primary: '#06B6D4',
    secondary: '#3B82F6',
    glow: 'rgba(6, 182, 212, 0.6)',
    highlight: '#E0F2FE',
    bgGlow: 'rgba(6, 182, 212, 0.15)',
  },
};

interface AuraParticle {
  x: number;
  y: number;
  radius: number;
  angle: number;
  distanceRatio: number;
  speed: number;
  speedX: number;
  speedY: number;
  alpha: number;
}

const AuraVisualizerComponent: React.FC<AuraVisualizerProps> = ({
  state,
  emotion,
  audioManager,
  isActive,
  visualizerStyle = 'pulsing',
  visualizerTheme = 'aurora',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const propsRef = useRef({
    state,
    emotion,
    audioManager,
    isActive,
    visualizerStyle,
    visualizerTheme,
  });
  propsRef.current = {
    state,
    emotion,
    audioManager,
    isActive,
    visualizerStyle,
    visualizerTheme,
  };

  const animStateRef = useRef({
    phase: 0,
    smoothedAudio: 0.05,
    lastTime: 0,
  });

  const particlesRef = useRef<AuraParticle[] | null>(null);
  if (!particlesRef.current) {
    const arr: AuraParticle[] = [];
    for (let i = 0; i < 64; i++) {
      arr.push({
        x: Math.random(),
        y: Math.random(),
        radius: Math.random() * 2.2 + 1.1,
        angle: Math.random() * Math.PI * 2,
        distanceRatio: 0.08 + Math.random() * 0.36,
        speed: (Math.random() * 0.7 + 0.25) * (Math.random() > 0.5 ? 1 : -1),
        speedX: (Math.random() - 0.5) * 26,
        speedY: (Math.random() - 0.5) * 26,
        alpha: Math.random() * 0.45 + 0.3,
      });
    }
    particlesRef.current = arr;
  }

  const isCosmicGalaxy = visualizerStyle === 'cosmic_galaxy';

  useEffect(() => {
    if (isCosmicGalaxy) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = canvas.parentElement?.clientWidth || 400;
    let height = canvas.parentElement?.clientHeight || 400;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const applySize = (newW: number, newH: number) => {
      if (newW <= 0 || newH <= 0) return;
      width = newW;
      height = newH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    applySize(width, height);

    let resizeRaf: number | null = null;
    const handleResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (canvas && canvas.parentElement) {
          const newW = canvas.parentElement.clientWidth;
          const newH = canvas.parentElement.clientHeight;
          if (Math.abs(width - newW) > 1 || Math.abs(height - newH) > 1) {
            applySize(newW, newH);
          }
        }
      });
    };

    const resizeObserver = new ResizeObserver(handleResize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const getColorTheme = (curState: AssistantState, curActive: boolean, curTheme: VisualizerTheme) => {
      const selectedTheme = THEME_PALETTES[curTheme] || THEME_PALETTES.aurora;
      if (!curActive) {
        return {
          inner: selectedTheme.primary + '40',
          middle: selectedTheme.secondary + '2E',
          outer: selectedTheme.primary + '0D',
          glow: selectedTheme.glow.replace(/[\d.]+\)$/, '0.22)'),
          highlight: '#F5F5F7',
        };
      }

      switch (curState) {
        case 'SPEAKING':
          return {
            inner: selectedTheme.primary,
            middle: selectedTheme.secondary,
            outer: selectedTheme.primary + '33',
            glow: selectedTheme.glow,
            highlight: selectedTheme.highlight,
          };
        case 'LISTENING':
          return {
            inner: '#34C759',
            middle: selectedTheme.primary,
            outer: '#34C75926',
            glow: 'rgba(52, 199, 89, 0.55)',
            highlight: '#E8FDF0',
          };
        case 'EXECUTING':
        case 'UNDERSTANDING':
          return {
            inner: selectedTheme.secondary,
            middle: selectedTheme.primary,
            outer: selectedTheme.secondary + '33',
            glow: selectedTheme.secondary + '99',
            highlight: '#F3E8FF',
          };
        case 'ERROR':
          return {
            inner: '#FF3B30',
            middle: '#DC2626',
            outer: 'rgba(255, 59, 48, 0.2)',
            glow: 'rgba(255, 59, 48, 0.55)',
            highlight: '#FFEBEB',
          };
        case 'READY':
        default:
          return {
            inner: selectedTheme.primary + 'D9',
            middle: selectedTheme.secondary + '80',
            outer: selectedTheme.primary + '1F',
            glow: selectedTheme.glow.replace(/[\d.]+\)$/, '0.38)'),
            highlight: selectedTheme.highlight,
          };
      }
    };

    let isRunning = true;
    animStateRef.current.lastTime = performance.now();

    const render = (now: number) => {
      if (!isRunning) return;

      if (document.hidden) {
        animStateRef.current.lastTime = now;
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const st = animStateRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (now - st.lastTime) / 1000));
      st.lastTime = now;

      const {
        state: curState,
        audioManager: curAudio,
        isActive: curActive,
        visualizerStyle: curStyle,
        visualizerTheme: curTheme,
      } = propsRef.current;

      st.phase += 1.55 * dt;
      const phase = st.phase;

      ctx.clearRect(0, 0, width, height);
      const theme = getColorTheme(curState, curActive, curTheme);

      let freqArray: Uint8Array | null = null;
      let targetAudio = curActive ? 0.1 : 0.04;
      if (curAudio && curActive) {
        freqArray = curAudio.getFrequencyData();
        const level = curAudio.getRealtimeLevel();
        targetAudio = Math.max(0.1, level * 1.45);
      }

      const lerpFactor = 1 - Math.exp(-9.0 * dt);
      st.smoothedAudio += (targetAudio - st.smoothedAudio) * lerpFactor;
      const audioScale = st.smoothedAudio;

      const centerX = width / 2;
      const centerY = height / 2;
      const minDim = Math.min(width, height);
      const baseRadius = minDim * 0.22;
      const currentRadius = baseRadius * (1 + audioScale * 0.42);
      const particles = particlesRef.current!;

      if (curStyle === 'pulsing') {
        ctx.fillStyle = theme.glow;
        for (let i = 0; i < 36; i++) {
          const p = particles[i];
          p.x += (p.speedX * (1 + audioScale * 1.8) * dt) / Math.max(1, width);
          p.y += (p.speedY * (1 + audioScale * 1.8) * dt) / Math.max(1, height);

          if (p.x < 0) p.x += 1;
          if (p.x > 1) p.x -= 1;
          if (p.y < 0) p.y += 1;
          if (p.y > 1) p.y -= 1;

          ctx.globalAlpha = p.alpha * (0.55 + audioScale * 0.4);
          ctx.beginPath();
          ctx.arc(p.x * width, p.y * height, p.radius * (1 + audioScale * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        const outerGrad = ctx.createRadialGradient(
          centerX,
          centerY,
          currentRadius * 0.4,
          centerX,
          centerY,
          currentRadius * 2.35
        );
        outerGrad.addColorStop(0, theme.middle);
        outerGrad.addColorStop(0.5, theme.outer);
        outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.arc(centerX, centerY, currentRadius * 2.35, 0, Math.PI * 2);
        ctx.fillStyle = outerGrad;
        ctx.fill();

        const numRings = 4;
        for (let r = numRings; r >= 1; r--) {
          const ringRadius = (currentRadius * r) / numRings;
          ctx.beginPath();

          const points = 40;
          for (let i = 0; i <= points; i++) {
            const angle = (i / points) * Math.PI * 2;
            const waveFreq = r * 2.5;
            const waveOffset = Math.sin(angle * waveFreq + phase * (1.4 + r * 0.25));
            const freqBump = freqArray ? (freqArray[i % freqArray.length] / 255) * 18 : 0;
            const dist = ringRadius + waveOffset * (5 + audioScale * 15) + freqBump;

            const x = centerX + Math.cos(angle) * dist;
            const y = centerY + Math.sin(angle) * dist;

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();

          const ringGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, ringRadius * 1.3);
          if (r === 1) {
            ringGrad.addColorStop(0, theme.highlight);
            ringGrad.addColorStop(0.5, theme.inner);
            ringGrad.addColorStop(1, theme.middle);
          } else {
            ringGrad.addColorStop(0, theme.inner);
            ringGrad.addColorStop(0.8, theme.middle);
            ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          }

          ctx.fillStyle = ringGrad;
          ctx.globalAlpha = 0.52 + audioScale * 0.32;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        const coreHaloR = currentRadius * (1.05 + audioScale * 0.25);
        const coreHaloGrad = ctx.createRadialGradient(centerX, centerY, currentRadius * 0.2, centerX, centerY, coreHaloR);
        coreHaloGrad.addColorStop(0, theme.glow);
        coreHaloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = coreHaloGrad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, coreHaloR, 0, Math.PI * 2);
        ctx.fill();

        const coreGrad = ctx.createRadialGradient(
          centerX - currentRadius * 0.14,
          centerY - currentRadius * 0.14,
          0,
          centerX,
          centerY,
          currentRadius * 0.7
        );
        coreGrad.addColorStop(0, '#FFFFFF');
        coreGrad.addColorStop(0.32, theme.highlight);
        coreGrad.addColorStop(0.8, theme.inner);
        coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.beginPath();
        ctx.arc(centerX, centerY, currentRadius * 0.7, 0, Math.PI * 2);
        ctx.fillStyle = coreGrad;
        ctx.fill();

        if (curActive && (curState === 'LISTENING' || curState === 'SPEAKING')) {
          ctx.beginPath();
          const orbitRadius = currentRadius * 1.24;
          const waveCount = 48;
          for (let i = 0; i <= waveCount; i++) {
            const theta = (i / waveCount) * Math.PI * 2;
            const fVal = freqArray ? freqArray[i % freqArray.length] / 255 : 0.1;
            const radialExt = orbitRadius + fVal * (22 + audioScale * 26);
            const ox = centerX + Math.cos(theta) * radialExt;
            const oy = centerY + Math.sin(theta) * radialExt;

            if (i === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.strokeStyle = theme.highlight;
          ctx.lineWidth = 1.8;
          ctx.globalAlpha = 0.68 + audioScale * 0.28;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      } else if (curStyle === 'wave') {
        const glowGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, width * 0.45);
        glowGrad.addColorStop(0, theme.middle);
        glowGrad.addColorStop(0.6, theme.outer);
        glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(centerX, centerY, width * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        const waveLayers = 5;
        const stepX = Math.max(4, Math.floor(width / 80));
        for (let l = 0; l < waveLayers; l++) {
          ctx.beginPath();
          const layerAlpha = 0.35 + (l / waveLayers) * 0.55;
          const speedMod = 1 + l * 0.35;
          const ampMod = (16 + l * 10) * (1 + audioScale * 2.1);
          const freqMod = 0.012 + l * 0.006;
          const yOffset = centerY + (l - 2) * (6 + audioScale * 10);

          for (let x = 0; x <= width; x += stepX) {
            const relX = x - centerX;
            const envelope = Math.exp(-Math.pow(relX / (width * 0.35), 2));
            const freqVal = freqArray ? freqArray[Math.floor((x / width) * (freqArray.length - 1))] / 255 : 0.1;
            const waveY =
              yOffset +
              Math.sin(x * freqMod + phase * speedMod) * ampMod * envelope * (1 + freqVal * 1.4) +
              Math.cos(x * freqMod * 1.8 - phase * 0.8) * (ampMod * 0.38) * envelope;

            if (x === 0) ctx.moveTo(x, waveY);
            else ctx.lineTo(x, waveY);
          }

          if (l === 2) {
            ctx.strokeStyle = theme.glow;
            ctx.lineWidth = 7;
            ctx.globalAlpha = 0.25;
            ctx.stroke();
          }

          ctx.strokeStyle = l === 2 ? theme.highlight : l % 2 === 0 ? theme.inner : theme.middle;
          ctx.lineWidth = l === 2 ? 2.6 : 1.8;
          ctx.globalAlpha = layerAlpha;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        const barCount = 40;
        const innerRadius = baseRadius * 0.65 * (1 + audioScale * 0.18);
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        for (let i = 0; i < barCount; i++) {
          const angle = (i / barCount) * Math.PI * 2 + phase * 0.2;
          const fIndex = i < barCount / 2 ? i : barCount - i;
          const fVal = freqArray ? freqArray[fIndex % freqArray.length] / 255 : 0.15;
          const barHeight = (11 + fVal * 42) * (1 + audioScale * 0.72);

          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          ctx.beginPath();
          ctx.moveTo(centerX + cosA * innerRadius, centerY + sinA * innerRadius);
          ctx.lineTo(centerX + cosA * (innerRadius + barHeight), centerY + sinA * (innerRadius + barHeight));
          ctx.strokeStyle = i % 2 === 0 ? theme.inner : theme.middle;
          ctx.globalAlpha = 0.72 + fVal * 0.26;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        const centerGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, innerRadius * 0.9);
        centerGrad.addColorStop(0, '#FFFFFF');
        centerGrad.addColorStop(0.45, theme.highlight);
        centerGrad.addColorStop(0.8, theme.inner);
        centerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = centerGrad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, innerRadius * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (curStyle === 'particle') {
        const count = particles.length;
        for (let i = 0; i < count; i++) {
          const p = particles[i];
          p.angle += p.speed * (1 + audioScale * 2.2) * dt;
          const fIndex = i % (freqArray?.length || 32);
          const fVal = freqArray ? freqArray[fIndex] / 255 : 0.1;
          const reactiveDist = p.distanceRatio * minDim * (1 + audioScale * 0.42 + fVal * 0.3);

          p.x = centerX + Math.cos(p.angle) * reactiveDist;
          p.y = centerY + Math.sin(p.angle) * reactiveDist;

          const r = p.radius * (1 + audioScale * 0.65);

          ctx.fillStyle = theme.glow;
          ctx.globalAlpha = p.alpha * 0.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = i % 3 === 0 ? theme.highlight : i % 2 === 0 ? theme.inner : theme.middle;
          ctx.globalAlpha = p.alpha * (0.65 + audioScale * 0.35);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        const maxDist = 52 * (1 + audioScale * 0.65);
        const maxDistSq = maxDist * maxDist;
        ctx.beginPath();
        ctx.strokeStyle = theme.middle;
        ctx.lineWidth = 0.85;
        ctx.globalAlpha = 0.24 + audioScale * 0.18;
        for (let i = 0; i < count; i++) {
          const pi = particles[i];
          for (let j = i + 1; j < count; j++) {
            const pj = particles[j];
            const dx = pi.x - pj.x;
            const dy = pi.y - pj.y;
            if (dx * dx + dy * dy < maxDistSq) {
              ctx.moveTo(pi.x, pi.y);
              ctx.lineTo(pj.x, pj.y);
            }
          }
        }
        ctx.stroke();
        ctx.globalAlpha = 1;

        const coreRad = baseRadius * 0.45 * (1 + audioScale * 0.55);
        const singGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRad * 2.3);
        singGrad.addColorStop(0, '#FFFFFF');
        singGrad.addColorStop(0.28, theme.highlight);
        singGrad.addColorStop(0.62, theme.inner);
        singGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = singGrad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, coreRad * 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      resizeObserver.disconnect();
    };
  }, [isCosmicGalaxy]);

  if (isCosmicGalaxy) {
    return (
      <div className="relative w-full h-full flex items-center justify-center select-none">
        <CosmicGalaxyVisualizer
          state={state}
          emotion={emotion}
          audioManager={audioManager}
          isActive={isActive}
          theme={visualizerTheme}
          size={460}
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center pointer-events-none select-none will-change-transform">
      <canvas ref={canvasRef} className="w-full h-full max-w-[580px] max-h-[580px]" />
    </div>
  );
};

export const AuraVisualizer = React.memo(AuraVisualizerComponent);
