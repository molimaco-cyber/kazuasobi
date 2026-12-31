// おと(その場で つくる)と こえ(先に作っておいた しぜんな こえ)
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
// 先に作っておいた しぜんな こえ(voice/*.bin)を ながす。ない ときだけ、タブレットの きかいの こえで よむ。
export const VOICES = [
  { id: 'a', name: 'おねえさん', sub: 'ふつうの声' },
  { id: 'b', name: 'おねえさん', sub: 'かわいい声' },
  { id: 'c', name: 'おじさん', sub: 'ほがらかな声' },
];
// しらべる ための メモ(この がめんの 中だけ。そとには おくらない)
export const note = (...a) => { const l = (window.__kz = window.__kz || []); l.push([new Date().toISOString().slice(11, 19), ...a]); if (l.length > 300) l.shift(); };

// こえの ふくろ: [4バイト=みだしの長さ][みだし JSON][MP3 を つなげた もの]
async function openPack(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const dec = new O(1, 1, 44100), clips = new Map();
  await Promise.all(Object.entries(head.clips).map(async ([k, [at, len]]) => {
    try { clips.set(k, await dec.decodeAudioData(buf.slice(4 + n + at, 4 + n + at + len))); } catch (e) { note('voice decode', k); }
  }));
  return { head, clips };
}
const getBin = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); });

let pack = null, packId = '', packP = null;
export function loadVoice(id) {
  if (!VOICES.some((v) => v.id === id)) id = VOICES[0].id;
  if (id === packId && packP) return packP;
  packId = id;
  const p = getBin(`voice/${id}.bin`).then(openPack)
    .then((o) => { if (packId === id) pack = o.clips; })
    .catch((e) => { note('voice', id, String(e)); if (packId === id) packP = null; });
  packP = p;
  return p;
}

// ---- なまえを よぶ こえ(かぎが ないと ひらけない ふくろ。かぎは この タブレットの中だけに ほぞん) ----
const NAME_KEY = 'kazuasobi.nk';
let names = null;
const plain = (s) => String(s || '').normalize('NFKC').replace(/[\s・]/g, '').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
function readName(name) { // かんじ → ひらがな(ふくろの中の ひょうを つかう)
  let s = plain(name);
  if (names) for (const [from, to] of Object.entries(names.head.alias || {})) if (s.startsWith(from)) { s = to + s.slice(from.length); break; }
  return s;
}
// アドレスの うしろの #n=かぎ を うけとる(うけとったら アドレスから けす)
export function takeNameKey() {
  const m = /[#&]n=([\w-]{22})(?:&|$)/.exec(location.hash);
  if (!m) return false;
  try { localStorage.setItem(NAME_KEY, m[1]); } catch (e) { /* ほぞん できない ときは こんかいだけ */ }
  history.replaceState(null, '', location.pathname + location.search);
  return m[1];
}
export async function loadNames(now) {
  let k = now;
  if (!k) { try { k = localStorage.getItem(NAME_KEY); } catch (e) { /* なし */ } }
  if (!k || !(window.crypto && crypto.subtle)) return false;
  try {
    const raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '=='), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const buf = await getBin('voice/n.bin');
    names = await openPack(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)));
    return true;
  } catch (e) { note('names', String(e)); return false; }
}
export const hasNames = () => !!names;
// 声で なんと 呼ぶか(呼びかたは、かぎつきの ふくろの中で きめてある)。呼べない なまえは ''
export function callName(name) {
  const n = readName(name);
  if (!names || !n || !names.clips.has(`${packId}|${n}|すごい！`)) return '';
  return (names.head.as || {})[n] || n;
}

