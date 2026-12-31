// おと(その場で つくる)と こえ(きかいの こえ)
export const prefs = { sound: true, voice: true };
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let ctx = null;
function ac() {
  if (!prefs.sound) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, at = 0, dur = 0.2, { type = 'sine', vol = 0.22, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.03);
}

function noise(at, dur, { vol = 0.14, from = 400, to = 2400 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t); src.stop(t + dur + 0.03);
}

// ド レ ミ ファ ソ ラ シ ド レ ミ(かぞえるたびに おとが あがる)
const SCALE = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51];

export const sfx = {
  tap(n) {
    const f = SCALE[Math.max(0, Math.min(9, n - 1))];
    tone(f, 0, 0.32, { type: 'triangle', vol: 0.3 }); tone(f * 2, 0, 0.18, { vol: 0.08 });
  },
  click() { tone(660, 0, 0.09, { type: 'triangle', vol: 0.18 }); },
  soft() { tone(330, 0, 0.16, { vol: 0.16, slide: 0.8 }); tone(262, 0.1, 0.2, { vol: 0.14, slide: 0.85 }); },
  ok() {
    tone(783.99, 0, 0.22, { type: 'triangle', vol: 0.28 });
    tone(1046.5, 0.16, 0.42, { type: 'triangle', vol: 0.28 });
    tone(1318.51, 0.16, 0.42, { vol: 0.1 });
  },
  arrive() { noise(0, 1.3, { vol: 0.1, from: 2200, to: 320 }); tone(880, 0.1, 0.18, { vol: 0.12 }); tone(698.46, 0.3, 0.3, { vol: 0.12 }); },
  depart() {
    [659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.13, 0.2, { type: 'triangle', vol: 0.2 }));
    noise(0.5, 1.2, { vol: 0.11, from: 320, to: 2600 });
  },
  step() { tone(587.33, 0, 0.12, { type: 'triangle', vol: 0.2 }); tone(880, 0.1, 0.22, { type: 'triangle', vol: 0.22 }); },
  couple() { tone(196, 0, 0.1, { type: 'square', vol: 0.1 }); tone(147, 0.07, 0.14, { type: 'square', vol: 0.09 }); },
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.14, 0.24, { type: 'triangle', vol: 0.26 }));
    [1046.5, 1318.51, 1567.98].forEach((f) => tone(f, 0.62, 0.9, { type: 'triangle', vol: 0.16 }));
  },
};

// ---- こえ ----
let voice = null;
const synth = () => ('speechSynthesis' in window ? window.speechSynthesis : null);

function pickVoice() {
  const s = synth(); if (!s) return;
  const vs = s.getVoices().filter((v) => /^ja([-_]|$)/i.test(v.lang));
  voice = vs.find((v) => /Google|Nanami|Kyoko|Haruka|Sayaka/i.test(v.name)) || vs[0] || null;
}
if (synth()) {
  pickVoice();
  try { synth().addEventListener('voiceschanged', pickVoice); } catch (e) { /* ふるい きかい */ }
}

// はなす。おわったら つぎへ すすめる(こえが でない きかいでも とまらない)
export function say(text, { rate = 0.95, pitch = 1.15 } = {}) {
  const s = synth();
  if (!prefs.voice || !s || !text) return wait(Math.min(1600, 250 + text.length * 70));
  return new Promise((res) => {
    let done = false;
    const fin = () => { if (!done) { done = true; res(); } };
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP'; if (voice) u.voice = voice;
      u.rate = rate; u.pitch = pitch; u.volume = 1;
      u.onend = fin; u.onerror = fin;
      if (s.speaking || s.pending) s.cancel();
      s.speak(u);
    } catch (e) { fin(); }
    setTimeout(fin, 1200 + text.length * 280);
  });
}

export function hush() { const s = synth(); if (s) { try { s.cancel(); } catch (e) { /* なにもしない */ } } }

// さいしょの タッチで おとと こえを つかえるように する
export function unlockAudio() {
  ac();
  const s = synth();
  if (s) { try { s.cancel(); s.resume(); pickVoice(); } catch (e) { /* なにもしない */ } }
}
