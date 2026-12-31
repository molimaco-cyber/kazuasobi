// かぞえる ゲーム
import { store, drawNumber, shuffle } from './store.js';
import { sfx, say, wait, hush } from './audio.js';
import { TYPES, newLook, trainHTML, carSVG, pieceSVG, ICON } from './trains.js';

export const NUM = ['ゼロ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう'];
export const ryou = (n) => NUM[n] + 'りょう';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---- すすみぐあいの せんろ(えき 1..N と コマ) ----
function routeHTML(p, k) {
  const N = p.perTicket;
  let s = '';
  for (let i = 1; i <= N; i++) {
    s += `<i class="st${i <= k ? ' done' : ''}${i === N ? ' goal' : ''}" data-i="${i}" style="left:${(i / N) * 100}%"><b>${i === N ? ICON.ticket : i}</b></i>`;
  }
  return `<div class="route${N > 10 ? ' many' : ''}" data-n="${N}"><div class="rail"><span class="fill" style="width:${(k / N) * 100}%"></span></div>${s}<span class="piece" style="left:${(k / N) * 100}%">${pieceSVG()}</span></div>`;
}
// k を わたすと その いちに うごかす(なければ いまの すすみぐあい)
export function setRoute(box, p, k = p.progress) {
  const N = p.perTicket;
  k = Math.max(0, Math.min(k, N));
  const r = box.firstElementChild;
  if (!r || +r.dataset.n !== N) { box.innerHTML = routeHTML(p, k); return; }
  r.querySelector('.fill').style.width = `${(k / N) * 100}%`;
  r.querySelector('.piece').style.left = `${(k / N) * 100}%`;
  for (const st of r.querySelectorAll('.st')) st.classList.toggle('done', +st.dataset.i <= k);
}

