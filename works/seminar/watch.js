import { phase, narrow, unpack, load, jp, mmss, seed, pack, sessions } from './core.js';
const $ = id => document.getElementById(id), bench = $('bench');
// 設定は URL に載せない。載せると、他人が作った題やリンクをこのドメインで出せてしまう(なりすまし)。URL は番号だけ
const box = load(), id = location.hash.slice(1), hit = box.items.find(x => x.id === id), gone = !!id && !hit, item = hit ?? seed().items[0], conf = unpack(pack({ ...item, owner: box.me }));
const LEAD = 60e3;      // 開始の何ミリ秒前に動画を読み始めるか
const SLACK = 1.0;      // これより離れたら合わせ直す(秒)

// ---- 見本だけの操作(本番には無い)。開始時刻のずらしは再読み込みしても残す
const KEY = 'sample.seminar.watch';
let demo = {}; try { demo = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { /* 使えない端末 */ }
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(demo)); } catch { /* 同上 */ } };
const device = () => Date.now() + (demo.skew ? 600e3 : 0);

// ---- サーバーの時刻。端末の時計は信じない
let range = [-Infinity, Infinity], synced = false;
const now = () => device() + (synced ? (range[0] + range[1]) / 2 : 0);
async function clock(n = 4) {
  for (let i = 0; i < n; i++) {
    try {
      const a = device(), r = await fetch(`./clock.txt?${Date.now()}`, { method: 'HEAD', cache: 'no-store' }), b = device();
      if (b - a < 4000 && r.headers.get('date')) { range = narrow(range, a, b, r.headers.get('date')); synced = true; draw(); }
    } catch { /* つながらない時は、次の回で取り直す */ }
    if (i < n - 1) await new Promise(f => setTimeout(f, 270));
  }
}
const plan = () => ({ sessions: demo.start ? [demo.start, ...sessions(conf.rule, demo.start).filter(t => t > demo.start + conf.len * 1000)] : sessions(conf.rule, now()), len: conf.len, ctaAt: conf.ctas[0]?.at });
const stopped = () => !demo.start && conf.owner && load().users.find(u => u.id === conf.owner)?.stopped;

