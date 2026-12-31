// ごほうびの どうが(きっぷ 1まいで 1ぽん。きめた じかんで とまる。つづきは つぎの きっぷで)
import { store, dayKey } from './store.js';
import { sfx, say, hush } from './audio.js';
import { ICON, pieceSVG } from './trains.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const thumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
// しらべる ための メモ(この がめんの 中だけ。そとには おくらない)
const note = (...a) => { const l = (window.__kz = window.__kz || []); l.push([new Date().toISOString().slice(11, 19), ...a]); if (l.length > 80) l.shift(); };

// しらべる とき だけ: アドレスの うしろに ?nosandbox=1 を つけると、かこい(sandbox)を はずす
const SANDBOX = /[?&]nosandbox=1/.test(location.search) ? '' : ' sandbox="allow-scripts allow-same-origin"';

// ---- どうがの いちらん ----
let catalog = null, loading = null;
export function loadCatalog() {
  if (catalog) return Promise.resolve(catalog);
  if (!loading) {
    loading = fetch('data/videos.json', { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((j) => { catalog = j; return j; })
      .catch((e) => { loading = null; throw e; });
  }
  return loading;
}
export const getCatalog = () => catalog;

function pool() {
  const off = new Set(store.d.channelsOff), bad = store.d.bad || {};
  return catalog.videos.filter((v) => catalog.channels[v.c] && !off.has(catalog.channels[v.c].id) && !bad[v.id]);
}
// まだ みていない どうがを えらぶ(チャンネルを さきに くじびき → どの チャンネルも おなじくらい でる)
function pickNew(p, exclude, avoidChannels) {
  const all = pool().filter((v) => !exclude.has(v.id));
  if (!all.length) return null;
  const now = Date.now();
  let cand = all.filter((v) => !(p.seen[v.id] && now - p.seen[v.id] < 14 * 864e5));
  if (cand.length < 4) cand = all;
  let chans = [...new Set(cand.map((v) => v.c))];
  const other = chans.filter((c) => !avoidChannels.includes(c));
  if (other.length) chans = other;
  const c = rnd(chans);
  return rnd(cand.filter((v) => v.c === c));
}

// ---- YouTube の プレーヤーの ぶひん ----
let apiP = null;
function api() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (!apiP) {
    apiP = new Promise((res, rej) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
      s.onerror = () => { apiP = null; rej(new Error('api')); };
      document.head.appendChild(s);
      setTimeout(() => { if (!(window.YT && window.YT.Player)) { apiP = null; rej(new Error('timeout')); } }, 15000);
    });
  }
  return apiP;
}

