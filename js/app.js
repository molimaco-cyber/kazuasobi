// はじまり・がめんの きりかえ
import { store, AVATARS } from './store.js';
import { sfx, say, unlockAudio, prefs, hush, loadVoice, loadNames, takeNameKey } from './audio.js';
import { createGame, setRoute, stars, confetti, bump } from './game.js';
import { ICON, trainHTML, newLook, pieceSVG, TYPES } from './trains.js';
import { initParent } from './parent.js';
import { createReward, loadCatalog, getCatalog } from './reward.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tap = (el, fn) => el.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); fn(e); });

// がめんの おおきさに あわせる(よこ 10 : たて 6.25 の ぶたい)
const fit = () => { document.documentElement.style.fontSize = `${Math.min(innerWidth / 10, innerHeight / 6.25)}px`; };
fit();
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 300));
for (const ev of ['contextmenu', 'dragstart', 'gesturestart']) addEventListener(ev, (e) => e.preventDefault());

store.load();
prefs.sound = store.d.sound; prefs.voice = store.d.voice;

// ---- こえを よんでおく(なまえを よぶ こえは、かぎの ついた リンクを 1かい ひらいた タブレットだけ) ----
loadVoice(store.d.voiceType);
const nameKey = takeNameKey();
loadNames(nameKey).then((ok) => { if (nameKey) toast(ok ? 'なまえを 呼ぶ声が 入りました' : 'なまえの声を 読みこめませんでした。もういちど リンクを 開いてください'); });
function toast(text) {
  const t = document.createElement('p'); t.className = 'toast'; t.textContent = text;
  $('#stage').appendChild(t); setTimeout(() => t.remove(), 7000);
}

const fx = $('#fx');
$('#g-home').innerHTML = ICON.home;
$('#h-gear').innerHTML = ICON.gear;
$('#rw-home').innerHTML = ICON.home;
$('#rw-soon .mini').innerHTML = pieceSVG();
const SCREENS = ['title', 'who', 'home', 'game', 'reward'];
let current = 'title';
function show(name) {
  current = name;
  for (const s of SCREENS) $(`#s-${s}`).classList.toggle('on', s === name);
  document.body.dataset.screen = name;
}

// ---- ぜんがめん・がめんを けさない ----
function goFull() {
  const el = document.documentElement;
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  if (standalone || document.fullscreenElement || !matchMedia('(pointer: coarse)').matches || !el.requestFullscreen) return;
  try {
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); })
      .catch(() => {});
  } catch (e) { /* できなくても あそべる */ }
}
let wake = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator && !wake) {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    }
  } catch (e) { /* なにもしない */ }
}

// ---- はじめの がめん ----
$('#title-train').innerHTML = trainHTML(newLook('shinkansen'), 4);
tap($('#btn-start'), () => {
  unlockAudio(); sfx.ok(); goFull(); keepAwake();
  if (store.d.profiles.length > 1) showWho(); else showHome(true);
});

// ---- だれが あそぶ？ ----
const face = (p) => `<span class="face" style="--c:${AVATARS[p.avatar % AVATARS.length]}">${pieceSVG()}</span>`;
function showWho() {
  $('#who-list').innerHTML = store.d.profiles.map((p, i) => `<button type="button" class="who" data-id="${p.id}">${face(p)}<b>${esc(p.name) || `${i + 1}ばん`}</b></button>`).join('');
  show('who');
  say('だれが あそぶ？');
}
tap($('#who-list'), (e) => {
  const b = e.target.closest('.who'); if (!b) return;
  sfx.click(); store.setCurrent(b.dataset.id); showHome(true);
});

