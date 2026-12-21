'use client';

// Feedback kit: short synthesized sounds (no audio files), vibration where the browser allows it
// (Android; iPhone browsers ignore it), and the member's sound preference.

export type Cue = 'tap' | 'save' | 'pop' | 'celebrate' | 'undo' | 'error';
const KEY = 'lsb_sound';
let ctx: AudioContext | null = null;

export function soundOn() {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setSoundOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private mode */ }
}

function audio() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  if (!AC) return null;
  ctx = ctx ?? new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// One soft note: sine/triangle with a fast attack and exponential decay.
function note(ac: AudioContext, freq: number, start: number, length: number, volume: number, type: OscillatorType = 'sine') {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

export function play(cue: Cue) {
  if (!soundOn()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (cue) {
    case 'tap': note(ac, 1200, t, 0.05, 0.03, 'triangle'); break;
    case 'pop': note(ac, 700, t, 0.07, 0.08, 'triangle'); note(ac, 1050, t + 0.04, 0.09, 0.06, 'triangle'); break;
    case 'save': note(ac, 880, t, 0.22, 0.09); note(ac, 1318.5, t + 0.09, 0.35, 0.08); break;
    case 'celebrate': [1046.5, 1318.5, 1568, 2093].forEach((f, i) => note(ac, f, t + i * 0.09, 0.45, 0.07)); break;
    case 'undo': note(ac, 660, t, 0.12, 0.06); note(ac, 494, t + 0.08, 0.18, 0.05); break;
    case 'error': note(ac, 220, t, 0.18, 0.06, 'triangle'); break;
  }
}

export function buzz(cue: Cue) {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  const pattern: Record<Cue, number | number[]> = { tap: 8, pop: 12, save: 18, celebrate: [20, 60, 30], undo: 10, error: [30, 40, 30] };
  try { navigator.vibrate(pattern[cue]); } catch { /* ignored */ }
}

export function feedback(cue: Cue) {
  play(cue);
  buzz(cue);
}
