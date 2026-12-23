/* Tennis noises made from scratch: no audio files. Silent until someone turns it on. */
import { useSyncExternalStore } from "react";

let audio = null;
let on = false;
let hiss = null;
const listeners = new Set();

export function toggleSound() {
  on = !on;
  if (on) {
    audio ??= new AudioContext();
    audio.resume();
    if (!hiss) {
      hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    strike();
  }
  listeners.forEach((l) => l());
}

function burst({ type = "bandpass", frequency, q = 1, gain, attack = 0.002, length }) {
  const now = audio.currentTime;
  const noise = audio.createBufferSource();
  noise.buffer = hiss;
  const filter = audio.createBiquadFilter();
  Object.assign(filter, { type });
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(gain, now + attack);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + length);
  noise.connect(filter).connect(volume).connect(audio.destination);
  noise.start(now, Math.random());
  noise.stop(now + length + 0.05);
}

function thump(from, to, gain, length) {
  const now = audio.currentTime;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(from, now);
  tone.frequency.exponentialRampToValueAtTime(to, now + length);
  volume.gain.setValueAtTime(gain, now);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + length);
  tone.connect(volume).connect(audio.destination);
  tone.start(now);
  tone.stop(now + length + 0.02);
}

/** Racket on ball. */
export function strike(power = 1) {
  if (!on) return;
  thump(420 * power, 150, 0.32, 0.09);
  burst({ frequency: 1900, q: 1.2, gain: 0.28, length: 0.05 });
}

/** Ball on court: a dull thud on clay, a crack on hard court, a soft tap on grass. */
export function land(surface) {
  if (!on) return;
  const [pitch, hissAt, gain] = { Clay: [140, 700, 0.2], Hard: [230, 2400, 0.22], Grass: [110, 480, 0.14] }[surface] || [180, 1200, 0.2];
  thump(pitch, pitch * 0.5, 0.26, 0.08);
  burst({ frequency: hissAt, q: 0.8, gain, length: surface === "Clay" ? 0.13 : 0.05 });
}

export function applause(big = 1) {
  if (!on) return;
  burst({ frequency: 1500, q: 0.45, gain: 0.16 * big, attack: 0.35, length: 1.9 });
  for (let i = 0; i < 26 * big; i++) setTimeout(() => on && burst({ frequency: 1100 + Math.random() * 1500, q: 2.5, gain: 0.05, length: 0.03 }), Math.random() * 1500);
}

export function groan() {
  if (!on) return;
  burst({ type: "lowpass", frequency: 420, q: 0.8, gain: 0.3, attack: 0.18, length: 1.1 });
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useSound = () => useSyncExternalStore(subscribe, () => on);
