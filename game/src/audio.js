// Emberfall Duel — synthesized sound effects. No audio files: every sound is
// a few oscillators and filtered noise shaped by envelopes. The context is
// created lazily on the first user gesture, as browsers require.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.15, gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.12, gain = 0.1, freq = 900, q = 0.8, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.06 }); },
  select() { tone(880, { type: 'triangle', dur: 0.09, gain: 0.07, slide: 220 }); },
  draw() { noise({ dur: 0.09, gain: 0.05, freq: 2400, q: 0.5 }); },
  play() {
    noise({ dur: 0.16, gain: 0.1, freq: 700, q: 0.6 });
    tone(180, { type: 'sine', dur: 0.18, gain: 0.14, slide: -70 });
    tone(523, { type: 'triangle', dur: 0.14, gain: 0.06, delay: 0.03 });
  },
  attack() { noise({ dur: 0.14, gain: 0.09, freq: 1500, q: 0.7 }); },
  hit() {
    tone(140, { type: 'square', dur: 0.12, gain: 0.07, slide: -60 });
    noise({ dur: 0.1, gain: 0.1, freq: 500, q: 0.6 });
  },
  heroHit() {
    tone(90, { type: 'sine', dur: 0.3, gain: 0.2, slide: -35 });
    noise({ dur: 0.22, gain: 0.12, freq: 320, q: 0.5 });
  },
  death() { tone(320, { type: 'sawtooth', dur: 0.28, gain: 0.05, slide: -240 }); },
  shield() { tone(1180, { type: 'triangle', dur: 0.16, gain: 0.08, slide: -500 }); },
  heal() {
    tone(659, { type: 'sine', dur: 0.16, gain: 0.07 });
    tone(988, { type: 'sine', dur: 0.22, gain: 0.07, delay: 0.09 });
  },
  error() { tone(196, { type: 'square', dur: 0.12, gain: 0.05 }); },
  turn() { tone(440, { type: 'triangle', dur: 0.12, gain: 0.06 }); tone(587, { type: 'triangle', dur: 0.14, gain: 0.06, delay: 0.08 }); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.34, gain: 0.11, delay: i * 0.13 }));
    tone(1319, { type: 'sine', dur: 0.6, gain: 0.09, delay: 0.55 });
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.36, gain: 0.1, delay: i * 0.16 }));
  },
};
