import React, { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext.tsx';

export const CyberBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { settings } = useTheme();

  useEffect(() => {
    if (settings.animationIntensity === 'off') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Matrix characters
    const chars = '010101ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$#@%&*!<>[]{}//';
    const fontSize = 14;
    const columns = Math.floor(width / fontSize);
    const drops: number[] = [];

    for (let i = 0; i < columns; i++) {
      drops[i] = Math.floor(Math.random() * -height);
    }

    let lastTime = 0;
    const fpsInterval = settings.animationIntensity === 'subtle' ? 1000 / 15 : 1000 / 25;

    const render = (time: number) => {
      animationFrameId = requestAnimationFrame(render);

      const elapsed = time - lastTime;
      if (elapsed < fpsInterval) return;
      lastTime = time - (elapsed % fpsInterval);

      // Dark fade over time
      ctx.fillStyle = 'rgba(7, 11, 14, 0.12)';
      ctx.fillRect(0, 0, width, height);

      ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        const text = chars.charAt(Math.floor(Math.random() * chars.length));
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        // Subtle gradient effect on lead character vs trailing
        if (Math.random() > 0.95) {
          ctx.fillStyle = '#ffffff';
          ctx.shadowBlur = 8;
          ctx.shadowColor = settings.primaryColor || '#00ff66';
        } else {
          ctx.fillStyle = settings.primaryColor || '#00ff66';
          ctx.shadowBlur = 0;
        }

        ctx.globalAlpha = settings.animationIntensity === 'subtle' ? 0.25 : 0.45;
        ctx.fillText(text, x, y);
        ctx.globalAlpha = 1.0;

        if (y > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [settings.primaryColor, settings.animationIntensity]);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {settings.animationIntensity !== 'off' && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full opacity-40 mix-blend-screen"
        />
      )}
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 cyber-grid opacity-30" />
      {/* Scanline CRT overlay */}
      <div className="absolute inset-0 scanlines opacity-50" />
      {/* Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(7,11,14,0.85)_100%)]" />
    </div>
  );
};
