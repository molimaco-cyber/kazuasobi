// でんしゃの え(ぜんぶ じぶんで かいた オリジナル)。1りょう = 120 x 72
let uid = 0;
const wheel = (x) => `<circle cx="${x}" cy="60" r="5.6" fill="#3a4450"/><circle cx="${x}" cy="60" r="2.1" fill="#b9c3cc"/>`;
const bogie = (x) => `<rect x="${x - 14}" y="52" width="28" height="7" rx="2.5" fill="#566270"/>${wheel(x - 7.5)}${wheel(x + 7.5)}`;
const coupler = '<rect x="115" y="46.5" width="9" height="3.6" rx="1.2" fill="#3a4450"/>';
const wrap = (inner) => `<svg viewBox="0 0 120 72" aria-hidden="true">${inner}</svg>`;
const flip = (inner) => `<g transform="translate(120 0) scale(-1 1)">${inner}</g>`;
const EDGE = 'stroke="#9aa6b3" stroke-width="1"';

// しんかんせん(いろは 4しゅるい)
const SHIN = [
  { body: '#ffffff', stripe: '#1f5fd0', belly: '#eef3f8' },
  { body: '#17a67b', stripe: '#ff6fa8', belly: '#ffffff' },
  { body: '#e8344a', stripe: '#c9ced6', belly: '#ffffff' },
  { body: '#ffd21f', stripe: '#1f5fd0', belly: '#ffd21f' },
];
function shinkansen(role, c) {
  const id = 'k' + (++uid);
  const win = (x) => `<rect x="${x}" y="23" width="10.5" height="9.5" rx="2.8" class="w"/>`;
  const paint = `<g clip-path="url(#${id})"><rect x="0" y="43" width="120" height="12" fill="${c.belly}"/><rect x="0" y="38" width="120" height="5" fill="${c.stripe}"/></g>`;
  if (role === 'mid') {
    const shape = '<rect x="3" y="14" width="114" height="40" rx="8"';
    return wrap(`${bogie(25)}${bogie(95)}${shape} fill="${c.body}"/><clipPath id="${id}">${shape}/></clipPath>${paint}${shape} fill="none" ${EDGE}/>`
      + '<rect x="9" y="20" width="9.5" height="27" rx="2" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1.1"/><rect x="11.2" y="23" width="5" height="8" rx="1.5" class="w"/>'
      + [25, 40.5, 56, 71.5, 87, 102.5].map(win).join('') + coupler);
  }
  const d = 'M11 14H56C81 14 99 33 113 45c6 5 3 9-4 9H11a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z';
  const head = `${bogie(25)}${bogie(84)}<path d="${d}" fill="${c.body}"/><clipPath id="${id}"><path d="${d}"/></clipPath>${paint}<path d="${d}" fill="none" ${EDGE}/>`
    + '<path d="M61 19c12 2 21 8 28 15H69a7 7 0 0 1-7-7z" class="w"/>'
    + [10, 25.5, 41].map(win).join('')
    + '<ellipse cx="106.5" cy="46.6" rx="3.4" ry="1.9" class="lamp"/>';
  return wrap(role === 'tail' ? flip(head) + coupler : head);
}

// ふつうの でんしゃ(おびの いろが かわる)
const DEN = ['#2fb457', '#ff8a1f', '#2f80ed', '#e8344a', '#f2c200', '#8e5bd6'];
function densha(role, band) {
  const id = 'k' + (++uid);
  const door = (x) => `<rect x="${x}" y="21" width="15" height="31" rx="1.5" fill="#dde3e9" stroke="#98a4b0" stroke-width="1"/><rect x="${x + 2}" y="24" width="4.6" height="11" rx="1.2" class="w"/><rect x="${x + 8.4}" y="24" width="4.6" height="11" rx="1.2" class="w"/>`;
  const win = (x, w) => `<rect x="${x}" y="24" width="${w}" height="12" rx="2" class="w"/>`;
  const paint = `<g clip-path="url(#${id})"><rect x="0" y="13" width="120" height="6.5" fill="${band}"/><rect x="0" y="39.5" width="120" height="4.5" fill="${band}"/></g>`;
  if (role === 'mid') {
    const shape = '<rect x="3" y="14" width="114" height="40" rx="4.5"';
    return wrap(`${bogie(25)}${bogie(95)}${shape} fill="#eef1f4"/><clipPath id="${id}">${shape}/></clipPath>${paint}${shape} fill="none" ${EDGE}/>`
      + door(9) + win(28, 20) + door(52.5) + win(72, 20) + door(96) + coupler);
  }
  const d = 'M7.5 14H103q10 0 11.5 10l2 22q.6 8-6.5 8H7.5A4.5 4.5 0 0 1 3 49.5v-31A4.5 4.5 0 0 1 7.5 14z';
  const head = `${bogie(25)}${bogie(92)}<path d="${d}" fill="#eef1f4"/><clipPath id="${id}"><path d="${d}"/></clipPath>${paint}<path d="${d}" fill="none" ${EDGE}/>`
    + door(9) + win(28, 20) + door(52.5) + win(72, 14)
    + '<path d="M91 22h12q5 0 6 5l1 10H91z" class="w"/><circle cx="111.5" cy="48" r="2.3" class="lamp"/>';
  return wrap(role === 'tail' ? flip(head) + coupler : head);
}

