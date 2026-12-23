import { load, save, wipe, phase, pack, vimeo, safeLink, fromJst, toJst, jp, mmss, secs } from './core.js';
let S = load(), tab = 'mine', cur = S.items[0]?.id, err = {}, draft = null;
const app = document.getElementById('app'), me = () => S.users.find(u => u.id === S.me);
const h = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'value' || n === 'checked' || n === 'disabled') e[n] = v; else e.setAttribute(n, v === true ? '' : v); } e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
let tt; const say = m => { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('is-on'), 2600); };
const link = s => new URL('./watch.html#' + pack({ owner: S.me, title: s.title, video: s.video, len: s.len, sessions: s.sessions, cta: s.cta, note: s.note }), location.href).href;
const status = s => { const p = phase(Date.now(), { sessions: s.sessions, len: s.len, ctaAt: s.cta.at }); return p.state === 'live' ? '開催中' : p.next ? `次は ${jp(p.next)}` : 'すべて終了'; };
const open = s => { draft = { id: s?.id ?? null, title: s?.title ?? '', url: s?.url ?? '', days: (s?.sessions ?? []).map(toJst), text: s?.cta.text ?? '', to: s?.cta.url ?? '', at: s?.cta.at != null ? mmss(s.cta.at) : '', note: s?.note ?? true, video: s?.video ?? null, len: s?.len ?? 0 }; if (!draft.days.length) draft.days = ['']; err = {}; };

