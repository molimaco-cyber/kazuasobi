// おやのページ(はぐるまを 3びょう ながおし → かけざん 1もん)
import { store, AVATARS, MAX_PROFILES, dayKey } from './store.js';
import { prefs, say, hush, sfx, unlockAudio, VOICES, loadVoice, callName } from './audio.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEVELS = [['easy', 'やさしい(数えるだけ)'], ['normal', 'ふつう(数えて、数字をえらぶ)'], ['hard', 'むずかしい(数字を見て、その数だけつなぐ)']];

export function initParent({ gear, layer, onClose, extra }) {
  let holdT = 0, armed = null, armT = 0;

  // ---- ながおし ----
  gear.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    gear.classList.add('hold');
    clearTimeout(holdT);
    holdT = setTimeout(() => { gear.classList.remove('hold'); gate(); }, 3000);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) {
    gear.addEventListener(ev, () => { clearTimeout(holdT); gear.classList.remove('hold'); });
  }

  function close() {
    hush();
    layer.classList.remove('on'); layer.innerHTML = ''; layer.dataset.view = '';
    prefs.sound = store.d.sound; prefs.voice = store.d.voice;
    onClose();
  }

  // ---- かけざんの かぎ ----
  function gate() {
    const a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
    layer.dataset.view = 'gate'; layer.dataset.a = a * b; layer.dataset.v = '';
    layer.innerHTML = `<div class="sheet gate"><p class="gt">おとなの かたへ</p><p class="gq">${a} × ${b} = <b id="gv">？</b></p>`
      + `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'けす', 0, 'OK'].map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>`
      + '<button type="button" class="pbtn" data-k="x">とじる</button></div>';
    layer.classList.add('on');
  }
  function gateKey(k) {
    let v = layer.dataset.v || '';
    if (k === 'x') return close();
    if (k === 'OK') { if (v && +v === +layer.dataset.a) return page(); return close(); }
    if (k === 'けす') v = v.slice(0, -1); else if (v.length < 3) v += k;
    layer.dataset.v = v;
    layer.querySelector('#gv').textContent = v || '？';
  }

  // ---- きろく ----
  function records(p) {
    const t = p.days[dayKey()] || { q: 0, ok: 0, sec: 0, views: 0 };
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const r = p.days[dayKey(dt)] || {};
      days.push({ label: `${dt.getMonth() + 1}/${dt.getDate()}`, q: r.q || 0, min: Math.round((r.sec || 0) / 60) });
    }
    const max = Math.max(5, ...days.map((x) => x.q));
    const weak = Object.keys(p.miss).map(Number).filter((n) => p.miss[n] > 0).sort((a, b) => p.miss[b] - p.miss[a]).slice(0, 3);
    const total = Object.values(p.days).reduce((s, r) => s + (r.sec || 0), 0);
    return '<div class="rec">'
      + `<p><b>きょう</b> ${t.q || 0}もん(1回で せいかい ${t.ok || 0}もん)・動画 ${t.views || 0}回 / ${Math.round((t.sec || 0) / 60)}分</p>`
      + `<div class="bars">${days.map((x) => `<div class="bar"><b>${x.q}</b><u><i style="height:${Math.round((x.q / max) * 100)}%"></i></u><span>${x.label}</span></div>`).join('')}</div>`
      + '<p class="note">↑ この7日間に といた もんだいの数</p>'
      + `<p><b>まちがえやすい数</b> ${weak.length ? weak.map((n) => `${n}(${p.miss[n]}回)`).join('、') : 'まだ ありません'}</p>`
      + `<p><b>動画を見た時間</b> この60日で ${Math.round(total / 60)}分</p>`
      + '</div>';
  }

  function sel(p, key, list) {
    return `<select data-id="${p.id}" data-key="${key}">${list.map(([v, label]) => `<option value="${v}"${String(p[key]) === String(v) ? ' selected' : ''}>${label}</option>`).join('')}</select>`;
  }
  // なまえを 声で よべるか(よべない なまえは、がめんに 出るだけ)
  const callNote = (p) => (!p.name ? '' : callName(p.name) ? `♪ 声では「${callName(p.name)}」と 呼びます` : 'この名前を呼ぶ声は、まだ ありません(画面には 出ます)');
  function child(p, i) {
    return `<section class="pc" data-id="${p.id}">`
      + `<h3><span class="dot" style="background:${AVATARS[p.avatar % AVATARS.length]}"></span>${esc(p.name) || `こども ${i + 1}`}</h3>`
      + `<label class="f"><span>よびかた</span><input type="text" data-id="${p.id}" data-key="name" maxlength="12" autocomplete="off" placeholder="れい: たろうくん" value="${esc(p.name)}"></label>`
      + `<p class="note call">${esc(callNote(p))}</p>`
      + `<div class="f"><span>いろ</span><div class="colors">${AVATARS.map((c, k) => `<button type="button" class="col${k === p.avatar ? ' on' : ''}" style="background:${c}" data-act="color" data-id="${p.id}" data-v="${k}" aria-label="いろ ${k + 1}"></button>`).join('')}</div></div>`
      + `<label class="f"><span>むずかしさ</span>${sel(p, 'level', LEVELS)}</label>`
      + `<label class="f"><span>きっぷ1まいまで</span>${sel(p, 'perTicket', [3, 5, 10, 15, 20].map((v) => [v, `${v}もん`]))}</label>`
      + `<label class="f"><span>動画1回の長さ</span>${sel(p, 'videoMin', [3, 5, 10, 15].map((v) => [v, `${v}分まで`]))}</label>`
      + `<label class="f"><span>1日に見られる回数</span>${sel(p, 'dailyMax', [[1, '1回'], [2, '2回'], [3, '3回'], [4, '4回'], [5, '5回'], [99, 'かぎりなし']])}</label>`
      + `<div class="f"><span>きっぷ</span><div class="stepper"><button type="button" data-act="tk" data-id="${p.id}" data-v="-1">−</button><b>${p.tickets}まい</b><button type="button" data-act="tk" data-id="${p.id}" data-v="1">＋</button></div></div>`
      + records(p)
      + (store.d.profiles.length > 1 ? `<button type="button" class="pbtn danger" data-act="del" data-id="${p.id}">${armed === 'del' + p.id ? 'ほんとうに けす(もういちど おす)' : 'この子を けす'}</button>` : '')
      + '</section>';
  }

  function page() {
    const d = store.d;
    const keep = layer.querySelector('.pbody') ? layer.querySelector('.pbody').scrollTop : 0;
    layer.dataset.view = 'page';
    layer.innerHTML = '<div class="sheet page"><header><h2>おやのページ</h2><button type="button" class="pbtn" data-act="close">とじる</button></header><div class="pbody">'
      + d.profiles.map(child).join('')
      + (d.profiles.length < MAX_PROFILES ? '<button type="button" class="pbtn add" data-act="add">＋ 子どもを ふやす</button>' : '')
      + (extra ? extra() : '')
      + '<section class="pc"><h3>音と声</h3>'
      + `<label class="chk"><input type="checkbox" data-key="sound"${d.sound ? ' checked' : ''}><span>音を 出す</span></label>`
      + `<label class="chk"><input type="checkbox" data-key="voice"${d.voice ? ' checked' : ''}><span>声で 読みあげる</span></label>`
      + '<p class="vh">だれの声にする？(おすと、その声で しゃべります)</p>'
      + `<div class="voices">${VOICES.map((v) => `<button type="button" class="vbtn${v.id === d.voiceType ? ' on' : ''}" data-act="voice" data-v="${v.id}">${v.name}<small>${v.sub}</small></button>`).join('')}</div></section>`
      + '<section class="pc"><h3>このアプリについて</h3>'
      + '<p class="note">きろくは、このタブレットの中だけに ほぞんされます。Chromeのデータを消すと、きろくも消えます。動画を見るには、インターネットが いります。</p>'
      + '<p class="note">声は、AivisSpeech で作った 合成音声です(声のもと: morioki / みちのくあいり / 阿井田 茂)。</p>'
      + `<button type="button" class="pbtn danger" data-act="reset">${armed === 'reset' ? 'ほんとうに 消す(もういちど おす)' : 'ぜんぶ 消して はじめから'}</button></section>`
      + '</div></div>';
    layer.classList.add('on');
    layer.querySelector('.pbody').scrollTop = keep;
  }

  // 声を えらぶ(おした 声で しゃべってみる)
  async function tryVoice(id) {
    unlockAudio(); hush();
    store.d.voiceType = id; store.save();
    for (const x of layer.querySelectorAll('.vbtn')) x.classList.toggle('on', x.dataset.v === id);
    if (!prefs.voice) { sfx.soft(); return; }
    await loadVoice(id);
    if (layer.dataset.view !== 'page' || store.d.voiceType !== id) return;
    say({ name: store.cur().name, text: 'いっしょに あそぼう！' }, 0.25, 'でんしゃが きたよ。タッチして かぞえてね', 0.25, 'ぜんぶで ななりょう！');
  }

  // 2かい おして はじめて きえる
  function twice(key, run) {
    if (armed === key) { armed = null; clearTimeout(armT); run(); }
    else { armed = key; clearTimeout(armT); armT = setTimeout(() => { armed = null; if (layer.dataset.view === 'page') page(); }, 4000); }
    page();
  }
  const byId = (id) => store.d.profiles.find((p) => p.id === id);

  layer.addEventListener('click', (e) => {
    if (layer.dataset.view === 'gate') {
      const k = e.target.closest('[data-k]');
      if (k) gateKey(k.dataset.k);
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, p = byId(b.dataset.id);
    if (act === 'close') return close();
    if (act === 'add') { store.addProfile(); return page(); }
    if (act === 'voice') return tryVoice(b.dataset.v);
    if (act === 'color' && p) { p.avatar = +b.dataset.v; store.save(); return page(); }
    if (act === 'tk' && p) { p.tickets = Math.max(0, Math.min(99, p.tickets + +b.dataset.v)); store.save(); return page(); }
    if (act === 'del' && p) return twice('del' + p.id, () => store.removeProfile(p.id));
    if (act === 'reset') return twice('reset', () => store.resetAll());
    if (extra && extra.click && extra.click(act, b)) return page();
  });

  layer.addEventListener('change', (e) => {
    const el = e.target, key = el.dataset.key;
    if (!key && !el.dataset.ch) return;
    if (el.dataset.ch) { // どうがの チャンネルを だす・ださない
      const set = new Set(store.d.channelsOff);
      if (el.checked) set.delete(el.dataset.ch); else set.add(el.dataset.ch);
      store.d.channelsOff = [...set]; store.save();
      return;
    }
    if (key === 'sound' || key === 'voice') { store.d[key] = el.checked; prefs[key] = el.checked; store.save(); return; }
    const p = byId(el.dataset.id);
    if (!p) return;
    if (key === 'name') p.name = el.value.trim().slice(0, 12);
    else if (key === 'level') p.level = el.value;
    else p[key] = +el.value;
    if (key === 'perTicket') p.progress = Math.min(p.progress, p.perTicket - 1);
    store.save();
    if (key === 'name') { // かきかえずに、みだしの なまえだけ なおす(おした ボタンが きえないように)
      const h = el.closest('.pc').querySelector('h3');
      if (h && h.lastChild && h.lastChild.nodeType === 3) h.lastChild.textContent = p.name || 'こども';
      const c = el.closest('.pc').querySelector('.call');
      if (c) c.textContent = callNote(p);
    }
  });
}
