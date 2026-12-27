export type DetectedTimer = {
  minutes: number;
  label: string;
  raw: string;
};

const TIME_PATTERN =
  /(\d+)\s*(?:[–-]\s*(\d+))?\s*(minutter|min\.?|min)\b/gi;

export function detectStepTimers(step: string): DetectedTimer[] {
  const timers: DetectedTimer[] = [];
  const seen = new Set<string>();
  for (const match of step.matchAll(TIME_PATTERN)) {
    const first = Number(match[1]);
    const second = match[2] ? Number(match[2]) : first;
    if (!Number.isFinite(first) || first <= 0) continue;
    const minutes = Math.max(first, Number.isFinite(second) ? second : first);
    const raw = match[0];
    const key = `${minutes}:${raw}`;
    if (seen.has(key)) continue;
    seen.add(key);
    timers.push({
      minutes,
      label: `⏱ ${minutes} min`,
      raw,
    });
  }
  return timers;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function playTimerChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.75);
    window.setTimeout(() => {
      void ctx.close();
    }, 900);
  } catch {
    // Browsers may block audio until a user gesture; the visual banner still shows.
  }
}

export function wakeLockSupported(): boolean {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}
