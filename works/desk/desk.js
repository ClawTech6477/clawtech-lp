import { html, icon, day, md, hm, ymd, yen, csv, toast, sheet } from '../assets/core.js';

const ST = ['見積中', '受注', '作業中', '納品ずみ', '請求ずみ', '入金ずみ'];
const WHO = ['中村', '佐伯', '村井'];
const CO = { name: '株式会社あさひサイン(見本)', ad: '〒000-0000 見本県見本市1-2-3', no: 'T0000000000000', bank: '見本銀行 本店 普通 0000000' };
const DAY = 864e5, K = 'sample.desk';
const root = document.getElementById('app'), ui = { t: 'home', q: '', st: '', who: '', by: 'due', dir: 1, paste: '', rows: null, doc: null };
let S;

function seed() {
  let n = 100; const J = (name, cl, who, st, due, items, x = {}) => ({ id: 'j' + ++n, no: 'A-' + n, name, cl, who, st, due: day(due), items, memo: '', at: day(due - 20), log: [{ t: day(-8, 9, 12), w: who, b: '登録' }], ...x });
  return {
    v: 1, at: Date.now(), role: '管理者', seq: 110,
    past: [[1480000, 9], [1120000, 7], [1960000, 12], [1730000, 11], [2090000, 13]],
    jobs: [
      J('店頭看板の交換', '喫茶こもれび', '中村', 2, -1, [['アルミ看板 W1800', 1, 148000], ['取付工事', 1, 60000]]),
      J('駐車場の案内板 4か所', 'みなみ整形外科', '佐伯', 2, 2, [['案内板 W600', 4, 32000], ['支柱と基礎', 4, 18000]]),
      J('新店舗の袖看板', '美容室リーフ', '村井', 1, 16, [['LED袖看板', 1, 265000], ['電気工事', 1, 48000]]),
      J('車両のロゴ貼り 3台', '東田設備', '中村', 3, -4, [['車両用シート', 3, 42000]]),
      J('展示会のパネル', 'オリーブ食品', '佐伯', 4, -38, [['展示パネル B1', 6, 14500], ['当日の設営', 1, 35000]], { inv: day(-36), pay: day(-3) }),
      J('階数表示のサイン一式', '北川ビル管理', '村井', 4, -12, [['階数サイン', 8, 21000]], { inv: day(-10), pay: day(38) }),
      J('のぼり旗 50本', '喫茶こもれび', '佐伯', 0, 30, [['のぼり旗', 50, 1450]], { at: day(-17) }),
      J('ガラス面のシート貼り', 'さくら歯科', '村井', 1, 24, [['目かくしシート', 12, 8800], ['貼り付け', 1, 40000]]),
      J('工場の安全標識', '大和製作所', '中村', 5, -30, [['安全標識', 24, 6200]], { inv: day(-20), pay: day(10), paid: day(-2) })
    ]
  };
}
const save = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch { /* 保存できない端末でも動く */ } };
const sub = j => j.items.reduce((a, [, q, u]) => a + q * u, 0), tax = j => Math.floor(sub(j) * .1), total = j => sub(j) + tax(j);
const boss = () => S.role === '管理者', can = j => boss() || j.who === S.role;
const d0 = () => day(0, 0), days = t => Math.round((new Date(t).setHours(0, 0, 0, 0) - d0()) / DAY);
const iso = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const note = (j, b) => j.log.push({ t: Date.now(), w: boss() ? '管理者' : S.role, b });

// 期限と状態から、いま手を打つ物を自動で出す。[急ぎ順, 見出し, 赤か, 次の操作]
function alertOf(j) {
  const n = days(j.due);
  if (j.st === 4 && days(j.pay) < 0) return [0, `入金が${-days(j.pay)}日おくれ`, 1, ['paid', '入金を確認した']];
  if (j.st > 0 && j.st < 3 && n < 0) return [1, `納期を${-n}日すぎ`, 1, ['done', '納品した']];
  if (j.st > 0 && j.st < 3 && n <= 3) return [2, n === 0 ? '納期は今日' : `納期まで${n}日`, 0, ['done', '納品した']];
  if (j.st === 3) return [3, '請求書がまだ', 0, ['inv', '請求書を出す']];
  if (j.st === 0 && days(j.at) <= -14) return [4, `見積から${-days(j.at)}日`, 0, ['open', '返事を確かめる']];
  return null;
}
const seen = j => { const a = alertOf(j); return a && (boss() || (a[3][0] !== 'inv' && a[3][0] !== 'paid' && j.who === S.role)) ? a : null; };