// ---- はなす ----
let talk = null, turn = 0;
function voiceOut() { // こえの ための でぐち(「音を 出す」が オフでも、こえは 出せる)
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
function stopTalk() {
  const t = talk; talk = null;
  if (!t) return;
  try {
    const at = ctx.currentTime;
    t.out.gain.cancelScheduledValues(at); t.out.gain.setValueAtTime(1, at); t.out.gain.linearRampToValueAtTime(0, at + 0.03);
    for (const s of t.srcs) s.stop(at + 0.04);
  } catch (e) { /* なにもしない */ }
  t.fin();
}
// ことば1つ → 音(なまえつきは「なまえの ふくろ」から。なければ なまえなしの ことば)
function clipOf(part) {
  if (typeof part === 'string') return pack.get(part);
  const c = names && part.name && names.clips.get(`${packId}|${readName(part.name)}|${part.text}`);
  return c || pack.get(part.text);
}
const words = (parts) => parts.filter((x) => typeof x !== 'number').map((x) => (typeof x === 'string' ? x : x.text)).join(' ');

function playClips(parts) {
  const c = voiceOut(); if (!c || !pack) return null;
  const list = [];
  for (const x of parts) {
    if (typeof x === 'number') { list.push(x); continue; }
    const b = clipOf(x);
    if (!b) { note('voice missing', typeof x === 'string' ? x : x.text); return null; }
    list.push(b);
  }
  note('say', words(parts), parts.some((x) => x.name && names && names.clips.has(`${packId}|${readName(x.name)}|${x.text}`)) ? 'なまえつき' : '');
  return new Promise((res) => {
    let done = false;
    const me = { srcs: [], out: c.createGain(), fin: () => { if (!done) { done = true; res(); } } };
    me.out.connect(c.destination);
    let at = c.currentTime + 0.01;
    for (const b of list) {
      if (typeof b === 'number') { at += b; continue; }
      const s = c.createBufferSource(); s.buffer = b; s.connect(me.out); s.start(at);
      me.srcs.push(s); at += b.duration;
    }
    talk = me;
    const last = me.srcs[me.srcs.length - 1];
    const end = () => { if (talk === me) talk = null; me.fin(); };
    if (last) last.onended = end; else end();
    setTimeout(end, (at - c.currentTime) * 1000 + 600); // 音が とまっている きかいでも つぎへ すすむ
  });
}

// はなす。おわったら つぎへ すすめる(こえが でない きかいでも とまらない)
// say('ことば', …)。すうじを まぜると、その びょうすう だけ まつ。{ name, text } は なまえつき
export async function say(...parts) {
  const mine = ++turn, text = words(parts);
  stopTalk();
  if (!prefs.voice || !text) return wait(Math.min(1600, 250 + text.length * 70));
  if (!pack && packP) { // まだ よみこみちゅう → すこし まつ(まにあわない ときは だまって すすむ)
    await Promise.race([packP, wait(2500)]);
    if (mine !== turn) return undefined;
    if (!pack && packP) return wait(Math.min(1600, 250 + text.length * 70));
  }
  const p = playClips(parts);
  if (p) return p;
  return machine(text);
}

// タブレットの きかいの こえ(こえの ふくろが よめない ときだけ)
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
function machine(text) {
  const s = synth();
  if (!s) return wait(Math.min(1600, 250 + text.length * 70));
  note('machine voice', text);
  return new Promise((res) => {
    let done = false;
    const fin = () => { if (!done) { done = true; res(); } };
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP'; if (voice) u.voice = voice;
      u.rate = 1; u.pitch = 1; u.volume = 1;
      u.onend = fin; u.onerror = fin;
      if (s.speaking || s.pending) s.cancel();
      s.speak(u);
    } catch (e) { fin(); }
    setTimeout(fin, 1200 + text.length * 280);
  });
}

export function hush() {
  turn++; stopTalk();
  const s = synth(); if (s) { try { s.cancel(); } catch (e) { /* なにもしない */ } }
}

// さいしょの タッチで おとと こえを つかえるように する
export function unlockAudio() {
  ac(); voiceOut();
  const s = synth();
  if (s) { try { s.cancel(); s.resume(); pickVoice(); } catch (e) { /* なにもしない */ } }
}
