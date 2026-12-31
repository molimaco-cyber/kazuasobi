// きろくの ほかん(このタブレットの中だけ。そとには おくらない)
const KEY = 'kazuasobi.v1';
const pad = (n) => String(n).padStart(2, '0');

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const DEFAULTS = { level: 'normal', perTicket: 10, videoMin: 5, dailyMax: 3 };
export const AVATARS = ['#2f80ed', '#ff5d5d', '#2fbf71', '#ffb020', '#9b6bff'];
export const MAX_PROFILES = 5;

let memory = null; // localStorage が つかえない ときの かわり
let mine = '';     // さいごに この まどが かいた なかみ

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return memory; }
}
function write(d) {
  memory = d; mine = JSON.stringify(d);
  try { localStorage.setItem(KEY, mine); } catch (e) { /* ほぞん できなくても あそべる */ }
}
function newId() {
  return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}
function newProfile(i = 0) {
  return {
    id: newId(), name: '', avatar: i % AVATARS.length, ...DEFAULTS,
    progress: 0, tickets: 0, bag: [], last: 0, streak: 0,
    resume: null, seen: {}, days: {}, miss: {}, tries: {},
  };
}
function fresh() {
  return { v: 1, current: null, sound: true, voice: true, voiceType: 'a', channelsOff: [], bad: {}, profiles: [newProfile(0)] };
}

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const store = {
  d: null,

  load() {
    let d = read();
    if (!d || d.v !== 1 || !Array.isArray(d.profiles) || !d.profiles.length) d = fresh();
    if (!Array.isArray(d.channelsOff)) d.channelsOff = [];
    if (d.sound == null) d.sound = true;
    if (d.voice == null) d.voice = true;
    if (!d.voiceType) d.voiceType = 'a';
    if (!d.bad || typeof d.bad !== 'object') d.bad = {};
    for (const p of d.profiles) {
      for (const k in DEFAULTS) if (p[k] == null) p[k] = DEFAULTS[k];
      for (const k of ['days', 'miss', 'tries', 'seen']) if (!p[k] || typeof p[k] !== 'object') p[k] = {};
      if (!Array.isArray(p.bag)) p.bag = [];
      p.progress = Math.max(0, Math.min(+p.progress || 0, p.perTicket - 1));
      p.tickets = Math.max(0, +p.tickets || 0);
    }
    if (!d.profiles.some((p) => p.id === d.current)) d.current = d.profiles[0].id;
    this.d = d;
    this.prune();
    this.save();
    return d;
  },

  save() { write(this.d); },

  // べつの まどが かきかえて いたら よみなおす(よみなおした ときは true)
  sync() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw || raw === mine) return false;
    this.load();
    return true;
  },

  cur() { return this.d.profiles.find((p) => p.id === this.d.current) || this.d.profiles[0]; },

  setCurrent(id) { this.d.current = id; this.save(); },

  // きょうの きろく
  day(p = this.cur()) {
    const k = dayKey();
    if (!p.days[k]) p.days[k] = { q: 0, ok: 0, sec: 0, views: 0, miss: {} };
    return p.days[k];
  },

  addProfile() {
    if (this.d.profiles.length >= MAX_PROFILES) return null;
    const p = newProfile(this.d.profiles.length);
    this.d.profiles.push(p);
    this.save();
    return p;
  },

  removeProfile(id) {
    if (this.d.profiles.length <= 1) return false;
    this.d.profiles = this.d.profiles.filter((p) => p.id !== id);
    if (this.d.current === id) this.d.current = this.d.profiles[0].id;
    this.save();
    return true;
  },

  // ふるい ひの きろくを けす(60にち ぶんだけ のこす)
  prune() {
    for (const p of this.d.profiles) {
      const keys = Object.keys(p.days).sort();
      for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete p.days[k];
      for (const id of Object.keys(p.seen)) if (Date.now() - p.seen[id] > 60 * 864e5) delete p.seen[id];
    }
    // 「ながせなかった どうが」の しるしは 30にちで けす(また ためす)
    const old = dayKey(new Date(Date.now() - 30 * 864e5));
    for (const id of Object.keys(this.d.bad)) if (this.d.bad[id] < old) delete this.d.bad[id];
  },

  resetAll() { this.d = fresh(); this.d.current = this.d.profiles[0].id; this.save(); },
};

// つぎの かず(1〜10 を まんべんなく。にがてな かずは すこし おおめ)
export function drawNumber(p) {
  if (!p.bag.length) {
    const weak = Object.keys(p.miss).map(Number).filter((n) => n >= 1 && n <= 10 && p.miss[n] > 0)
      .sort((a, b) => p.miss[b] / (p.tries[b] || 1) - p.miss[a] / (p.tries[a] || 1)).slice(0, 2);
    const bag = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].concat(weak));
    // さいしょの 1もんは 5いかの かずから(はじめに「できた」を つくる)
    const i = bag.findIndex((n) => n <= 5 && n !== p.last);
    if (i >= 0) bag.push(bag.splice(i, 1)[0]);
    p.bag = bag;
  }
  let n = p.bag.pop();
  if (n === p.last && p.bag.length) { const m = p.bag.pop(); p.bag.push(n); n = m; }
  p.last = n;
  return n;
}
