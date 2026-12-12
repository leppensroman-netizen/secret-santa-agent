"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Snowflake } from "lucide-react";

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftX: number;
  phase: number;
  opacity: number;
}

export function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);

  // Respect user's prefers-reduced-motion setting by starting paused
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) {
      setPaused(true);
    }
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setPaused(true);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const flakeCount = width < 640 ? 38 : 65;
    const flakes: Flake[] = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.8,
      speedY: 0.35 + Math.random() * 0.85,
      driftX: (Math.random() - 0.5) * 0.4,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.25 + Math.random() * 0.55,
    }));

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(252, 247, 235, ${f.opacity * 0.6})`;
        ctx.fill();
      }
    };

    if (paused) {
      drawStatic();
      return () => {
        window.removeEventListener("resize", resize);
      };
    }

    let tick = 0;
    const render = () => {
      tick += 0.012;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speedY;
        f.x += f.driftX + Math.sin(tick + f.phase) * 0.35;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 250, 240, ${f.opacity})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [paused]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      />
      {/* Visible pause/play control for persistent snow animation (WCAG 2.2.2) */}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        className="fixed right-3 bottom-3 z-30 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-300/30 bg-[#0b281f]/85 px-3 py-2 text-xs font-medium text-amber-100/90 shadow-lg backdrop-blur-md transition-colors hover:border-amber-300/60 hover:bg-[#133b2f]"
      >
        <Snowflake className="h-3.5 w-3.5 text-amber-200" aria-hidden="true" />
        {paused ? (
          <>
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>Sneeuw aan</span>
          </>
        ) : (
          <>
            <Pause className="h-3 w-3" aria-hidden="true" />
            <span>Sneeuw uit</span>
          </>
        )}
      </button>
    </>
  );
}
