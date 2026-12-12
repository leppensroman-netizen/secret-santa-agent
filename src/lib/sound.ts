/**
 * Gentle synthesized Christmas chime / sleigh-bell arpeggio using Web Audio API.
 * Zero external audio files needed; only triggered on explicit user gesture.
 */
export function playChristmasChime(): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Warm festive major-9th celesta / bell arpeggio (C5 -> E5 -> G5 -> B5 -> D6 -> G6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.08, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 1.0);
      overtone.stop(start + 1.0);
    });

    // Soft sleigh-bell shimmer (high filtered noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.09));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(5200, now + 0.12);
    bandpass.Q.setValueAtTime(4.0, now + 0.12);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.04, now + 0.12);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now + 0.12);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1800);
  } catch {
    // Gracefully ignore if browser audio is blocked
  }
}