// ---- きらきら・かみふぶき ----
const FX = ['#ffd23f', '#ff5d5d', '#2fbf71', '#2f80ed', '#9b6bff', '#ff8a1f'];
export function stars(layer, count = 12) {
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i');
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const r = 1.5 + Math.random() * 1.6;
    s.className = 'star'; s.textContent = '★';
    s.style.cssText = `color:${FX[i % FX.length]};--dx:${(Math.cos(a) * r).toFixed(2)}rem;--dy:${(Math.sin(a) * r * 0.62).toFixed(2)}rem;animation-delay:${(Math.random() * 0.12).toFixed(2)}s`;
    layer.appendChild(s);
    setTimeout(() => s.remove(), 1400);
  }
}
export function confetti(layer, count = 46) {
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i');
    s.className = 'conf';
    s.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;background:${FX[i % FX.length]};animation-delay:${(Math.random() * 0.9).toFixed(2)}s;animation-duration:${(1.8 + Math.random() * 1.4).toFixed(2)}s`;
    layer.appendChild(s);
    setTimeout(() => s.remove(), 4400);
  }
}
export function bump(el) {
  if (!el) return;
  el.classList.remove('wig'); void el.offsetWidth; el.classList.add('wig');
}

function makeOptions(n) {
  const ok = (v) => v >= 1 && v <= 10;
  const near = shuffle([n - 1, n + 1].filter(ok));
  const far = shuffle([n - 2, n + 2, n - 3, n + 3].filter(ok));
  const third = near[1] && Math.random() < 0.5 ? near[1] : far[0];
  return shuffle([n, near[0], third]);
}

export function createGame(root, hooks) {
  const $ = (s) => root.querySelector(s);
  const elTrain = $('#g-train'), elChoices = $('#g-choices'), elCap = $('#g-cap'), elAsk = $('#g-ask');
  const elBuild = $('#g-build'), elRoute = $('#g-route'), elTix = $('#g-tix'), elOver = $('#g-over');

  let p = null, mode = 'normal', n = 0, counted = 0, built = 0, opts = [], wrong = new Set();
  let token = 0, locked = true, busy = false, firstTry = true, idleT = 0, asked = 0, look = null, lastType = '', overAt = 0;

  const alive = (t) => t === token;
  const cap = (text) => { elCap.textContent = text; elCap.classList.toggle('on', !!text); };
  const topbar = () => { setRoute(elRoute, p); elTix.innerHTML = `${ICON.ticket}<b>${p.tickets}</b>`; };

  function pickLook() {
    let type = pick(TYPES);
    if (type === lastType) type = pick(TYPES.filter((x) => x !== lastType));
    lastType = type;
    return newLook(type);
  }
  function clearStage() {
    clearTimeout(idleT);
    elChoices.classList.remove('on', 'nudge'); elChoices.innerHTML = '';
    elBuild.classList.remove('on');
    elAsk.classList.remove('on'); elAsk.innerHTML = '';
    elTrain.className = 'train'; elTrain.innerHTML = '';
    cap('');
  }
  function armIdle(ms = 9000) { clearTimeout(idleT); idleT = setTimeout(hint, ms); }
  function hint() {
    if (locked || busy) return;
    if (mode === 'hard') { say('この かずだけ つないでね'); bump($('#g-target')); }
    else if (elChoices.classList.contains('on')) { say('すうじを タッチしてね'); elChoices.classList.remove('nudge'); void elChoices.offsetWidth; elChoices.classList.add('nudge'); }
    else { bump(elTrain.querySelector('.car:not(.on)')); say('でんしゃを タッチして かぞえてね'); }
    armIdle(15000);
  }
  function missed() {
    firstTry = false;
    p.miss[n] = (p.miss[n] || 0) + 1;
    const d = store.day(p);
    if (!d.miss) d.miss = {};
    d.miss[n] = (d.miss[n] || 0) + 1;
    store.save();
  }
  function unlight() {
    for (const c of elTrain.querySelectorAll('.car')) {
      c.classList.remove('on');
      const g = c.querySelector('.bdg'); if (g) g.remove();
    }
  }
  function light(car, k) {
    car.classList.add('on');
    car.insertAdjacentHTML('beforeend', `<span class="bdg">${k}</span>`);
    sfx.tap(k);
  }

  // ---- つぎの もんだい ----
  async function next() {
    const t = ++token;
    locked = true; busy = false; counted = 0; built = 0; firstTry = true; wrong = new Set();
    clearStage();
    n = drawNumber(p); store.save();
    look = pickLook(); asked++;
    if (mode === 'hard') return startBuild(t);

    opts = makeOptions(n);
    elTrain.style.setProperty('--n', Math.max(n, 5));
    elTrain.innerHTML = trainHTML(look, n);
    elTrain.classList.add('arrive'); sfx.arrive();
    await wait(1500); if (!alive(t)) return;
    elTrain.classList.remove('arrive');
    cap('タッチして かぞえよう');
    say(asked === 1 ? 'でんしゃが きたよ。タッチして かぞえてね' : pick(['なんりょう かな？', 'かぞえてみよう', 'タッチして かぞえてね']));
    locked = false; armIdle();
  }

  // ---- やさしい・ふつう: タッチして かぞえる ----
  elTrain.addEventListener('pointerdown', (e) => {
    const car = e.target.closest('.car');
    if (!car || locked || busy || mode === 'hard') return;
    e.preventDefault();
    if (car.classList.contains('on')) { bump(car); sfx.click(); return; }
    counted++;
    light(car, counted); say(NUM[counted]); armIdle();
    if (counted === n) allCounted();
  });

  async function allCounted() {
    const t = token;
    locked = true; clearTimeout(idleT);
    await wait(750); if (!alive(t)) return;
    if (mode === 'easy') {
      elAsk.innerHTML = `<b class="bignum">${n}</b>`; elAsk.classList.add('on');
      cap(`ぜんぶで ${n}りょう`);
      await say(`ぜんぶで ${ryou(n)}！`); if (!alive(t)) return;
      return success(t);
    }
    elChoices.innerHTML = opts.map((v) => `<button type="button" class="num${wrong.has(v) ? ' off' : ''}" data-v="${v}">${v}</button>`).join('');
    elChoices.classList.add('on');
    cap('ぜんぶで なんりょう？');
    say('ぜんぶで なんりょう かな？', ...(asked <= 2 && firstTry ? [0.15, 'すうじを タッチしてね'] : []));
    locked = false; armIdle();
  }

  elChoices.addEventListener('pointerdown', async (e) => {
    const b = e.target.closest('.num');
    if (!b || busy || locked || b.classList.contains('off')) return;
    e.preventDefault();
    const t = token, v = +b.dataset.v;
    busy = true; clearTimeout(idleT);
    if (v === n) { b.classList.add('good'); return success(t); }
    wrong.add(v); missed();
    b.classList.add('off', 'shake'); sfx.soft();
    cap('もういちど かぞえてみよう');
    await Promise.all([say('もういちど かぞえてみよう'), wait(900)]); if (!alive(t)) return;
    elChoices.classList.remove('on');
    unlight(); counted = 0; busy = false;
    cap('タッチして かぞえよう');
    armIdle();
  });

  // ---- むずかしい: すうじを みて つなぐ ----
  function startBuild(t) {
    elTrain.classList.add('building');
    elTrain.style.setProperty('--n', 5);
    elAsk.innerHTML = `<button type="button" class="target" id="g-target"><b>${n}</b><span>りょう</span>${ICON.speaker}</button>`;
    elAsk.classList.add('on');
    elBuild.classList.add('on');
    cap('この かずだけ つないでね');
    say(asked === 1 ? 'すうじを みて、おなじ かずだけ つないでね' : 'この かずだけ つないでね');
    if (!alive(t)) return;
    locked = false; armIdle();
  }
  elAsk.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.target') || locked || busy) return;
    e.preventDefault(); say(`${ryou(n)}！`); armIdle();
  });
  $('#b-plus').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (locked || busy) return;
    if (built >= 10) { sfx.soft(); return; }
    built++;
    const div = document.createElement('div');
    div.className = 'car join';
    div.innerHTML = carSVG(look, built === 1 ? 'head' : 'mid', built);
    elTrain.prepend(div);
    elTrain.style.setProperty('--n', Math.max(built, 5));
    sfx.couple(); sfx.tap(built); say(NUM[built]); armIdle();
  });
  $('#b-minus').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (locked || busy || !built) return;
    elTrain.firstElementChild.remove(); built--;
    elTrain.style.setProperty('--n', Math.max(built, 5));
    sfx.soft(); say(NUM[built]); armIdle();
  });
  $('#b-go').addEventListener('pointerdown', async (e) => {
    e.preventDefault();
    if (locked || busy) return;
    const t = token;
    if (!built) { say('プラスの ボタンで つないでね'); bump($('#b-plus')); return; }
    busy = true; clearTimeout(idleT);
    if (built === n) return success(t);
    missed(); sfx.soft();
    cap('かぞえてみよう');
    await Promise.all([say('あれ？ かぞえてみよう'), wait(800)]); if (!alive(t)) return;
    const cars = [...elTrain.querySelectorAll('.car')].reverse(); // せんとうから
    for (let i = 0; i < cars.length; i++) {
      light(cars[i], i + 1);
      await Promise.all([say(NUM[i + 1]), wait(560)]); if (!alive(t)) return;
    }
    await wait(300); if (!alive(t)) return;
    cap(`${n}りょうに してね`);
    bump($('#g-target'));
    await say(`${ryou(n)}に してね`); if (!alive(t)) return;
    unlight(); busy = false; armIdle();
  });

  // ---- せいかい → しゅっぱつ → えきを 1つ すすむ ----
  async function success(t) {
    locked = true; busy = true; clearTimeout(idleT);
    const d = store.day(p);
    d.q++; if (firstTry) d.ok++;
    p.tries[n] = (p.tries[n] || 0) + 1;
    p.streak = firstTry ? (p.streak || 0) + 1 : 0;
    const shown = p.progress + 1;
    let got = false;
    p.progress++;
    if (p.progress >= p.perTicket) { p.progress = 0; p.tickets++; got = true; }
    store.save();

    sfx.ok(); hooks.stars();
    let praise = pick(['せいかい！', 'だいせいかい！', 'やったね！', 'すごい！']);
    if (p.name && firstTry && p.streak % 3 === 0) praise = { name: p.name, text: 'すごい！' };
    cap(`${n}りょう！`);
    await Promise.all([say(0.3, praise, ...(mode === 'easy' ? [] : [0.05, `${ryou(n)}！`])), wait(900)]); if (!alive(t)) return;

    elChoices.classList.remove('on'); elBuild.classList.remove('on'); elAsk.classList.remove('on');
    cap('しゅっぱつ しんこう！');
    elTrain.classList.add('depart'); sfx.depart(); say('しゅっぱつ しんこう！');
    await wait(1700); if (!alive(t)) return;
    setRoute(elRoute, p, shown); sfx.step();
    await wait(800); if (!alive(t)) return;
    if (got) return ceremony();
    next();
  }

  // ---- きっぷ ゲット ----
  function ceremony() {
    cap('');
    sfx.fanfare(); hooks.confetti();
    elTix.innerHTML = `${ICON.ticket}<b>${p.tickets}</b>`;
    const video = hooks.canWatch(p);
    elOver.innerHTML = `<div class="card pop"><div class="bigticket">${ICON.ticket}</div><p class="msg">きっぷ 1まい ゲット！</p><div class="row">`
      + '<button type="button" class="big go" data-a="more"><i class="tri"></i>もっと あそぶ</button>'
      + (video ? `<button type="button" class="big tvb" data-a="video">${ICON.tv}どうがを みる</button>` : '')
      + '</div></div>';
    elOver.classList.add('on');
    overAt = Date.now();
    say(0.5, 'やったー！ きっぷ 1まい ゲット！', ...(p.name ? [0.15, { name: p.name, text: 'がんばったね！' }] : []));
  }
  elOver.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || Date.now() - overAt < 900) return; // れんだで まちがって おさないように
    e.preventDefault(); sfx.click();
    elOver.classList.remove('on'); elOver.innerHTML = '';
    if (b.dataset.a === 'more') { topbar(); next(); } else { stop(); hooks.exit('reward'); }
  });

  $('#g-home').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.click(); stop(); hooks.exit('home'); });

  function start() {
    p = store.cur(); mode = p.level; asked = 0;
    root.dataset.mode = mode;
    elOver.classList.remove('on'); elOver.innerHTML = '';
    topbar(); next();
  }
  function stop() { token++; locked = true; busy = false; clearTimeout(idleT); hush(); clearStage(); elOver.classList.remove('on'); elOver.innerHTML = ''; }

  return { start, stop };
}