// ---- 動画。位置は毎回「サーバーの今 − 開始時刻」から決め、離れたら合わせ直す
let frame = null, ready = false, asked = false, seen = null, heard = null, seenAt = 0, sought = 0, lead = 0.25, muted = true, began = 0, nudged = 0, blocked = false, broken = false, placed = 0;
const send = (method, value) => frame?.contentWindow?.postMessage(JSON.stringify(value === undefined ? { method } : { method, value }), 'https://player.vimeo.com');
function mount() {
  if (frame) return;
  frame = document.createElement('iframe');
  const q = new URLSearchParams({ controls: '0', muted: '1', playsinline: '1', title: '0', byline: '0', portrait: '0', keyboard: '0', pip: '0', dnt: '1' });
  if (conf.video.h) q.set('h', conf.video.h);
  frame.src = `https://player.vimeo.com/video/${conf.video.id}?${q}`; frame.title = conf.title; frame.tabIndex = -1;
  frame.allow = 'autoplay; fullscreen; encrypted-media'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
  $('film').replaceChildren(frame); placed = performance.now();
}
function unmount() { if (!frame) return; frame.remove(); frame = null; ready = asked = false; seen = heard = null; muted = true; blocked = broken = false; }
function goto() { const p = phase(now(), plan()); if (p.state !== 'live') return; sought = performance.now(); send('setCurrentTime', Math.min(conf.len - 0.2, p.at + lead)); }
function start() { asked = true; began = performance.now(); goto(); send('play'); }
addEventListener('message', e => {
  if (e.origin !== 'https://player.vimeo.com' || e.source !== frame?.contentWindow) return;
  let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
  if (m.event === 'ready') { ready = true; ['timeupdate', 'pause', 'play', 'error'].forEach(v => send('addEventListener', v)); draw(); }
  // timeupdate を頼むと、playProgress の名前で届く(12/23 実測)
  if (m.event === 'playProgress' || m.event === 'timeupdate') {
    if (m.data.seconds === heard) return; const first = heard == null; heard = m.data.seconds; if (first) return;   // 位置が進んだ時だけ「再生中」
    seen = m.data.seconds; seenAt = performance.now(); blocked = broken = false;
    const p = phase(now(), plan()); if (p.state !== 'live') return;
    const off = seen - p.at, since = seenAt - sought;
    if (Math.abs(off) > SLACK && since > 2500) { lead = Math.min(3, Math.max(0, lead - off)); goto(); }   // 読み込みにかかった分を、次の移動に足しておく
    draw();
  }
  // 電話やほかの操作で止まった時は、今の位置へ戻して続ける
  if (m.event === 'pause' && asked && phase(now(), plan()).state === 'live' && !document.hidden) setTimeout(() => { if (frame && performance.now() - seenAt > 700) start(); }, 800);
  if (m.event === 'error' && m.data?.name === 'PlaybackError') { broken = true; draw(); }
  if (m.event === 'error' && m.data?.name === 'NotAllowedError') { blocked = true; draw(); }
});
addEventListener('visibilitychange', () => { if (document.hidden) return; clock(2); if (asked) start(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
$('sound').onclick = () => { muted = false; send('setMuted', false); send('setVolume', 1); send('play'); draw(); };
$('cover').onclick = e => { if (e.target.closest('[data-again]')) { unmount(); draw(); return; } if (e.target.closest('[data-join]')) { blocked = false; muted = false; send('setMuted', false); send('setVolume', 1); start(); draw(); } };

// ---- 画面
let shown = '', word = '', btns = '[]';
const put = (key, make) => { if (shown === key) return; shown = key; $('cover').replaceChildren(...make()); };
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
function draw() {
  const p = phase(now(), plan()), off = stopped(), c = $('cover');
  if (gone) { $('title').textContent = document.title = 'この視聴ページはありません'; $('bench').hidden = true; put('gone', () => [el('b', '', 'この視聴ページは見つかりません'), el('p', '', '参考案で作った視聴ページは、作った端末とブラウザだけで開けます。')]); return; }
  $('title').textContent = document.title = conf.title;
  if (off) { unmount(); put('stop', () => [el('b', '', 'この講座は、ただいまご覧いただけません'), el('p', '', '主催者へお問い合わせください。')]); c.classList.remove('is-off'); $('cta').hidden = $('sound').hidden = true; btns = ''; $('when').textContent = ''; $('onair').hidden = true; return; }
  if (p.state === 'live' || (p.state === 'before' && p.start - now() < LEAD)) mount(); else unmount();
  if (p.state === 'live' && ready && !asked) start();
  // 位置を動かした直後の「再生」は Vimeo に無視される事があるので、動き出すまで頼み直す
  if (p.state === 'live' && ready && asked && seen == null && performance.now() - nudged > 1000) { nudged = performance.now(); send('play'); }
  if (p.state === 'live' && asked && seen == null && performance.now() - began > 8000) blocked = true;
  const playing = p.state === 'live' && seen != null && !blocked && !broken && Math.abs(seen - p.at) < 5;
  if (p.state === 'before') {
    const s = Math.max(0, Math.ceil((p.start - now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    put('before' + p.start, () => [el('p', '', `次回開催は ${jp(p.start)} です`), el('div', 'big'), el('p', '', '時刻になると、このまま始まります')]);
    const b = c.querySelector('.big'), parts = d ? [[d, '日'], [h, '時間']] : h ? [[h, '時間'], [m, '分']] : [[m, '分'], [String(s % 60).padStart(2, '0'), '秒']], text = parts.flat().join('');
    if (b.dataset.t !== text) { const old = b.dataset.t ?? ''; b.dataset.t = text;   // 変わった数字だけを動かす
      b.replaceChildren(...parts.flatMap(([n, u]) => [...[...String(n)].map(x => el('span', 'n', x)), el('small', '', u)]));
      const oldN = old.replace(/\D/g, ''), ns = b.querySelectorAll('.n'); if (oldN.length === ns.length) ns.forEach((x, i) => x.classList.toggle('is-new', x.textContent !== oldN[i])); }
    b.classList.toggle('is-soon', s <= 10);
  } else if (p.state === 'live') {
    if (broken) put('broken', () => { const b = el('button', 'ct-btn ct-btn--primary', '動画を読み込み直す'); b.dataset.again = ''; return [el('b', '', '動画を再生できませんでした'), b]; });
    else if (blocked) put('tap', () => { const b = el('button', 'ct-btn ct-btn--primary', '今の場面から見る'); b.dataset.join = ''; return [el('b', '', '開催中です'), b]; });
    else if (!playing) put('load', () => { const d = el('div', 'dots'); d.append(el('i'), el('i'), el('i')); return [el('b', '', '今の場面につないでいます'), d]; });
  } else if (p.state === 'ended') put('end' + p.next, () => [el('b', '', '本日の回は終了しました'), el('p', '', p.next ? `次回の開催は ${jp(p.next)} です` : 'ご参加ありがとうございました。')]);
  else put('none', () => [el('b', '', '予定されている回はありません')]);
  // Vimeo が人の確認などを出して応答しない時は、幕で隠さず Vimeo の画面をそのまま見せて操作してもらう
  const stuck = p.state === 'live' && !!frame && !ready && performance.now() - placed > 10e3;
  $('film').classList.toggle('is-open', stuck);
  c.classList.toggle('is-off', playing || stuck);
  $('sound').hidden = !(playing && muted); $('onair').hidden = !playing; $('onair').textContent = conf.note ? '録画を配信中' : '配信中';
  $('when').textContent = p.start == null ? '' : `${jp(p.start)} 開始 ・ 約${Math.max(1, Math.round(conf.len / 60))}分(日本時間)`;
  $('note').textContent = conf.note ? '録画した講座を、開始時刻に合わせて配信しています。' : '';
  // 開催中は時間になった物から出す。終了後は、終了後のボタンがあればそれだけ、無ければ途中のボタンを残す
  const list = p.state === 'live' ? conf.ctas.filter(b => p.at >= b.at) : p.state === 'ended' ? (conf.end ? [conf.end] : conf.ctas) : [], on = list.length > 0, sig = JSON.stringify(list);
  if (sig !== btns) { btns = sig; $('cta').hidden = !on; $('cta').replaceChildren(...list.map((b, i) => { const a = el('a', 'ct-btn' + (i === list.length - 1 ? ' ct-btn--primary' : ''), b.text); a.href = b.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; })); }
  const w = { before: '開始前です', live: '講座が始まりました', ended: '本日の回は終了しました', none: '' }[p.state] + (on ? `。${list.map(b => b.text).join('、')} のボタンが出ました` : '');
  if (w !== word) $('say').textContent = word = w;
  // 見本の計器
  const k = p.state === 'before' ? 0 : p.state === 'ended' ? 3 : p.cta ? 2 : 1;
  document.querySelectorAll('#jump button').forEach((b, i) => b.setAttribute('aria-pressed', !!demo.start && i === k));
  const fresh = p.state === 'live' && seen != null, row = [['動画があるべき位置', p.state === 'live' ? mmss(p.at) : '—'], ['今の再生位置', fresh ? mmss(seen + (performance.now() - seenAt) / 1000) : '—'], ['ずれ', fresh ? `${Math.abs(seen + (performance.now() - seenAt) / 1000 - p.at).toFixed(1)}秒` : '—'], ['端末の時計の補正', synced ? `${((range[0] + range[1]) / 2000).toFixed(1)}秒` : '取得中']];
  $('meter').replaceChildren(...row.map(([a, b]) => { const d = el('div'); d.append(el('dt', '', a), el('dd', '', b)); return d; }));
}
const cta = conf.ctas[0]?.at ?? Math.min(30, conf.len / 2);
[['開催の10秒前', 10], ['開催中(途中から)', -Math.max(3, Math.min(15, cta - 8))], ['ボタンが出る3秒前', -(cta - 3)], ['終わる5秒前', -(conf.len - 5)]].forEach(([t, s]) => {
  const b = el('button', 'ct-btn', t); b.onclick = () => { demo.start = now() + s * 1000; keep(); asked = false; seen = heard = null; sought = 0; draw(); scrollTo({ top: 0, behavior: 'smooth' }); }; $('jump').append(b);
});
$('reload').onclick = () => location.reload();
$('skew').checked = !!demo.skew; $('skew').onchange = e => { demo.skew = e.target.checked; keep(); range = [-Infinity, Infinity]; synced = false; clock(); };
addEventListener('hashchange', () => location.reload());
if (gone) draw(); else { await clock(1); draw(); clock(); setInterval(draw, 250); setInterval(() => clock(1), 60e3); }
