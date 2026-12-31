// ごほうびの どうがの いちらん(data/videos.json)を つくる。
// きめた チャンネルの「動画」タブ(あたらしい じゅん 30本 + にんきの どうが 60本)を よんで、
// のりものの ことばが ある・2ふん いじょうの どうがだけ のこす。
// つかいかた: node tools/build-videos.mjs   (かぎは いらない。だれでも みられる ページだけを よむ)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '..', 'data', 'videos.json');
const MIN_SEC = 120;
const KEEP_PER_CHANNEL = 100;

const CHANNELS = [
  ['UCMK7HjqxgJWzJ0fLNV-BZgA', '松岡純正'],
  ['UCXWALBCipIqdzkxT41wEu3g', 'エコーくらぶ'],
  ['UCSq41z34TBES35hB53JLkhw', 'おもちゃレンジャー'],
  ['UC5AV3B5lr9j7TF96AESgoVQ', 'おもちゃんねるん'],
  ['UCtsouRbHlEZRGmncOSS1D_w', 'とれいんキッズ'],
  ['UCZzCn9i_gOA8vtWCyE50A5g', 'ふみきりんチャンネル'],
  ['UCrd9neCNtPkvQukpNTYrP4Q', '鈴川絢子'],
  ['UCoA7mJcwPivBNkrCWnTdo_A', '鈴川絢子 2'],
  ['UCSGYXyFpdTbqfm0qwPaBB8g', 'ヒゲパパのマジ歌'],
  ['UCxx49bVTrbx4_vcMden64iQ', 'ガチャピンちゃんねる'],
];

// のりものの ことば(だいめいに 1つでも あれば のこす)
const WORDS = ['プラレール', 'トミカ', 'でんしゃ', '電車', '新幹線', 'しんかんせん', '踏切', 'ふみきり', 'フミキリ', '列車', '特急', '機関車', '汽車', '貨物', 'ＳＬ', 'SL',
  'はたらくくるま', 'はたらく車', '働く車', '消防車', 'しょうぼうしゃ', '救急車', 'きゅうきゅうしゃ', 'パトカー', 'バス', 'トラック', 'ショベルカー', 'ブルドーザー', 'クレーン', 'ダンプ', 'ミキサー車', '清掃車', 'ごみ収集車', 'ゴミ収集車', 'サイレンカー', 'カーキャリア',
  'のりもの', '乗り物', '乗りもの', '車', 'くるま', 'クルマ', '鉄道', '線路', 'レール', 'モノレール', '地下鉄', 'リニア', 'ドクターイエロー', 'はやぶさ', 'こまち', 'かがやき', 'のぞみ', 'E5', 'E6', 'E7', 'N700', 'ジオラマ', 'カンカン'];
const NOT_VEHICLE = /バスボール|バスタイム|バスケット|バスタブ|バスルーム|サービス/g;
const NG = /ホラー|心霊|事故|炎上|ドッキリ|ASMR|生配信|ライブ配信|メンバー限定|#shorts/i;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HEAD = { 'User-Agent': UA, 'Accept-Language': 'ja,en;q=0.8', Cookie: 'SOCS=CAI; CONSENT=YES+1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function walk(o, fn, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 70) return;
  if (Array.isArray(o)) { for (const x of o) walk(x, fn, depth + 1); return; }
  for (const k of Object.keys(o)) { fn(k, o[k]); walk(o[k], fn, depth + 1); }
}
const toSec = (t) => { const a = String(t).split(':').map(Number); return a.some(Number.isNaN) ? 0 : a.reduce((s, v) => s * 60 + v, 0); };

// いちらんの 1こ 1こ(lockupViewModel など)から、ID・だいめい・ながさを ぬきだす
function collect(json) {
  const list = [];
  walk(json, (k, v) => {
    if (!v || typeof v !== 'object') return;
    if (k === 'lockupViewModel' && v.contentId && (!v.contentType || /VIDEO/.test(v.contentType))) {
      const s = JSON.stringify(v);
      const meta = v.metadata && v.metadata.lockupMetadataViewModel;
      const title = meta && meta.title && meta.title.content;
      const dur = s.match(/"text":"((?:\d+:)?\d{1,2}:\d\d)"/);
      if (title && dur && !/MEMBERS_ONLY|メンバー限定/.test(s)) list.push({ id: v.contentId, t: title, s: toSec(dur[1]) });
    } else if ((k === 'videoRenderer' || k === 'gridVideoRenderer') && v.videoId) {
      const title = v.title && (v.title.simpleText || (v.title.runs && v.title.runs.map((x) => x.text).join('')));
      const dur = v.lengthText && v.lengthText.simpleText;
      if (title && dur) list.push({ id: v.videoId, t: title, s: toSec(dur) });
    }
  });
  return list;
}
// つづきの しるし(つぎの 30本を よぶ ための もじ)
function nextToken(json) {
  let tok = null;
  walk(json, (k, v) => {
    if (k === 'continuationItemRenderer' && v && !tok) { const m = JSON.stringify(v).match(/"token":"([^"]+)"/); if (m) tok = m[1]; }
  });
  return tok;
}