function home() {
  const L = S.jobs.map(j => [j, seen(j)]).filter(x => x[1]).sort((a, b) => a[1][0] - b[1][0]);
  const now = new Date(), M = [...S.past.map(([v, c], i) => ({ m: new Date(now.getFullYear(), now.getMonth() - S.past.length + i, 1).getMonth() + 1, v, c }))];
  const cur = S.jobs.filter(j => j.inv && new Date(j.inv).getMonth() === now.getMonth() && new Date(j.inv).getFullYear() === now.getFullYear()); M.push({ m: now.getMonth() + 1, v: cur.reduce((a, j) => a + sub(j), 0), c: cur.length });
  const W = 380, H = 190, mx = Math.max(...M.map(x => x.v)) || 1, bw = 38, x = i => 14 + i * (W - 28 - bw) / (M.length - 1), h = v => v / mx * (H - 60);
  const wait = S.jobs.filter(j => j.st === 4).reduce((a, j) => a + total(j), 0);
  return html`<div class="home"><section class="box"><h2>${L.length ? `今日、手を打つ案件が${L.length}件あります` : '今日、急ぎの案件はありません'}</h2><p class="sub">納期・請求・入金の日付から自動で出しています。</p><div style="margin-top:10px">${L.map(([j, a]) => html`<div class="act-row"><span class="why ${a[2] ? 'bad' : ''}">${a[1]}</span><span class="grow"><button class="link" data-do="open:${j.id}">${j.name}</button><br><span class="sub">${j.cl} 担当 ${j.who}</span></span><button class="btn sm" data-do="${a[3][0]}:${j.id}">${a[3][1]}</button></div>`)}</div></section>
  <div class="side">${boss() ? html`<section class="box"><p class="sub">今月の請求(税抜)</p><p class="sum">${yen(M.at(-1).v)}</p><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="月ごとの請求額。${M.map(q => `${q.m}月 ${yen(q.v)} ${q.c}件`).join('、')}">${M.map((q, i) => html`<rect x="${x(i)}" y="${H - 38 - h(q.v)}" width="${bw}" height="${Math.max(h(q.v), 2)}" rx="6" fill="var(--ct-accent)" opacity="${i === M.length - 1 ? 1 : .38}"/><text class="v" x="${x(i) + bw / 2}" y="${H - 45 - h(q.v)}" text-anchor="middle">${Math.round(q.v / 1e4)}万</text><text x="${x(i) + bw / 2}" y="${H - 20}" text-anchor="middle">${q.m}月</text><text x="${x(i) + bw / 2}" y="${H - 5}" text-anchor="middle">${q.c}件</text>`)}</svg></section>` : ''}
  <section class="box"><h2>動いている案件</h2><div class="lines">${ST.slice(0, 5).map((s, i) => html`<button class="row" style="width:100%;text-align:left" data-do="only:${i}"><span class="grow">${s}</span><b>${S.jobs.filter(j => j.st === i).length}件</b></button>`)}</div>${boss() ? html`<p class="sub" style="margin-top:10px">まだ入金されていない請求: ${yen(wait)}(税込)</p>` : ''}</section></div></div>`;
}
function pick() {
  const q = ui.q.replace(/\s/g, '').toLowerCase(), v = { due: j => j.due, name: j => j.name, st: j => j.st, amt: sub, who: j => j.who }[ui.by];
  return S.jobs.filter(j => (j.no + j.name + j.cl + j.who).replace(/\s/g, '').toLowerCase().includes(q) && (ui.st === '' || j.st === +ui.st) && (!ui.who || j.who === ui.who)).sort((a, b) => { const x = v(a), y = v(b); return (typeof x === 'string' ? x.localeCompare(y, 'ja') : x - y) * ui.dir; });
}
function list() {
  const L = pick(), th = (k, n, r) => html`<th class="${r || ''}" aria-sort="${ui.by === k ? (ui.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-do="sort:${k}" aria-pressed="${ui.by === k}">${n}${ui.by === k ? (ui.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  return html`<section class="box"><div class="ctl"><h2>案件 ${L.length}件</h2><input type="search" data-ui="q" data-keep="q" value="${ui.q}" placeholder="案件名・お客さま・番号" aria-label="案件をさがす"><select data-change="fst" aria-label="状態でしぼる"><option value="">すべての状態</option>${ST.map((s, i) => html`<option value="${i}" ${ui.st === String(i) ? 'selected' : ''}>${s}</option>`)}</select><select data-change="fwho" aria-label="担当でしぼる"><option value="">すべての担当</option>${WHO.map(w => html`<option ${ui.who === w ? 'selected' : ''}>${w}</option>`)}</select><button class="btn sm" data-do="csv">${icon('down', 18)}CSV</button><button class="btn pri sm" data-do="open:new">${icon('plus', 18)}案件を足す</button></div>
  <div class="tbl-wrap"><table class="tbl act"><thead><tr>${th('name', '案件')}${th('st', '状態')}${th('due', '納期')}${th('who', '担当')}${boss() ? th('amt', '金額(税抜)', 'r') : ''}</tr></thead><tbody>${L.slice(0, MAX).map(j => { const a = alertOf(j); return html`<tr><td><button class="link" data-do="open:${j.id}">${j.name}</button><br><span class="sub">${j.no} ${j.cl}</span></td><td><span class="tag ${j.st === 5 ? 'ok' : j.st > 0 && j.st < 3 ? 'ac' : ''}">${ST[j.st]}</span></td><td class="nw">${md(j.due)}${a && a[0] < 3 ? html` <span class="tag ${a[2] ? 'bad' : 'wa'}">${a[1]}</span>` : ''}</td><td>${j.who}</td>${boss() ? html`<td class="r nw">${yen(sub(j))}</td>` : ''}</tr>`; })}</tbody></table></div>${L.length > MAX ? html`<p class="sub">${L.length}件のうち${MAX}件を表示しています。上の欄でしぼり込めます。</p>` : ''}${L.length ? '' : html`<p class="sub">条件に合う案件はありません。<button class="link" data-do="clear">しぼりこみを消す</button></p>`}</section>`;
}

// ── Excel から貼った表の読み取り。直せる物は直し、迷う物は人に聞く ──
const half = s => String(s ?? '').normalize('NFKC').trim();
function toDate(s) {
  const v = half(s); let m, y, mo, d;
  if (/^\d{5}$/.test(v)) { const t = new Date(1899, 11, 30 + +v); return t.getTime() + 9 * 36e5; }
  if ((m = v.match(/^(?:令和|R)(\d{1,2}|元)[年.\/-](\d{1,2})[月.\/-](\d{1,2})日?$/i))) [y, mo, d] = [2018 + (m[1] === '元' ? 1 : +m[1]), +m[2], +m[3]];
  else if ((m = v.match(/^(\d{4})[年.\/-](\d{1,2})[月.\/-](\d{1,2})日?$/)) || (m = v.match(/^(\d{4})(\d{2})(\d{2})$/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = v.match(/^(\d{1,2})[月.\/-](\d{1,2})日?$/))) { [mo, d] = [+m[1], +m[2]]; y = new Date().getFullYear(); if (new Date(y, mo - 1, d) < Date.now() - 90 * DAY) y++; }
  else return null;
  const t = new Date(y, mo - 1, d, 9); return t.getMonth() === mo - 1 && t.getDate() === d ? t.getTime() : null;
}
function toYen(s) { const v = half(s).replace(/[¥\\,円\s]/g, ''), m = v.match(/^(\d+(?:\.\d+)?)万$/); return m ? Math.round(m[1] * 1e4) : /^\d+$/.test(v) ? +v : null; }
const COL = { 案件名: 'name', 件名: 'name', 顧客: 'cl', お客さま: 'cl', 顧客名: 'cl', 取引先: 'cl', 担当: 'who', 担当者: 'who', 状態: 'st', ステータス: 'st', 納期: 'due', 期限: 'due', 金額: 'amt', 売上: 'amt' };
const STW = { 見積: 0, 見積中: 0, 見積もり: 0, 受注: 1, 作業中: 2, 進行中: 2, 製作中: 2, 納品: 3, 納品済: 3, 納品済み: 3, 納品ずみ: 3 };
function read(txt) {
  const R = txt.replace(/\r/g, '').split('\n').filter(l => l.trim()).map(l => l.split(l.includes('\t') ? '\t' : ',')), H = (R.shift() || []).map(h => COL[half(h)]);
  if (!H.includes('name') || !H.includes('due')) return { err: '1行目に「案件名」と「納期」の見出しが要ります。Excelの見出しの行から選んで貼ってください。' };
  const seen = new Set(S.jobs.map(j => j.name + '\t' + j.cl));
  return {
    rows: R.map((c, i) => {
      const o = Object.fromEntries(H.map((h, k) => [h, c[k] ?? ''])), e = {}, f = {}, r = { i, name: half(o.name), cl: half(o.cl) };
      if (!r.name) e.name = '案件名がありません';
      r.due = toDate(o.due); if (!r.due) e.due = '無い日付です'; else if (ymd(r.due) !== o.due.trim()) f.due = o.due;
      r.amt = 'amt' in o ? toYen(o.amt) : 0; if (r.amt == null) e.amt = '数字にできません'; else if (o.amt && String(r.amt) !== o.amt.trim()) f.amt = o.amt;
      const w = half(o.who).replace(/さん$/, ''); r.who = WHO.find(x => x === w || w.startsWith(x)); if (!r.who) e.who = w ? `「${w}」は登録がありません` : '担当がありません'; else if (r.who !== o.who) f.who = o.who;
      const s = half(o.st); r.st = s in STW ? STW[s] : s ? undefined : 0; if (r.st === undefined) e.st = `「${s}」が分かりません`; else if (s && ST[r.st] !== s) f.st = s;
      const key = r.name + '\t' + r.cl; if (r.name && seen.has(key)) e.name = '同じ案件がもうあります'; seen.add(key);
      return { ...r, e, f, raw: o, ok: !Object.keys(e).length };
    })
  };
}
const SAMPLE = () => { const y = new Date().getFullYear() + 1; return ['案件名\t顧客\t担当\tステータス\t納期\t金額', `入口マットのロゴ入れ\t喫茶こもれび\t中村\t受注\t${y}/1/29\t58000`, `屋上看板の点検\t北川ビル管理\t佐伯さん\t見積\t令和${y - 2018}年2月10日\t￥１２０，０００`, `メニュー板 2枚\t洋食グラン\t村井\t進行中\t1/20\t4.6万`, `受付カウンターの銘板\tみなみ整形外科\t中村\t受注\t${y}/2/30\t34000`, `店頭看板の交換\t喫茶こもれび\t中村\t受注\t${y}/1/15\t208000`, `倉庫の区画サイン\t大和製作所\t高田\t受注\t${y}/2/5\t96000`].join('\n'); };
const MAX = 200;   // 一度に画面へ出す行の数。多すぎると端末が固まる
function imp() {
  const X = ui.rows, show = X?.rows?.length > MAX ? [...X.rows].sort((a, b) => a.ok - b.ok).slice(0, MAX) : X?.rows, ok = X?.rows?.filter(r => r.ok).length || 0, ng = (X?.rows?.length || 0) - ok, cell = (r, k, v) => r.e[k] ? html`<td class="${k === 'amt' ? 'r' : ''}"><span class="ng">${r.e[k]}</span><span class="was">${r.raw[k]}</span></td>` : html`<td class="${r.f[k] ? 'fx' : ''} ${k === 'amt' ? 'r' : ''}">${v}${r.f[k] ? html`<span class="was">元 ${r.f[k]}</span>` : ''}</td>`;
  return html`<section class="box"><div class="ctl"><h2>Excelから取り込む</h2><button class="btn sm" data-do="sample">見本の表を貼ってみる</button></div><p class="sub">Excelの表を見出しごと選んでコピーし、下に貼ってください。日付や全角の数字は自動で直し、おかしい行は止めます。</p><textarea class="paste" data-ui="paste" data-keep="paste" aria-label="Excelからコピーした表" placeholder="案件名　顧客　担当　ステータス　納期　金額">${ui.paste}</textarea>
  ${X?.err ? html`<p class="ng" role="alert">${X.err}</p>` : ''}${X?.rows ? html`<div class="ctl" style="margin-top:16px"><h2>${ok}件は取り込めます${ng ? `。${ng}件は直してください` : ''}</h2><button class="btn pri" data-do="take" ${ok ? '' : 'disabled'}>${ok}件を取り込む</button></div><div class="tbl-wrap"><table class="tbl act"><thead><tr><th>案件</th><th>お客さま</th><th>担当</th><th>状態</th><th>納期</th><th class="r">金額</th></tr></thead><tbody>${show.map(r => html`<tr>${cell(r, 'name', r.name)}<td>${r.cl}</td>${cell(r, 'who', r.who)}${cell(r, 'st', ST[r.st])}${cell(r, 'due', r.due && ymd(r.due))}${cell(r, 'amt', r.amt == null ? '' : yen(r.amt))}</tr>`)}</tbody></table></div>${X.rows.length > MAX ? html`<p class="sub">直す行を先に、${MAX}件まで表示しています。取り込みは${ok}件すべてが対象です。</p>` : ''}` : ''}</section>`;
}
function paper() {
  const j = S.jobs.find(x => x.id === ui.doc.id), inv = ui.doc.k === 'inv';
  return html`<div class="ctl"><button class="btn sm" data-do="tab:list">${icon('back', 18)}案件にもどる</button><span class="grow"></span><button class="btn pri" data-do="print">${icon('down', 20)}印刷・PDFで保存</button></div>
  <article class="paper"><h2>${inv ? '請求書' : '見積書'}</h2><div class="hd"><div><p class="to">${j.cl} 御中</p><p>件名: ${j.name}</p><p>${inv ? 'ご請求金額' : 'お見積金額'}(税込)</p><p class="amt">${yen(total(j))}</p>${inv ? html`<p>お支払期限: ${ymd(j.pay)}</p>` : html`<p>有効期限: 発行から30日</p>`}</div><div><p>番号: ${j.no}-${inv ? 'S' : 'M'}</p><p>発行日: ${ymd(inv ? j.inv : Date.now())}</p><p style="margin-top:12px;font-weight:700">${CO.name}</p><p>${CO.ad}</p><p>登録番号 ${CO.no}</p></div></div>
  <table><thead><tr><th>品名</th><th class="r">数</th><th class="r">単価</th><th class="r">金額</th></tr></thead><tbody>${j.items.map(([n, q, u]) => html`<tr><td>${n}</td><td class="r">${q}</td><td class="r">${yen(u)}</td><td class="r">${yen(q * u)}</td></tr>`)}</tbody><tfoot><tr><td colspan="3" class="r">小計(10%対象)</td><td class="r">${yen(sub(j))}</td></tr><tr><td colspan="3" class="r">消費税(10%)</td><td class="r">${yen(tax(j))}</td></tr><tr><td colspan="3" class="r">合計</td><td class="r">${yen(total(j))}</td></tr></tfoot></table>${inv ? html`<p>お振込先: ${CO.bank}</p>` : ''}</article>`;
}

function draw() {
  if (!boss() && ui.t === 'imp') ui.t = 'home';
  const A = document.activeElement, k = A?.dataset?.keep, pos = k && [A.selectionStart, A.selectionEnd], sel = !k && root.contains(A) && ['do', 'change'].filter(x => A.dataset?.[x]).map(x => `[data-${x}="${CSS.escape(A.dataset[x])}"]`)[0];
  const T = [['home', '今日', 'home'], ['list', '案件', 'list'], ...(boss() ? [['imp', 'Excelから取り込む', 'down']] : [])];
  root.innerHTML = (html`<header class="hdr"><h1>案件・見積・請求の管理</h1><nav class="tabs" aria-label="メニュー">${T.map(([t, n, i]) => html`<button data-do="tab:${t}" ${ui.t === t || (ui.t === 'doc' && t === 'list') ? html`aria-current="page"` : ''}>${icon(i, 20)}${n}</button>`)}</nav><label class="role"><span>見る人</span><select data-change="role">${['管理者', ...WHO].map(w => html`<option value="${w}" ${S.role === w ? 'selected' : ''}>${w === '管理者' ? '管理者' : `${w}(一般)`}</option>`)}</select></label><button class="reset" data-do="reset">${icon('reset', 18)}最初に戻す</button></header><main>${{ home, list, imp, doc: paper }[ui.t]()}</main>`).s;
  const e = k ? root.querySelector(`[data-keep="${k}"]`) : sel ? root.querySelector(sel) : null; if (e) { e.focus({ preventScroll: true }); if (k) e.setSelectionRange?.(...pos); }
}
const commit = () => { save(); draw(); }, job = id => S.jobs.find(j => j.id === id);
const row = ([n, q, u] = ['', 1, ''], ro) => html`<div><input name="in" aria-label="品名" value="${n}" placeholder="品名" maxlength="60" ${ro}><input name="iq" aria-label="数" type="number" min="1" max="9999" value="${q}" ${ro}><input name="iu" aria-label="単価" type="number" min="0" max="99999999" value="${u}" placeholder="単価" ${ro}><button type="button" class="icon-btn" data-do="delrow" aria-label="この行を消す">${icon('x', 20)}</button></div>`;
const act = {
  tab: t => { ui.t = t; draw(); scrollTo(0, 0); }, only: i => { ui.t = 'list'; ui.st = i; ui.q = ui.who = ''; draw(); }, clear: () => { ui.st = ui.who = ui.q = ''; draw(); },
  sort: k => { ui.dir = ui.by === k ? -ui.dir : 1; ui.by = k; draw(); }, fst: v => { ui.st = v; draw(); }, fwho: v => { ui.who = v; draw(); },
  role: v => { S.role = v; commit(); toast(v === '管理者' ? '全部の案件と金額が見えます' : `${v}さんは自分の担当だけ直せます。金額と請求は出ません`); },
  reset: () => { S = seed(); Object.assign(ui, { t: 'home', q: '', st: '', who: '', paste: '', rows: null }); commit(); toast('最初の状態に戻しました'); },
  done: id => { const j = job(id); if (!can(j)) return; j.st = 3; note(j, '納品ずみにした'); commit(); toast(boss() ? '納品ずみにしました。次は請求書です' : '納品ずみにしました'); },
  paid: id => { const j = job(id); if (!boss()) return; j.st = 5; j.paid = Date.now(); note(j, '入金を確認'); commit(); toast('入金ずみにしました'); },
  inv: id => { const j = job(id); if (!boss()) return; if (!j.inv) { const d = new Date(); j.inv = Date.now(); j.pay = new Date(d.getFullYear(), d.getMonth() + 2, 0, 9).getTime(); j.st = 4; note(j, `請求書を発行(期限 ${ymd(j.pay)})`); save(); toast('請求ずみに変わりました'); } document.getElementById('sheet').close(); ui.t = 'doc'; ui.doc = { id, k: 'inv' }; draw(); scrollTo(0, 0); },
  quo: id => { document.getElementById('sheet').close(); ui.t = 'doc'; ui.doc = { id, k: 'quo' }; draw(); scrollTo(0, 0); },
  print: () => print(), addrow: () => document.querySelector('.items').insertAdjacentHTML('beforeend', row().s), delrow: (_, b) => { if (document.querySelectorAll('.items>div').length > 1) b.closest('.items>div').remove(); else toast('明細は1行いります'); },
  open: id => {
    const nw = id === 'new', j = nw ? { name: '', cl: '', who: boss() ? WHO[0] : S.role, st: 0, due: day(14), items: [['', 1, '']], memo: '', log: [] } : job(id), ok = nw || can(j), ro = ok ? '' : 'disabled';
    sheet(nw ? '案件を足す' : `${j.no} ${j.name}`, html`${ok ? '' : html`<p class="sub">${j.who}さんの担当なので、見るだけです。</p>`}<div class="two"><label class="f">案件名<input name="name" required maxlength="60" value="${j.name}" ${ro}></label><label class="f">お客さま<input name="cl" required maxlength="60" value="${j.cl}" ${ro}></label></div><div class="two"><label class="f">状態<select name="st" ${ro}>${ST.map((s, i) => i < 4 || i === j.st ? html`<option value="${i}" ${i === j.st ? 'selected' : ''}>${s}</option>` : '')}</select></label><label class="f">納期<input name="due" type="date" required value="${iso(j.due)}" ${ro}></label></div><label class="f">担当<select name="who" ${boss() ? '' : 'disabled'}>${WHO.map(w => html`<option ${w === j.who ? 'selected' : ''}>${w}</option>`)}</select></label>
    ${boss() ? html`<div class="f">明細(品名・数・単価)<div class="items">${j.items.map(i => row(i, ''))}</div><button type="button" class="btn sm" data-do="addrow" style="align-self:flex-start">${icon('plus', 18)}行を足す</button></div>` : ''}<label class="f">メモ<textarea name="memo" maxlength="500" ${ro}>${j.memo}</textarea></label>${j.log.length ? html`<div class="f">だれが何を変えたか<div class="log">${[...j.log].reverse().map(l => html`<p>${md(l.t)} ${hm(l.t)} ${l.w}: ${l.b}</p>`)}</div></div>` : ''}
    ${!nw && boss() ? html`<div class="row"><button type="button" class="btn sm" data-do="quo:${j.id}">見積書を見る</button>${j.st >= 3 ? html`<button type="button" class="btn sm" data-do="inv:${j.id}">${j.inv ? '請求書を見る' : '請求書を出す'}</button>` : ''}</div>` : ''}${ok ? html`<button class="btn pri wide">保存する</button>` : ''}`, (d, f) => {
      if (!ok) return; const n = { name: d.name.trim(), cl: d.cl.trim(), st: +d.st, due: new Date(d.due + 'T09:00').getTime(), who: d.who || j.who, memo: d.memo.trim() };
      if (!n.name || !n.cl) { toast('案件名とお客さまを入れてください'); return false; }
      let it = j.items; if (boss()) { const [a, b, c] = ['in', 'iq', 'iu'].map(k => f.getAll(k)); it = a.map((x, i) => [x.trim(), +b[i] || 0, +c[i] || 0]).filter(x => x[0]); if (!it.length && !nw) { toast('明細を1行入れてください'); return false; } }
      if (nw) { const no = S.seq++; const x = { id: 'j' + Date.now(), no: 'A-' + no, at: Date.now(), log: [], ...n, items: it }; note(x, '登録'); S.jobs.push(x); }
      else { const c = []; if (j.name !== n.name) c.push(`案件名を「${n.name}」に`); if (j.cl !== n.cl) c.push(`お客さまを「${n.cl}」に`); if (j.st !== n.st) c.push(`状態を ${ST[j.st]}→${ST[n.st]}`); if (iso(j.due) !== d.due) c.push(`納期を ${md(j.due)}→${md(n.due)}`); if (j.who !== n.who) c.push(`担当を ${j.who}→${n.who}`); if (JSON.stringify(j.items) !== JSON.stringify(it)) { const o = sub(j), z = sub({ items: it }); c.push(o === z ? '明細を変更' : `金額を ${yen(o)}→${yen(z)}`); } if (j.memo !== n.memo) c.push('メモを変更'); if (n.st < 4 && j.inv) { delete j.inv; delete j.pay; delete j.paid; } Object.assign(j, n, { items: it }); if (c.length) note(j, c.join('、')); }
      commit(); toast(nw ? '案件を足しました' : '保存しました');
    });
  },
  csv: () => csv('案件.csv', [['番号', '案件名', 'お客さま', '担当', '状態', '納期', ...(boss() ? ['金額(税抜)'] : [])], ...pick().map(j => [j.no, j.name, j.cl, j.who, ST[j.st], ymd(j.due), ...(boss() ? [sub(j)] : [])])]),
  sample: () => { ui.paste = SAMPLE(); ui.rows = read(ui.paste); draw(); },
  take: () => { const R = ui.rows.rows.filter(r => r.ok); R.forEach((r, i) => { const x = { id: 'j' + Date.now() + i, no: 'A-' + S.seq++, name: r.name, cl: r.cl, who: r.who, st: r.st, due: r.due, items: [[r.name, 1, r.amt || 0]], memo: '', at: Date.now(), log: [] }; note(x, 'Excelから取り込み'); S.jobs.push(x); }); const L = ui.paste.replace(/\r/g, '').split('\n').filter(l => l.trim()); ui.paste = [L[0], ...L.slice(1).filter((_, i) => !ui.rows.rows[i].ok)].join('\n'); ui.rows = ui.paste === L[0] ? null : read(ui.paste); if (!ui.rows) ui.paste = ''; commit(); toast(`${R.length}件を取り込みました${ui.rows ? '。残りは直してからどうぞ' : ''}`); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const [n, ...a] = b.dataset.do.split(':'); act[n]?.(a[0], b); });
const typed = e => { const k = e.target.dataset?.ui; if (!k) return; ui[k] = e.target.value; if (k === 'paste') ui.rows = ui.paste.trim() ? read(ui.paste) : null; if (!e.isComposing) draw(); };
document.addEventListener('input', typed); document.addEventListener('compositionend', typed);
document.addEventListener('change', e => { const k = e.target.dataset?.change; if (k) act[k]?.(e.target.value); });
try { S = JSON.parse(localStorage.getItem(K)); } catch { S = null; }
if (!S || S.v !== 1 || Date.now() - S.at > 7 * DAY) S = seed();
try { draw(); } catch { S = seed(); draw(); }   // 保存の中身が壊れていたら、最初の状態で開く
save();
