// Emberfall Isle — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and a little noise. Created lazily on the
// first player gesture, so browsers never complain.
let ctx = null;
let master = null;

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.16;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume();
}

function tone(freq, dur, type, slideTo, when) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + (when || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.9, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, low) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low || 900;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.7, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export function playSound(name) {
  if (!audio()) return;
  switch (name) {
    case 'chop':
      noiseBurst(0.09, 700);
      tone(140, 0.08, 'square', 90);
      break;
    case 'strike':
      noiseBurst(0.07, 1600);
      tone(220, 0.06, 'triangle', 160);
      break;
    case 'pick':
      tone(660, 0.09, 'sine', 990);
      break;
    case 'craft':
      tone(392, 0.1, 'triangle');
      tone(523, 0.12, 'triangle', null, 0.09);
      tone(659, 0.16, 'triangle', null, 0.18);
      break;
    case 'hit':
      noiseBurst(0.12, 500);
      tone(110, 0.12, 'sawtooth', 60);
      break;
    case 'swing':
      noiseBurst(0.06, 2400);
      break;
    case 'eat':
      tone(520, 0.07, 'sine', 700);
      tone(700, 0.08, 'sine', 880, 0.07);
      break;
    case 'hurt':
      tone(90, 0.25, 'sawtooth', 45);
      break;
    case 'howl':
      tone(420, 0.9, 'sawtooth', 260);
      tone(630, 0.9, 'sine', 390, 0.05);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', null, i * 0.13));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', null, i * 0.16));
      break;
    default:
      break;
  }
}