export function createReward(root, hooks) {
  const $ = (s) => root.querySelector(s);
  const elCards = $('#rw-cards'), elFrame = $('#rw-frame'), elCover = $('#rw-cover'), elSoon = $('#rw-soon'), elEnd = $('#rw-end'), elX = $('#rw-x');
  let p = null, options = [], cur = null, player = null, timer = 0, session = 0;
  let watched = 0, savedSec = 0, lastT = null, started = false, stall = 0, limit = 300, soon = false, tries = 0, shownAt = 0, holdT = 0, retried = false;

  const view = (name) => { root.dataset.view = name; shownAt = Date.now(); };
  const setTouch = (on) => elFrame.classList.toggle('touch', on);

  // ---- 2まいの えから えらぶ ----
  async function open() {
    const s = ++session;
    p = store.cur(); tries = 0;
    stopPlayer();
    view('load');
    try { await loadCatalog(); } catch (e) { if (s === session) fail(); return; }
    if (s !== session) return;
    const off = new Set(store.d.channelsOff), bad = store.d.bad || {};
    options = [];
    const exclude = new Set();
    if (p.resume && p.resume.id) {
      const r = p.resume;
      const v = catalog.videos.find((x) => x.id === r.id) || { id: r.id, t: r.title || '', s: r.dur || 0, c: r.c };
      const ch = catalog.channels[v.c];
      if (ch && !off.has(ch.id) && !bad[v.id]) { options.push({ v, resume: true }); exclude.add(v.id); }
    }
    while (options.length < 2) {
      const v = pickNew(p, exclude, options.map((o) => o.v.c));
      if (!v) break;
      options.push({ v, resume: false }); exclude.add(v.id);
    }
    if (!options.length) { fail(); return; }
    elCards.innerHTML = options.map((o, i) => `<button type="button" class="rw-card" data-i="${i}"><span class="th"><img src="${thumb(o.v.id)}" alt="" draggable="false">${o.resume ? '<i class="rib">つづき</i>' : ''}<i class="playmark"></i></span><b>${esc(o.v.t)}</b></button>`).join('');
    view('pick');
    say(options[0].resume ? 'つづきを みる？ それとも、ちがう どうがを みる？' : 'どっちを みる？ すきな ほうを タッチしてね');
  }
  elCards.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.rw-card');
    if (!b || Date.now() - shownAt < 800) return;
    e.preventDefault(); sfx.click(); hush();
    play(options[+b.dataset.i]);
  });
  $('#rw-home').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.click(); close(); hooks.exit('home'); });

  // ---- ながす ----
  async function play(o) {
    const s = ++session;
    cur = o; watched = 0; savedSec = 0; lastT = null; started = false; stall = 0; soon = false; retried = false;
    limit = Math.max(1, p.videoMin) * 60;
    stopPlayer();
    elSoon.classList.remove('on'); setTouch(false);
    elCover.classList.add('on');
    view('play');
    try { await api(); } catch (e) { if (s === session) fail(); return; }
    if (s !== session) return;
    mount(s, o.resume && p.resume ? Math.max(0, Math.floor(p.resume.t) - 3) : 0);
  }
  // プレーヤーを おく(startAt びょうめ から)
  function mount(s, startAt) {
    const q = new URLSearchParams({ enablejsapi: '1', origin: location.origin, playsinline: '1', controls: '0', disablekb: '1', fs: '0', rel: '0', iv_load_policy: '3', autoplay: '1', hl: 'ja', start: String(startAt) });
    // sandbox: そとの ページを ひらいたり、べつの がめんに とんだり できないように する
    elFrame.innerHTML = `<iframe id="rw-yt" src="https://www.youtube.com/embed/${encodeURIComponent(cur.v.id)}?${q}" allow="autoplay; encrypted-media"${SANDBOX} referrerpolicy="strict-origin-when-cross-origin" title="どうが"></iframe>`;
    player = new window.YT.Player('rw-yt', {
      events: {
        onReady: () => {
          try { player.playVideo(); } catch (e) { /* なにもしない */ }
          // じゅんびが できたら まくを あける(こうこくや さいせいボタンが みえるように)
          setTimeout(() => { if (s === session) elCover.classList.remove('on'); }, 400);
        },
        onStateChange: (e) => { note('state', e.data); if (s === session && e.data === 0) finish('ended'); },
        onError: (e) => { note('error', e.data); if (s === session) broken(e.data); },
      },
    });
    clearInterval(timer);
    timer = setInterval(() => tick(s), 500);
  }

  function tick(s) {
    if (s !== session || !player || typeof player.getPlayerState !== 'function') return;
    let st, t, dur;
    try { st = player.getPlayerState(); t = player.getCurrentTime() || 0; dur = player.getDuration() || 0; } catch (e) { return; }
    const step = lastT == null ? 0 : t - lastT;
    if (st === 1 && step > 0.05 && step < 2.5) {
      watched += step; stall = 0;
      if (!started) begin();
      elCover.classList.remove('on');
      setTouch(false);
    } else if (!document.hidden && st !== 3) {
      stall += 0.5;
      if (stall >= 4) setTouch(true); // こうこく・とまった とき → がめんを さわれるように する(スキップが おせる)
      if (started && st === 2 && stall >= 1) { try { player.playVideo(); } catch (e) { /* なにもしない */ } }
    }
    lastT = t;
    if (!started) return;
    if (watched - savedSec >= 5) persist(t, dur);
    const left = Math.min(limit - watched, dur > 0 ? dur - t : Infinity);
    if (left <= 60 && !soon) {
      soon = true;
      elSoon.querySelector('.mini').style.animationDuration = `${Math.max(5, Math.round(left))}s`;
      elSoon.classList.add('on');
    }
    if (watched >= limit) finish('time');
  }
  // はじめて うごいた とき: きっぷを 1まい つかう
  function begin() {
    started = true;
    p.tickets = Math.max(0, p.tickets - 1);
    store.day(p).views++;
    store.save();
  }
  function persist(t, dur) {
    store.day(p).sec += watched - savedSec; savedSec = watched;
    p.resume = { id: cur.v.id, t, title: cur.v.t, dur: dur || cur.v.s, c: cur.v.c };
    store.save();
  }
  function stopPlayer() {
    clearInterval(timer);
    if (player) { try { player.destroy(); } catch (e) { /* なにもしない */ } }
    player = null;
    elFrame.innerHTML = '';
  }

  function finish(why) {
    note('finish', why, Math.round(watched));
    session++;
    let t = lastT || 0, dur = 0;
    try { t = player.getCurrentTime() || t; dur = player.getDuration() || 0; player.pauseVideo(); } catch (e) { /* なにもしない */ }
    if (started) {
      const d = store.day(p);
      d.sec += Math.max(0, watched - savedSec); savedSec = watched;
      const leftInVideo = (dur || cur.v.s) - t;
      if (why === 'ended' || leftInVideo < 20) { p.resume = null; p.seen[cur.v.id] = Date.now(); }
      else p.resume = { id: cur.v.id, t, title: cur.v.t, dur: dur || cur.v.s, c: cur.v.c };
      if (why === 'stop' && watched < 30) { p.tickets++; d.views = Math.max(0, d.views - 1); } // すぐ やめた ときは きっぷを かえす
      store.save();
    }
    stopPlayer();
    if (why === 'stop') { hooks.exit('home'); return; }
    elEnd.innerHTML = `<div class="card pop"><div class="endtrain">${pieceSVG()}</div><p class="msg">おしまい！</p><p class="sub">${p.resume ? 'つづきは、また こんど' : 'また あそんで、きっぷを あつめよう'}</p><div class="row">`
      + '<button type="button" class="big go" data-a="play"><i class="tri"></i>あそぶ</button>'
      + `<button type="button" class="big homeb" data-a="home">${ICON.home}</button></div></div>`;
    view('end');
    say(p.resume ? 'おしまい！ つづきは、また こんど みようね' : 'おしまい！ また あそんで、きっぷを あつめようね');
  }
  // エラーの とき
  function broken(code) {
    if (started) {
      // とちゅうで とまった → いちど だけ、おなじ ところから やりなおす。だめなら おしまい(つづきは のこす)
      if (retried) { finish('error'); return; }
      retried = true;
      const at = Math.max(0, Math.floor(lastT || 0));
      stopPlayer();
      lastT = null; stall = 0;
      elCover.classList.add('on');
      mount(++session, at);
      return;
    }
    if ([100, 101, 150, 153].includes(code)) { // うめこみ できない・きえた どうが → しるしを つけて もう ださない
      if (!store.d.bad) store.d.bad = {};
      store.d.bad[cur.v.id] = dayKey();
      if (p.resume && p.resume.id === cur.v.id) p.resume = null;
      store.save();
    }
    stopPlayer();
    if (++tries >= 3) { fail(); return; }
    const v = pickNew(p, new Set([cur.v.id]), []);
    if (!v) { fail(); return; }
    play({ v, resume: false });
  }
  function fail() {
    session++;
    stopPlayer();
    elEnd.innerHTML = `<div class="card pop"><p class="msg">いまは どうがが みられないみたい</p><p class="sub">インターネットを たしかめてね(きっぷは へっていないよ)</p><div class="row"><button type="button" class="big homeb" data-a="home">${ICON.home}</button></div></div>`;
    view('end');
    say('いまは、どうがが みられないみたい。おうちの ひとに きいてね');
  }
  elEnd.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || Date.now() - shownAt < 800) return;
    e.preventDefault(); sfx.click(); hush();
    hooks.exit(b.dataset.a);
  });

  // ---- とちゅうで やめる(みぎうえの × を ながおし) ----
  elX.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    elX.classList.add('hold');
    clearTimeout(holdT);
    holdT = setTimeout(() => { elX.classList.remove('hold'); if (root.dataset.view === 'play') finish('stop'); }, 1500);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) elX.addEventListener(ev, () => { clearTimeout(holdT); elX.classList.remove('hold'); });

  // がめんを とじた・もどった とき
  document.addEventListener('visibilitychange', () => {
    if (root.dataset.view !== 'play' || !player) return;
    try { if (document.hidden) player.pauseVideo(); else if (started) player.playVideo(); } catch (e) { /* なにもしない */ }
  });

  function close() { session++; hush(); stopPlayer(); root.dataset.view = ''; }

  return { open, close };
}