async function channelVideos(id) {
  const r = await fetch(`https://www.youtube.com/channel/${id}/videos?hl=ja&gl=JP`, { headers: HEAD });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const html = await r.text();
  const m = html.match(/var ytInitialData\s*=\s*(\{.*?\});<\/script>/s);
  if (!m) throw new Error('no data in page');
  const data = JSON.parse(m[1]);
  const latest = collect(data);

  // 「人気の動画」の ならびも よむ(ページに うめこまれた こうかいの しるしを つかう)
  const popular = [];
  try {
    const key = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1];
    const ver = (html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1];
    let tok = null;
    walk(data, (k, v) => {
      if ((k === 'chipViewModel' || k === 'chipCloudChipRenderer') && v && !tok) {
        const s = JSON.stringify(v);
        if (/人気/.test(s)) tok = (s.match(/"token":"([^"]+)"/) || [])[1];
      }
    });
    for (let page = 0; page < 2 && tok && key && ver; page++) {
      const pr = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${key}&prettyPrint=false`, {
        method: 'POST', headers: { ...HEAD, 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: ver, hl: 'ja', gl: 'JP' } }, continuation: tok }),
      });
      if (!pr.ok) break;
      const j = await pr.json();
      popular.push(...collect(j));
      tok = nextToken(j);
      await sleep(400);
    }
  } catch (e) { /* にんきの ならびが よめなくても、あたらしい じゅんだけで つづける */ }

  const seen = new Set();
  const list = latest.concat(popular).filter((v) => !seen.has(v.id) && seen.add(v.id));
  return { list, latest: latest.length, popular: popular.length };
}

const fits = (v) => v.s >= MIN_SEC && !NG.test(v.t) && WORDS.some((w) => v.t.replace(NOT_VEHICLE, '').includes(w));

// うめこみで ながせるか(ながせない どうがは 401/403/404 が かえる)
async function embeddable(id) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`, { headers: HEAD });
      if (r.ok) return true;
      if ([400, 401, 403, 404].includes(r.status)) return false;
    } catch (e) { /* もういちど */ }
    await sleep(800);
  }
  return null; // わからない(まえの けっかを のこす)
}

let old = { videos: [] };
try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { /* はじめて */ }
const oldBy = new Map((old.videos || []).map((v) => [v.id, v]));

const videos = [];
const report = [];
for (let c = 0; c < CHANNELS.length; c++) {
  const [id, name] = CHANNELS[c];
  let found = [];
  let note = '';
  try { const r = await channelVideos(id); found = r.list; note = ` (あたらしい ${r.latest} + にんき ${r.popular})`; } catch (e) { note = ` (よめなかった: ${e.message})`; }
  const fresh = found.filter(fits).map((v) => ({ ...v, c }));
  const seen = new Set(fresh.map((v) => v.id));
  // まえに あった どうがも のこす(あたらしい ものが うえ)
  const kept = (old.videos || []).filter((v) => v.c === c && !seen.has(v.id));
  const merged = fresh.concat(kept).slice(0, KEEP_PER_CHANNEL);
  const ok = [];
  for (const v of merged) {
    const e = await embeddable(v.id);
    if (e === true || (e === null && oldBy.has(v.id))) ok.push(v);
    await sleep(120);
  }
  videos.push(...ok);
  report.push(`${name}: よめた ${found.length} / のりもの ${fresh.length} / のこした ${ok.length}${note}`);
  await sleep(500);
}

console.log(report.join('\n'));
const oldCount = (old.videos || []).length;
if (oldCount && videos.length < oldCount * 0.7) { console.log(`きゅうに へった(${oldCount}本 → ${videos.length}本)ので、かきかえない`); process.exit(0); }
if (videos.length < 20) { console.log(`すくなすぎる(${videos.length}本)ので、かきかえない`); process.exit(old.videos && old.videos.length ? 0 : 1); }
const body = { updated: new Date().toISOString().slice(0, 10), channels: CHANNELS.map(([id, name]) => ({ id, name })), videos };
const text = JSON.stringify(body).replace(/\},\{"id"/g, '},\n{"id"') + '\n';
const before = JSON.stringify({ c: old.channels, v: old.videos });
if (before === JSON.stringify({ c: body.channels, v: body.videos })) { console.log('かわりなし'); process.exit(0); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, text);
console.log(`かいた: ${videos.length}本 → data/videos.json`);
