// 受注の見本の共通の土台。既存の確認: 社内に LINE の会員・予約の見本は無い(12/23 に samples・clawtech-lp/works・claw-empire-product を確認)
// データは見た人の端末の中だけ(localStorage)。外へは何も送らない。
const RAW = Symbol('raw');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const put = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(put).join('') : v[RAW] ? v.s : esc(v);
export const html = (st, ...v) => ({ [RAW]: 1, s: st.reduce((a, s, i) => a + s + (i < v.length ? put(v[i]) : ''), '') });

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
  flag: '<path d="M5 21V4M5 4c4-2 7 2 14 0v10c-7 2-10-2-14 0"/>',
  chart: '<path d="M4 4v16h16"/><path d="m7.5 15 4-4.5 3 2.5 5-6"/>',
  shirt: '<path d="M8.5 3 4 5.5 2.5 10 6 11v10h12V11l3.5-1L20 5.5 15.5 3a3.5 3.5 0 0 1-7 0z"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2.2 2.2 0 0 0 4 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  down: '<path d="M12 4v11M7 10.5l5 5 5-5M4 20h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
  gift: '<path d="M4 11v10h16V11M2.5 7h19v4h-19zM12 7v14M12 7S10.5 2.5 8 3.2 7.5 7 12 7zM12 7s1.5-4.5 4-3.8S16.5 7 12 7z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', reset: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 3.5V8h4.5"/>',
  send: '<path d="M21 3 3 10.5l7 3 3 7z"/><path d="M10 13.5 21 3"/>'
};
export const icon = (n, z = 24) => ({ [RAW]: 1, s: `<svg class="i" width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>` });

export const day = (n, h = 9, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
export const nextDow = (dow, h, m = 0, weeks = 0) => { const d = new Date(); let k = (dow - d.getDay() + 7) % 7 || 7; return day(k + weeks * 7, h, m); };
const W = '日月火水木金土';
export const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]})`; };
export const hm = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const ymd = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
export const yen = n => '¥' + Number(n).toLocaleString('ja-JP');
export const left = t => { const n = Math.ceil((t - Date.now()) / 864e5); return n < 0 ? '締切済み' : n === 0 ? '今日まで' : `あと${n}日`; };

export function csv(name, rows) {
  // 表計算で数式として動く文字で始まる値は、先頭に ' を付けて文字のままにする
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const b = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`${name} を書き出しました(${rows.length - 1}件)`);
}
let tt;
export function toast(m) {
  const t = document.getElementById('toast'); t.textContent = m; t.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('is-on'), 2600);
}
export function sheet(title, body, onSubmit) {
  const d = document.getElementById('sheet');
  d.innerHTML = put(html`<form method="dialog" class="sheet-in"><header><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="閉じる">${icon('x')}</button></header><div class="sheet-body">${body}</div></form>`);
  d.querySelector('[data-close]').onclick = () => d.close();
  d.onclick = e => { if (e.target === d) d.close(); };
  d.querySelector('form').onsubmit = e => { e.preventDefault(); if (onSubmit(Object.fromEntries(new FormData(e.target)), new FormData(e.target)) !== false) d.close(); };
  d.showModal();
}
export function app({ key, seed, member, staff, actions, memberTabs, staffTabs }) {
  const K = 'sample.' + key; let S;
  const load = () => { try { S = JSON.parse(localStorage.getItem(K)); } catch { S = null; } if (!S || S.v !== seed().v || Date.now() - S.at > 6048e5) S = seed(); };
  const save = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch { /* 保存できない端末でも動く */ } };
  const ui = { m: memberTabs[0][0], s: staffTabs[0][0], side: 'm' };
  const M = document.getElementById('member'), T = document.getElementById('staff');
  const nav = (tabs, cur, side) => html`<nav class="${side}-nav" aria-label="${side === 'm' ? '会員' : '運営'}のメニュー">${tabs.map(([id, n, ic]) => html`<button data-go="${side}:${id}" ${id === cur ? html`aria-current="page"` : ''}>${icon(ic, 22)}<span>${n}</span></button>`)}</nav>`;
  let prev = {};
  const draw = () => {
    const y = [M, T].map(e => e.querySelector('.scroll')?.scrollTop || 0), A = document.activeElement, f = A?.dataset?.keep, at = A?.closest?.('#member,#staff') && ['do', 'go', 'change'].find(k => A.dataset?.[k]), sel = at && `#${A.closest('#member,#staff').id} [data-${at}="${CSS.escape(A.dataset[at])}"]`;
    M.innerHTML = put(html`<div class="scroll">${member(S, ui)}</div>${nav(memberTabs, ui.m, 'm')}`);
    T.innerHTML = put(html`${nav(staffTabs, ui.s, 's')}<div class="scroll">${staff(S, ui)}</div>`);
    if (prev.m === ui.m) M.querySelector('.scroll').scrollTop = y[0];
    if (prev.s === ui.s) T.querySelector('.scroll').scrollTop = y[1];
    prev = { m: ui.m, s: ui.s };
    if (f) { const e = document.querySelector(`[data-keep="${f}"]`); if (e) { e.focus(); e.setSelectionRange?.(e.value.length, e.value.length); } }
    else if (sel) document.querySelector(sel)?.focus({ preventScroll: true });
    document.body.dataset.side = ui.side;
    const n = T.querySelector('.s-nav'), c = n?.querySelector('[aria-current]'); if (c && n.scrollWidth > n.clientWidth) n.scrollLeft = c.offsetLeft - n.offsetLeft - (n.clientWidth - c.offsetWidth) / 2;
    document.querySelectorAll('[data-side-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sideBtn === ui.side));
  };
  // 会員の操作で変わった運営側の数字を、少しの間だけ目立たせる
  const nums = () => Object.fromEntries([...T.querySelectorAll('[data-n]')].map(e => [e.dataset.n, e.textContent]));
  const commit = () => { const b = nums(); save(); draw(); T.querySelectorAll('[data-n]').forEach(e => { if (e.dataset.n in b && b[e.dataset.n] !== e.textContent) e.classList.add('is-changed'); }); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go],[data-do],[data-side-btn]'); if (!b) return;
    if (b.dataset.sideBtn) { ui.side = b.dataset.sideBtn; return draw(); }
    if (b.dataset.go) { const [s, t] = b.dataset.go.split(':'); ui[s] = t; return draw(); }
    const [n, ...a] = b.dataset.do.split(':');
    if (n === 'reset') { S = seed(); save(); draw(); return toast('最初の状態に戻しました'); }
    actions[n]?.({ S, ui, commit, draw }, ...a);
  });
  document.addEventListener('input', e => { const k = e.target.dataset?.ui; if (k) { ui[k] = e.target.value; if (!e.isComposing) draw(); } });
  document.addEventListener('compositionend', e => { const k = e.target.dataset?.ui; if (k) { ui[k] = e.target.value; draw(); } });
  document.addEventListener('change', e => { const k = e.target.dataset?.change; if (k) { const [n, ...a] = k.split(':'); actions[n]?.({ S, ui, commit, draw }, ...a, e.target.value); } });
  load(); save(); draw();
  return { state: () => S };
}
