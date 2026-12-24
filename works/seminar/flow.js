// 「1回の流れ」: 設定をそのまま使い、開催前 → 開催中 → ボタン → 終了後 を手で動かして見る欄。保存の前でも、書き換えるとすぐ変わる
import { mmss } from './core.js';
const A = 140, B = 860, END = 1000, PLAY = 9000;   // 帯の目盛り: 開催前 0〜140 / 開催中 140〜860 / 終了後 860〜1000
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
export function flow() {
  let d = { title: '', len: 600, ctas: [], end: null, note: true, next: '' }, x = 0, raf = 0, sig = '', fresh = true;
  const box = el('section', 'flow'); box.setAttribute('aria-label', '1回の流れ');
  const head = el('div', 'bar'), play = el('button', 'ct-btn', '流れを再生'); play.type = 'button'; head.append(el('h2', '', '1回の流れ'), play);
  const stage = el('div', 'pv'), L = ['before', 'live', 'ended'].map(k => el('div', 'pv-l pv-' + k)); stage.append(...L);
  const time = el('div', 'pv-big ct-num'), nx = el('p'), ttl = el('b', 'pv-title'), at = el('span', 'pv-at ct-num'), pill = el('span', 'pv-pill'), n2 = el('p');
  L[0].append(nx, time); L[1].append(pill, ttl, at); L[2].append(el('b', '', '本日の回は終了しました'), n2);
  const btn = el('div', 'pv-btns'), track = el('div', 'tr'), marks = el('div', 'tr-m'), fill = el('i', 'tr-f'), r = el('input', 'tr-r');
  Object.assign(r, { type: 'range', min: 0, max: END, step: 1, value: 0 }); r.setAttribute('aria-label', '時間を動かす');
  track.append(el('i', 'tr-b'), fill, marks, r);
  const steps = el('div', 'steps'); steps.setAttribute('role', 'group'); steps.setAttribute('aria-label', '見たい場面');
  const pos = s => A + s / d.len * (B - A), first = () => d.ctas[0];
  const to = [() => 40, () => A + (first() ? (pos(first().at) - A) / 2 : 200), () => first() ? pos(d.ctas.at(-1).at) + 8 : 0, () => 930];
  const sb = ['開催前', '開催中', 'ボタン', '終了後'].map((t, i) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => glide(Math.min(to[i](), i === 2 ? B - 1 : END)); steps.append(b); return b; });
  const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = '流れを再生'; };
  const run = (from, end, ms, ease) => { const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms); x = from + (end - from) * (ease ? 1 - (1 - k) ** 3 : k); show(); if (k < 1) raf = requestAnimationFrame(f); else stop(); }; raf = requestAnimationFrame(f); };
  const glide = end => { stop(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) { x = end; show(); } else run(x, end, 420, true); };
  play.onclick = () => { if (raf) { stop(); return; } const from = x >= END - 1 ? 0 : x; run(from, END, PLAY * (END - from) / END); play.textContent = '止める'; };
  r.oninput = () => { stop(); x = +r.value; show(); };
  function show() {
    const k = x < A ? 0 : x < B ? 1 : 2, s = Math.min(d.len, Math.max(0, (x - A) / (B - A) * d.len));
    L.forEach((l, i) => { l.classList.toggle('is-on', i === k); l.setAttribute('aria-hidden', String(i !== k)); });
    if (k === 0) time.textContent = mmss((A - x) / A * 600);
    at.textContent = `${mmss(s)} / ${mmss(d.len)}`;
    const list = k === 1 ? d.ctas.filter(c => s >= c.at) : k === 2 ? (d.end ? [d.end] : d.ctas) : [], g = JSON.stringify([k === 2, list]);
    if (g !== sig) { const had = new Set([...btn.children].map(c => c.textContent)); sig = g; btn.replaceChildren(...(list.length ? list.map((c, i) => el('span', 'ct-btn' + (i === list.length - 1 ? ' ct-btn--primary' : '') + (had.has(c.text) ? '' : ' is-new'), c.text)) : [el('span', 'pv-wait', k === 0 ? 'ボタンはまだ出ません' : k === 1 && first() ? `${mmss(first().at)} にボタンが出ます` : 'ボタンはありません')])); }
    r.value = x; r.setAttribute('aria-valuetext', ['開催前', `開催中 ${mmss(s)}`, '終了後'][k]); fill.style.width = x / END * 100 + '%';
    const on = k === 0 ? 0 : k === 2 ? 3 : first() && s >= first().at ? 2 : 1; sb.forEach((b, i) => b.setAttribute('aria-pressed', String(i === on)));
  }
  function set(n) {
    d = { ...d, ...n, len: n.len > 0 ? n.len : 600 }; d.ctas = (n.ctas ?? []).filter(c => c.at < d.len).sort((a, b) => a.at - b.at);
    ttl.textContent = d.title || '題がここに出ます'; nx.textContent = d.next ? `次回開催は ${d.next} です` : '次回の予定はありません'; n2.textContent = d.after ? `次回の開催は ${d.after} です` : 'ご参加ありがとうございました。'; pill.textContent = d.note ? '録画を配信中' : '配信中';
    sb[2].disabled = !first();
    d.ctas.forEach((c, i) => { let m = marks.children[i]; if (!m) { m = el('i'); marks.append(m); } m.style.left = pos(c.at) / END * 100 + '%'; }); while (marks.children.length > d.ctas.length) marks.lastChild.remove();
    if (fresh) { fresh = false; x = first() ? to[2]() : to[1](); }   // 開いた時は、ボタンが出ている場面から
    show();
  }
  box.append(head, stage, btn, track, steps); set(d);
  return { box, set, reset() { stop(); fresh = true; } };
}