// ---- おうち(ホーム) ----
function tvState(p) {
  if (store.day(p).views >= p.dailyMax) return 'limit';
  return p.tickets > 0 ? 'ok' : 'none';
}
function showHome(greet) {
  const p = store.cur();
  const who = $('#h-who');
  who.innerHTML = `${face(p)}<b>${esc(p.name)}</b>`;
  who.classList.toggle('multi', store.d.profiles.length > 1);
  setRoute($('#h-route'), p);
  const left = p.perTicket - p.progress;
  $('#h-left').innerHTML = `あと <b>${left}</b>もんで きっぷ！`;
  $('#h-tix').innerHTML = `${ICON.ticket}<b>${p.tickets}</b>`;
  const st = tvState(p), tv = $('#h-tv');
  tv.dataset.st = st;
  tv.innerHTML = `${st === 'limit' ? ICON.moon : ICON.tv}<span>${st === 'limit' ? 'また あした' : 'どうが'}</span>`;
  $('#h-train').innerHTML = trainHTML(newLook(TYPES[Math.floor(Math.random() * TYPES.length)]), 3);
  show('home');
  if (greet) say(0.35, { name: p.name, text: 'いっしょに あそぼう！' });
}
tap($('#h-who'), () => { if (store.d.profiles.length > 1) { sfx.click(); showWho(); } });
tap($('#h-play'), () => { unlockAudio(); sfx.click(); goFull(); keepAwake(); show('game'); game.start(); });
tap($('#h-tv'), () => {
  const p = store.cur(), st = tvState(p);
  if (st === 'none') { sfx.soft(); bump($('#h-tv')); say('もんだいを といて、きっぷを あつめよう'); return; }
  if (st === 'limit') { sfx.soft(); bump($('#h-tv')); say('きょうの どうがは おしまい。また あした みようね'); return; }
  startReward();
});

// ---- ごほうびの どうが ----
const reward = createReward($('#s-reward'), {
  exit: (where) => {
    reward.close();
    if (where === 'play') { show('game'); game.start(); } else showHome(false);
  },
});
function startReward() { sfx.click(); hush(); keepAwake(); show('reward'); reward.open(); }
loadCatalog().catch(() => {}); // さきに よんでおく(つながらなくても あそべる)

// ---- ゲーム ----
const game = createGame($('#s-game'), {
  stars: () => stars(fx),
  confetti: () => confetti(fx),
  canWatch: (p) => tvState(p) === 'ok',
  exit: (where) => { showHome(false); if (where === 'reward') startReward(); },
});

// ---- おやのページ ----
// おやのページに だす「どうがの チャンネル」
function channelSection() {
  const c = getCatalog();
  if (!c) return '<section class="pc"><h3>動画のチャンネル</h3><p class="note">よみこめませんでした(インターネットが いります)。</p></section>';
  const off = new Set(store.d.channelsOff), count = {};
  for (const v of c.videos) count[v.c] = (count[v.c] || 0) + 1;
  return '<section class="pc"><h3>動画のチャンネル</h3>'
    + `<p class="note">チェックを 外すと、そのチャンネルの動画は 出ません。入っているのは、乗り物の動画だけ(2分より短い動画は なし)。一覧の更新: ${esc(c.updated)}</p>`
    + c.channels.map((ch, i) => `<label class="chk"><input type="checkbox" data-ch="${esc(ch.id)}"${off.has(ch.id) ? '' : ' checked'}><span>${esc(ch.name)}(${count[i] || 0}本)</span></label>`).join('')
    + '</section>';
}
initParent({ gear: $('#h-gear'), layer: $('#overlay'), onClose: () => showHome(false), extra: channelSection });

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hush(); return; }
  if (store.sync()) { // べつの まど(リンクで ひらいた ほう など)で せっていが かわっていたら、それに あわせる
    prefs.sound = store.d.sound; prefs.voice = store.d.voice; loadVoice(store.d.voiceType); loadNames();
    if (current === 'game') game.stop();
    if (current === 'reward') reward.close();
    if (current !== 'title' && !$('#overlay').classList.contains('on')) showHome(false);
    return;
  }
  if (current === 'game') keepAwake();
  if (current === 'home') showHome(false); // ひづけが かわったら「また あした」を もどす
});

// オフラインでも ひらけるように する(ホームがめんに おいた ときの ため)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

show('title');