async function check() {   // Vimeo に問い合わせて、埋め込める動画か・長さは何秒かを確かめる
  const v = vimeo(draft.url); if (!v) { err.url = 'Vimeo の動画の URL を入れてください(例: https://vimeo.com/1084537)'; return false; }
  if (draft.video?.id === v.id && draft.video.h === v.h && draft.len) return true;
  try {
    const r = await fetch('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent(`https://vimeo.com/${v.id}${v.h ? '/' + v.h : ''}`));
    if (!r.ok) { err.url = r.status === 403 ? 'この動画は、埋め込みが許可されていません。Vimeo の公開設定を確かめてください' : 'この URL の動画が見つかりません'; return false; }
    const j = await r.json(); if (!(j.duration > 0)) { err.url = '動画の長さが読めませんでした'; return false; }
    draft.video = v; draft.len = j.duration; return true;
  } catch { err.url = 'Vimeo につながりませんでした。少し待ってから、もう一度お試しください'; return false; }
}
async function submit(e) {
  e.preventDefault(); err = {}; const d = draft;
  if (!d.title.trim()) err.title = '題を入れてください';
  const days = [...new Set(d.days.map(fromJst).filter(x => x != null))].sort((a, b) => a - b); if (!days.length) err.days = '開催日時を1つ以上入れてください';
  const okv = await check(), at = d.at.trim() ? secs(d.at) : null, has = d.text.trim() || d.to.trim() || d.at.trim();
  if (has) { if (!d.text.trim()) err.text = 'ボタンの文字を入れてください'; if (!safeLink(d.to)) err.to = 'https:// から始まる URL を入れてください'; if (at == null) err.at = '「12:30」の形で入れてください'; else if (okv && at >= d.len) err.at = `動画の長さ(${mmss(d.len)})より前にしてください`; }
  if (!d.id && (me().stopped || S.items.length >= me().limit)) err.title = '作成できる数の上限です';
  if (Object.keys(err).length) { draw(); app.querySelector('.is-error input')?.focus(); return; }
  const s = { id: d.id ?? 's' + Date.now(), title: d.title.trim(), url: d.url.trim(), video: d.video, len: d.len, sessions: days, cta: { text: d.text.trim(), url: has ? safeLink(d.to) : '', at: has ? at : null }, note: d.note };
  const i = S.items.findIndex(x => x.id === s.id); if (i < 0) S.items.push(s); else S.items[i] = s;
  me().used = S.items.length; cur = s.id; open(s); save(S); draw(); say('保存しました。視聴 URL も新しくなっています');
}
const field = (k, label, extra = {}, hint) => h('label', { class: 'ct-field' + (err[k] ? ' is-error' : '') }, h('span', { class: 'ct-label' }, label), h('input', { class: 'ct-input', value: draft[k], oninput: e => { draft[k] = e.target.value; }, 'aria-invalid': err[k] ? 'true' : null, ...extra }), err[k] ? h('span', { class: 'ct-error-text' }, err[k]) : hint ? h('span', { class: 'ct-hint' }, hint) : null);
function mine() {
  const u = me(), s = S.items.find(x => x.id === cur), full = S.items.length >= u.limit;
  const list = h('section', {}, h('div', { class: 'bar' }, h('h2', {}, 'セミナー'), h('span', { class: 'quota ct-num' }, `${S.items.length} / ${u.limit} 本`)),
    S.items.map(x => h('button', { class: 'item', 'aria-current': x.id === cur ? 'true' : null, onclick: () => { cur = x.id; open(x); draw(); } }, h('b', {}, x.title), h('span', {}, status(x)))),
    h('button', { class: 'ct-btn', style: 'margin-top:12px', disabled: full || u.stopped, onclick: () => { cur = null; open(null); draw(); app.querySelector('.edit input').focus(); } }, full ? '上限に達しています' : '新しく作る'));
  const pc = s?.cta.at != null ? s.cta.at / s.len * 100 : 100;
  const edit = h('form', { class: 'edit', onsubmit: submit, novalidate: true },
    h('h2', {}, s ? 'セミナーの設定' : '新しいセミナー'),
    s && h('div', { class: 'pub' }, h('code', {}, link(s).replace(/^https?:\/\//, '')), h('button', { type: 'button', class: 'ct-btn', onclick: async () => { try { await navigator.clipboard.writeText(link(s)); say('視聴 URL をコピーしました'); } catch { say('コピーできませんでした。右の「開く」からお使いください'); } } }, 'コピー'), h('a', { class: 'ct-btn ct-btn--primary', href: link(s), target: '_blank', rel: 'noopener' }, '視聴ページを開く')),
    s && h('div', { class: 'line', 'aria-hidden': 'true' }, h('i', { style: 'left:0;width:14%;border-radius:7px 0 0 7px' }), h('i', { class: 'on', style: `left:14%;width:${pc * .72}%` }), s.cta.at != null && h('i', { class: 'bt', style: `left:${14 + pc * .72}%;width:${72 - pc * .72}%` }), h('i', { style: 'left:86%;right:0;border-radius:0 7px 7px 0' }), h('span', { style: 'left:0' }, '開始前'), h('span', { style: 'left:14%' }, '開始 0:00'), s.cta.at != null && pc > 20 && pc < 85 && h('span', { style: `left:${14 + pc * .72}%` }, `ボタン ${mmss(s.cta.at)}`), h('span', { style: 'left:86%' }, `終了 ${mmss(s.len)}`)),
    field('title', '題', { maxlength: 80 }), field('url', 'Vimeo の動画 URL', { inputmode: 'url' }, draft.len ? `長さ ${mmss(draft.len)}` : '限定公開の URL もそのまま貼れます'),
    h('div', { class: 'ct-field' + (err.days ? ' is-error' : '') }, h('span', { class: 'ct-label' }, '開催日時(日本時間)'), h('div', {}, draft.days.map((v, i) => h('div', { class: 'day' }, h('input', { class: 'ct-input', type: 'datetime-local', value: v, 'aria-label': `開催日時 ${i + 1}`, oninput: e => { draft.days[i] = e.target.value; } }), draft.days.length > 1 && h('button', { type: 'button', class: 'x', 'aria-label': `開催日時 ${i + 1} を外す`, onclick: () => { draft.days.splice(i, 1); draw(); } }, '外す'))), h('button', { type: 'button', class: 'ct-btn ct-btn--ghost', onclick: () => { draft.days.push(''); draw(); } }, '日時を足す')), err.days && h('span', { class: 'ct-error-text' }, err.days)),
    h('div', { class: 'two' }, field('text', '途中で出すボタンの文字', { maxlength: 30 }), field('at', '出す時間', { placeholder: '12:30', inputmode: 'numeric' }, '開始からの 分:秒')), field('to', 'ボタンのリンク先', { inputmode: 'url', placeholder: 'https://' }),
    h('label', { class: 'ck' }, h('input', { type: 'checkbox', checked: draft.note, onchange: e => { draft.note = e.target.checked; } }), '録画の配信であることを視聴ページに書く'),
    h('button', { class: 'ct-btn' + (s ? '' : ' ct-btn--primary') }, s ? '変更を保存' : '作って視聴 URL を出す'));
  return [u.stopped && h('p', { class: 'warn' }, 'このアカウントは停止中です。視聴ページは表示されず、新しいセミナーも作れません。'), h('div', { class: 'cols' }, list, edit)];
}
function ops() {
  return [h('div', { class: 'bar' }, h('h2', {}, 'アカウント')), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['利用者', '作った数', '作れる上限', '状態', ''].map(x => h('th', {}, x)))), h('tbody', {}, S.users.map(u => h('tr', {}, h('td', {}, h('b', {}, u.name), h('small', {}, u.id === S.me ? 'この見本で操作しているアカウント' : u.mail)), h('td', { class: 'ct-num' }, `${u.id === S.me ? S.items.length : u.used} 本`),
    h('td', {}, h('input', { class: 'ct-input', type: 'number', min: 0, max: 999, value: u.limit, 'aria-label': `${u.name} の上限`, onchange: e => { u.limit = Math.min(999, Math.max(0, Math.floor(+e.target.value) || 0)); save(S); draw(); say(`${u.name} の上限を ${u.limit} 本にしました`); } })),
    h('td', { class: u.stopped ? 'off' : '' }, u.stopped ? '停止中' : '利用中'), h('td', {}, h('button', { class: 'ct-btn', 'aria-label': `${u.name} を${u.stopped ? '再開' : '停止'}する`, onclick: () => { u.stopped = !u.stopped; save(S); draw(); say(`${u.name} を${u.stopped ? '停止' : '再開'}しました`); } }, u.stopped ? '再開する' : '停止する'))))))),
    h('p', { class: 'quota', style: 'margin-top:16px' }, '停止すると、その人の視聴ページもすぐに見られなくなります。セミナーは消えません。')];
}
function draw() { document.querySelectorAll('[data-tab]').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); app.replaceChildren(...(tab === 'mine' ? mine() : ops()).filter(Boolean)); }
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
document.getElementById('wipe').onclick = () => { wipe(); S = load(); save(S); cur = S.items[0].id; open(S.items[0]); draw(); say('初めの状態に戻しました'); };
save(S); open(S.items[0]); draw();