// かもつれっしゃ(きかんしゃ + いろいろな いろの コンテナ)
const LOCO = ['#d8343f', '#2563c9', '#1f9d8b'];
const BOX = ['#e8554e', '#3b82f6', '#22a565', '#f5b301', '#8b5cf6', '#f97316', '#14b8a6', '#ec4899'];
function loco(color) {
  const id = 'k' + (++uid);
  const d = 'M9 16H105q8 0 9.5 8l2.5 21q.8 9-7 9H9a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z';
  return wrap(`${bogie(24)}${bogie(94)}`
    + '<path d="M38 16l11-9.5 11 9.5M41 6.5h16" fill="none" stroke="#3a4450" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
    + `<path d="${d}" fill="${color}"/><clipPath id="${id}"><path d="${d}"/></clipPath>`
    + `<g clip-path="url(#${id})"><rect x="0" y="40" width="120" height="4.5" fill="#fff" opacity=".92"/><rect x="0" y="47.5" width="120" height="8" fill="rgba(0,0,0,.18)"/></g>`
    + `<path d="${d}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1"/>`
    + '<rect x="10" y="22" width="13" height="11" rx="2" class="w"/><rect x="31" y="23" width="50" height="10" rx="2" fill="rgba(0,0,0,.2)"/>'
    + '<path d="M36 23v10M41 23v10M46 23v10M51 23v10M56 23v10M61 23v10M66 23v10M71 23v10M76 23v10" stroke="rgba(255,255,255,.35)" stroke-width="1"/>'
    + '<path d="M91 22h11q5 0 6 5l1.2 9H91z" class="w"/><circle cx="112" cy="48.5" r="2.5" class="lamp"/>');
}
function boxcar(color) {
  return wrap(`${bogie(25)}${bogie(95)}`
    + '<rect x="2" y="47" width="116" height="6.5" rx="2" fill="#3a4450"/>'
    + `<rect x="8" y="17" width="104" height="30" rx="2.5" fill="${color}" stroke="rgba(0,0,0,.28)" stroke-width="1"/>`
    + '<path d="M21 19v26M34 19v26M47 19v26M73 19v26M86 19v26M99 19v26" stroke="rgba(0,0,0,.14)" stroke-width="1.6"/>'
    + '<rect x="8.5" y="17.5" width="103" height="5" rx="2" fill="rgba(255,255,255,.22)"/>'
    + '<circle cx="60" cy="32.5" r="8" fill="rgba(255,255,255,.88)"/><circle cx="60" cy="32.5" r="5" class="lamp2"/>'
    + coupler);
}

export const TYPES = ['shinkansen', 'densha', 'kamotsu'];
const rnd = (n) => Math.floor(Math.random() * n);

// しゅるいごとの「いろの くみあわせ」を きめる
export function newLook(type) {
  if (type === 'shinkansen') return { type, c: SHIN[rnd(SHIN.length)] };
  if (type === 'densha') return { type, band: DEN[rnd(DEN.length)] };
  return { type: 'kamotsu', loco: LOCO[rnd(LOCO.length)], off: rnd(BOX.length) };
}

// 1りょうの え。role = head(せんとう・みぎむき) / mid / tail(いちばん うしろ)。i = うしろから なんばんめか
export function carSVG(look, role, i = 0) {
  if (look.type === 'shinkansen') return shinkansen(role, look.c);
  if (look.type === 'densha') return densha(role, look.band);
  return role === 'head' ? loco(look.loco) : boxcar(BOX[(look.off + i) % BOX.length]);
}

// n りょうの れっしゃ(ひだりが うしろ、みぎが せんとう)
export function trainHTML(look, n) {
  let html = '';
  for (let i = 0; i < n; i++) {
    const role = i === n - 1 ? 'head' : i === 0 ? 'tail' : 'mid';
    html += `<div class="car">${carSVG(look, role, i)}</div>`;
  }
  return html;
}

// ちいさい でんしゃの しるし(すすみぐあいの コマなど)
export const pieceSVG = () => carSVG({ type: 'shinkansen', c: SHIN[0] }, 'head');

export const ICON = {
  home: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 23L24 8l17 15" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 22v17h8V29h8v10h8V22" fill="currentColor"/></svg>',
  gear: `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor">${[0, 45, 90, 135].map((a) => `<rect x="19.5" y="2" width="9" height="44" rx="2.5" transform="rotate(${a} 24 24)"/>`).join('')}<circle cx="24" cy="24" r="15.5"/></g><circle cx="24" cy="24" r="6.5" fill="#fff"/></svg>`,
  tv: '<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M22 4l10 9 10-9" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="4" y="12" width="56" height="38" rx="8" fill="currentColor"/><rect x="10" y="18" width="44" height="26" rx="4" fill="#fff"/><path d="M28 24v14l12-7z" fill="currentColor"/></svg>',
  ticket: '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M5 4h54a3 3 0 0 1 3 3v7a6 6 0 0 0 0 12v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-7a6 6 0 0 0 0-12V7a3 3 0 0 1 3-3z" fill="#fff6cf" stroke="#e2a400" stroke-width="2.5"/><rect x="12" y="10" width="40" height="6" rx="3" fill="#2fbf71"/><path d="M14 24h26M14 30h16" stroke="#c78f00" stroke-width="3" stroke-linecap="round"/><circle cx="48" cy="27" r="4.5" fill="#ff5d5d"/></svg>',
  speaker: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 18h9l11-9v30l-11-9H6z" fill="currentColor"/><path d="M32 17a10 10 0 0 1 0 14M37 11a18 18 0 0 1 0 26" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M30 6a18 18 0 1 0 12 30A16 16 0 0 1 30 6z" fill="currentColor"/></svg>',
};
