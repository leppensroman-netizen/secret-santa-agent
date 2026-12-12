"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, Volume2, VolumeX } from "lucide-react";
import { playChristmasChime } from "@/lib/sound";

interface GiftRevealProps {
  myName: string;
  targetName: string;
  budgetEur: number;
  onRevealComplete: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotSpeed: number;
  life: number;
}

const CONFETTI_COLORS = [
  "#f7df9c",
  "#e6b85c",
  "#c81e3a",
  "#15803d",
  "#fef3c7",
  "#fbbf24",
];

export function GiftReveal({
  myName,
  targetName,
  budgetEur,
  onRevealComplete,
}: GiftRevealProps) {
  const [stage, setStage] = useState<"idle" | "shaking" | "opening" | "revealed">(
    "idle"
  );
  const [soundEnabled, setSoundEnabled] = useState(true);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const launchConfetti = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = width / 2;
    const originY = height * 0.44;

    const pieces: ConfettiPiece[] = Array.from({ length: 110 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 5 + Math.random() * 11;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 5 + Math.random() * 7,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.25,
        life: 1,
      };
    });

    let frame = 0;
    const animate = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.vx *= 0.99;
        p.rotation += p.rotSpeed;
        p.life -= 0.009;

        if (p.life > 0 && p.y < height + 30) {
          alive += 1;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
          ctx.restore();
        }
      }

      if (alive > 0 && frame < 180) {
        window.requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    window.requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (stage === "shaking") {
      const t = window.setTimeout(() => {
        setStage("opening");
        launchConfetti();
        if (soundEnabled) {
          playChristmasChime();
        }
      }, 560);
      return () => window.clearTimeout(t);
    }

    if (stage === "opening") {
      const t = window.setTimeout(() => {
        setStage("revealed");
      }, 540);
      return () => window.clearTimeout(t);
    }
  }, [stage, soundEnabled]);

  const handleTapGift = () => {
    if (stage !== "idle") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      if (soundEnabled) playChristmasChime();
      setStage("revealed");
      return;
    }
    setStage("shaking");
  };

  return (
    <section className="relative mx-auto flex min-h-[75dvh] max-w-md flex-col items-center justify-center px-4 py-8 text-center">
      <canvas
        ref={confettiCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40"
      />

      {stage !== "revealed" ? (
        <div className="flex flex-col items-center">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-amber-200 uppercase">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Speciaal voor {myName}
          </span>

          <h1 className="font-display mb-2 text-3xl font-bold text-amber-50 sm:text-4xl">
            Jouw geheime lootje staat klaar!
          </h1>
          <p className="mb-10 max-w-xs text-sm text-emerald-100/80">
            Zorg dat niemand stiekem meekijkt op je scherm en tik op het
            kerstcadeau om het uit te pakken.
          </p>

          {/* Interactive 3D-styled shaking Christmas gift button */}
          <button
            type="button"
            onClick={handleTapGift}
            disabled={stage !== "idle"}
            aria-label="Pak je geheime kerstcadeau uit"
            className="group relative flex h-56 w-56 cursor-pointer items-center justify-center rounded-full focus-visible:ring-4 focus-visible:ring-amber-300/70 disabled:cursor-default"
          >
            {/* Warm golden halo behind gift */}
            <div
              aria-hidden="true"
              className="absolute inset-2 rounded-full bg-amber-400/20 blur-2xl transition-transform duration-500 group-hover:scale-110"
            />

            <div
              className={`relative h-44 w-44 ${
                stage === "idle"
                  ? "gift-idle"
                  : stage === "shaking"
                    ? "gift-shaking"
                    : ""
              }`}
            >
              {/* Gift Lid + Bow */}
              <div
                className={`relative z-20 mx-auto w-[108%] -translate-x-[4%] ${
                  stage === "opening" ? "gift-lid-pop" : ""
                }`}
              >
                {/* Golden Ribbon Bow */}
                <div className="mx-auto mb-[-6px] flex w-24 items-end justify-center">
                  <div className="h-9 w-11 -rotate-18 rounded-tl-full rounded-tr-full rounded-bl-full border-4 border-amber-200 bg-gradient-to-br from-amber-300 to-amber-500 shadow-md" />
                  <div className="z-10 -mx-2 h-6 w-6 rounded-full border-2 border-amber-100 bg-amber-400 shadow" />
                  <div className="h-9 w-11 rotate-18 rounded-tl-full rounded-tr-full rounded-br-full border-4 border-amber-200 bg-gradient-to-bl from-amber-300 to-amber-500 shadow-md" />
                </div>

                {/* Lid rectangle */}
                <div className="relative h-11 w-full rounded-xl border border-amber-200/40 bg-gradient-to-b from-[#b91c34] to-[#881326] shadow-xl">
                  <div className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gradient-to-r from-amber-400 via-amber-200 to-amber-400" />
                </div>
              </div>

              {/* Gift Box Body */}
              <div className="relative z-10 -mt-1 h-32 w-full overflow-hidden rounded-b-2xl border-x border-b border-amber-200/30 bg-gradient-to-b from-[#99162b] via-[#7f1324] to-[#5e0c19] shadow-2xl">
                {/* Vertical golden ribbon */}
                <div className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gradient-to-r from-amber-500 via-amber-200 to-amber-500 shadow-inner" />
                {/* Horizontal golden ribbon */}
                <div className="absolute inset-x-0 top-1/2 h-6 -translate-y-1/2 bg-gradient-to-b from-amber-300 via-amber-200 to-amber-500 opacity-95" />
                {/* Subtle festive shine */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-white/20" />
              </div>
            </div>
          </button>

          <p className="mt-6 text-base font-semibold text-amber-200">
            {stage === "idle"
              ? "Tik op het cadeau om uit te pakken ✨"
              : "Tromgeroffel... 🥁"}
          </p>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-pressed={soundEnabled}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-950/60 px-4 py-2 text-xs font-medium text-emerald-100/85 transition-colors hover:border-amber-300/40 hover:text-amber-100"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>Kerstbelletje staat aan</span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-emerald-300/70" aria-hidden="true" />
                <span>Kerstbelletje staat uit</span>
              </>
            )}
          </button>
        </div>
      ) : (
        /* Revealed Golden Card */
        <div
          role="status"
          aria-live="polite"
          className="reveal-card-enter w-full rounded-3xl border-2 border-amber-300/70 bg-gradient-to-b from-[#174235] via-[#103026] to-[#0a2119] p-7 shadow-[0_24px_70px_rgba(0,0,0,0.6)]"
        >
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/50 bg-amber-400/15 text-3xl shadow-inner">
            🎁
          </div>

          <p className="text-xs font-semibold tracking-[0.18em] text-amber-200/90 uppercase">
            Ho ho ho, {myName}! Jij hebt getrokken:
          </p>

          <h1 className="font-display gold-shimmer mt-4 mb-3 bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-4xl font-bold text-transparent sm:text-5xl">
            {targetName}
          </h1>

          <div className="mx-auto my-5 h-px w-24 bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />

          <p className="text-sm leading-relaxed text-emerald-100/85">
            Richtbudget: <strong className="text-amber-200">€{budgetEur}</strong>.
            <br />
            Houd dit goed geheim voor de rest van de familie! 🤫
          </p>

          <button
            type="button"
            onClick={onRevealComplete}
            className="mt-7 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 px-6 py-3.5 text-base font-bold text-emerald-950 shadow-lg shadow-amber-900/30 transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>Bekijk verlanglijstje & cadeautips</span>
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
