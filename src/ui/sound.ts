import { useCallback, useSyncExternalStore } from "react";

// Short synthesized blips: no audio files to download. Off by default.

const KEY = "sttt:sfx";
let enabled = false;
try {
  enabled = localStorage.getItem(KEY) === "on";
} catch {
  // storage unavailable
}
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

function tone(freq: number, duration: number, type: OscillatorType, gain = 0.05) {
  if (!enabled) return;
  try {
    ctx ??= new AudioContext();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // audio not available
  }
}

export const sfx = {
  place: (mark: "X" | "O") => tone(mark === "X" ? 880 : 587, 0.09, "square", 0.03),
  capture: () => {
    tone(523, 0.12, "triangle");
    setTimeout(() => tone(784, 0.16, "triangle"), 90);
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle"), i * 110)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.28, "sawtooth", 0.03), i * 150)),
  error: () => tone(140, 0.18, "sawtooth", 0.04),
};

export function useSound(): [boolean, () => void] {
  const on = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => enabled,
    () => false
  );
  const toggle = useCallback(() => {
    enabled = !enabled;
    try {
      localStorage.setItem(KEY, enabled ? "on" : "off");
    } catch {
      // ignore
    }
    listeners.forEach((l) => l());
    if (enabled) tone(988, 0.08, "square", 0.03);
  }, []);
  return [on, toggle];
}
