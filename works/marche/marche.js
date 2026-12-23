import { app, html, icon, day, md, hm, ymd, yen, left, csv, toast, sheet } from '../assets/core.js';

// ── きまり(ここの数字を変えると、会員の画面と運営の画面の両方が変わる) ──
const GOAL = 20, JOIN = 1000, YEAR = 365;
const ST = ['申込', '入金', '確定', '出店'];           // a.st = 済んだ段の番号
const NEXT = ['入金を確認した', '出店を確定する', '出店した'];
const LEAF = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19C4 9 10 4 20 4c0 10-5 16-13 14M5 21c1-5 4-9 9-11"/></svg>`;

function seed() {
  const M = [['a1', 'こむぎ工房', '中野 美咲', '焼き菓子', 19, -62], ['a2', 'はなうた陶器', '大沢 健', '陶器', 7, -3], ['a3', 'みつばち雑貨店', '原田 千夏', '布小物', 12, -92], ['a4', '月と珈琲', '島 直人', 'コーヒー', 3, -30], ['a5', 'アトリエ楡', '久保 遥', '木工', 0, -300], ['a6', 'そらいろキャンドル', '三浦 真央', 'キャンドル', 5, -338], ['a7', '古道具ひぐらし', '藤本 亮', '古道具', 9, -402]]
    .map(([id, shop, name, kind, n, last], i) => ({ id, no: 'M-' + String(101 + i * 7).padStart(4, '0'), shop, name, kind, n, last: day(last), join: day(-700 + i * 40) }));
  const E = [{ id: 'e0', name: '冬の森マルシェ', t: day(-3, 10), place: '中央公園 芝生広場', fee: 3000, cap: 30, lim: day(-14) }, { id: 'e1', name: '新春はじまり市', t: day(18, 10), place: '駅前広場', fee: 3500, cap: 24, lim: day(9, 23) }, { id: 'e2', name: '春を待つマルシェ', t: day(53, 10), place: '中央公園 芝生広場', fee: 3000, cap: 30, lim: day(39, 23) }];
  let k = 1; const A = (m, e, b, st, x = {}) => ({ id: 'k' + k++, m, e, b, st, t: day(-20 + k, 11, k * 3), free: false, ...x });
  return {
    v: 1, at: Date.now(), me: 'a1', mem: M, ev: E,
    ap: [A('a1', 'e0', '物販', 2), A('a2', 'e0', '物販', 3), A('a2', 'e0', '体験', 3), A('a4', 'e0', '飲食', 2), A('a3', 'e1', '物販', 2), A('a4', 'e1', '飲食', 1), A('a2', 'e1', '物販', 0), A('a6', 'e1', '体験', 0)],
    gift: [{ id: 'g1', m: 'a3', t: day(-200), used: day(-92) }],
    past: [{ m: 'a1', name: '秋のみのり市', t: day(-62), d: 1 }, { m: 'a1', name: '夏の夜市', t: day(-128), d: 1 }, { m: 'a1', name: '初夏の庭先市', t: day(-190), d: 1 }],
    log: [{ t: day(-3, 16, 5), b: 'はなうた陶器 冬の森マルシェに出店。スタンプ +1(同じ日の2ブースは1個)' }, { t: day(-5, 10, 20), b: '月と珈琲 新春はじまり市の入金を確認' }]
  };
}
const who = (S, id) => S.mem.find(m => m.id === id), evt = (S, id) => S.ev.find(e => e.id === id);
const exp = m => m.last + YEAR * 864e5, dead = m => exp(m) < Date.now(), near = m => !dead(m) && exp(m) - Date.now() < 60 * 864e5;
const gifts = (S, id) => S.gift.filter(g => g.m === id && !g.used);
const log = (S, b) => S.log.push({ t: Date.now(), b });
const fee = (S, a) => a.free ? 0 : evt(S, a.e).fee;
const state = m => dead(m) ? html`<span class="tag wa">失効</span>` : near(m) ? html`<span class="tag wa">期限 ${left(exp(m))}</span>` : html`<span class="tag ok">有効</span>`;
// スタンプを増減し、20個たまるごとに特典を1つ出す
function stamp(S, m, d) { m.n += d; if (m.n < 0) m.n = 0; if (m.n >= GOAL) { m.n -= GOAL; S.gift.push({ id: 'g' + Date.now(), m: m.id, t: Date.now(), used: 0 }); log(S, `${m.shop} スタンプが${GOAL}個たまり、出店料1回無料の特典を発行`); return true; } return false; }

function member(S, ui) {
  const m = who(S, S.me), G = gifts(S, m.id), mine = S.ap.filter(a => a.m === m.id); let b;
  if (ui.m === 'card') {
    const n = m.n;
    b = html`<section class="pass"><div class="hd"><div><p class="no">会員番号 ${m.no}</p><p class="nm">${m.shop}</p><p class="sub" style="color:inherit">${m.name}さん ${m.kind}</p></div><p class="ex">有効期限<b>${ymd(exp(m))}</b></p></div>
    <div class="card" role="img" aria-label="スタンプ ${GOAL}個中${n}個">${Array.from({ length: GOAL }, (_, i) => html`<span class="st ${i < n ? 'on' : ''} ${i === GOAL - 1 ? 'goal' : ''}">${i < n ? LEAF : i === GOAL - 1 ? '無料' : i + 1}</span>`)}</div><p class="big"><b>${n}</b>個たまりました。あと<b>${GOAL - n}</b>個</p></section>
    ${G.length ? html`<div class="gift">${icon('gift', 30)}<div class="grow"><p class="t">出店料1回無料が${G.length}枚あります</p><p class="sub">次に申しこむ時に使えます</p></div></div>` : ''}
    <p class="sub">出店するとスタンプが1個たまり、期限が1年のびます。${GOAL}個で出店料が1回無料です。同じ日に2ブース出しても1個です。</p><button class="btn pri wide" data-go="m:ev">出店を申しこむ</button>`;
  } else if (ui.m === 'ev') b = html`<h3>申しこめるマルシェ</h3><div class="lines">${S.ev.filter(e => e.lim > Date.now()).map(e => { const on = mine.filter(a => a.e === e.id), rest = e.cap - S.ap.filter(a => a.e === e.id).length; return html`<div style="display:grid;gap:10px"><div class="row"><span class="grow t">${e.name}</span><span class="tag ${on.length ? 'ok' : 'ac'}">${on.length ? '申込ずみ' : left(e.lim)}</span></div><p class="sub">${ymd(e.t)} ${hm(e.t)}から ${e.place}<br>1ブース ${yen(e.fee)} のこり${rest}ブース<br>締切 ${md(e.lim)}${on.length ? html`<br>申しこんだブース: ${on.map(a => a.b).join('、')}` : ''}</p><button class="btn ${on.length ? '' : 'pri'} wide" data-do="apply:${e.id}" ${rest < 1 ? 'disabled' : ''}>${on.length ? 'ブースを足す' : '申しこむ'}</button></div>`; })}</div>`;
  else if (ui.m === 'my') b = html`<h3>申しこみの状況</h3>${mine.length ? '' : html`<p class="sub">まだ申しこみはありません。</p>`}<div class="lines">${[...mine].reverse().map(a => { const e = evt(S, a.e); return html`<div style="display:grid;gap:12px"><div class="row"><span class="grow"><span class="t">${e.name}</span><br><span class="sub">${md(e.t)} ${a.b} ${a.free ? '無料特典を使用' : yen(e.fee)}</span></span></div><div class="flow">${ST.map((s, i) => html`<span class="${i <= a.st ? 'on' : ''}">${s}${i <= a.st ? 'ずみ' : ''}</span>`)}</div>${a.st === 0 ? html`<div class="row"><p class="sub grow">${yen(e.fee)}を ${md(e.lim)} までに振り込んでください。</p><button class="btn sm" data-do="cancel:${a.id}">取り消す</button></div>` : ''}</div>`; })}</div>`;
  else {
    const h = [...mine.filter(a => a.st === 3).map(a => ({ t: evt(S, a.e).t, name: evt(S, a.e).name, k: a.e })), ...S.past.filter(p => p.m === m.id)].filter((x, i, l) => !x.k || l.findIndex(y => y.k === x.k) === i).sort((a, z) => z.t - a.t);
    b = html`<h3>特典</h3><div class="lines">${S.gift.filter(g => g.m === m.id).map(g => html`<div class="row"><span class="grow">出店料1回無料<br><span class="sub">${ymd(g.t)} にもらいました</span></span><span class="tag ${g.used ? '' : 'ok'}">${g.used ? '使いました' : '使えます'}</span></div>`)}</div>${S.gift.some(g => g.m === m.id) ? '' : html`<p class="sub">あと${GOAL - m.n}個で、出店料が1回無料になります。</p>`}<h3>出店したマルシェ</h3><div class="lines">${h.map(x => html`<div class="row"><span class="grow"><span class="t">${x.name}</span><br><span class="sub">${ymd(x.t)}</span></span><span class="tag ok">スタンプ1個</span></div>`)}</div>`;
  }
  return html`<div class="m-in">${b}</div>`;
}

function staff(S, ui) {
  if (ui.s === 'ap') {
    const e = evt(S, ui.eid || 'e1'), L = S.ap.filter(a => a.e === e.id), c = f => L.filter(f).length, late = S.ev.filter(x => x.t < Date.now() && x.id !== e.id).map(x => [x, new Set(S.ap.filter(a => a.e === x.id && a.st === 2).map(a => a.m)).size]).filter(x => x[1]);
    return html`<div class="s-in">${late.map(([x, n]) => html`<div class="todo"><p class="grow">${x.name}(${md(x.t)})の出店の記録がまだの店が${n}つあります</p><button class="btn pri sm" data-do="ev:${x.id}">記録をつける</button></div>`)}<header><h3>${e.name}の申込</h3><select class="search" data-change="ev" aria-label="マルシェをえらぶ">${S.ev.map(x => html`<option value="${x.id}" ${x.id === e.id ? 'selected' : ''}>${md(x.t)} ${x.name}</option>`)}</select><button class="btn sm" data-do="csvap:${e.id}">${icon('down', 18)}CSV</button></header>
    <div class="nums"><div><b data-n="c0">${L.length}</b><span>申込ブース</span></div><div><b data-n="c1">${c(a => a.st === 0)}</b><span>入金待ち</span></div><div><b data-n="c2">${c(a => a.st >= 2)}</b><span>確定</span></div><div><b data-n="cy">${yen(L.filter(a => a.st >= 1).reduce((s, a) => s + fee(S, a), 0))}</b><span>入金の合計</span></div></div>
    <div class="tbl-wrap"><table class="tbl act"><thead><tr><th>店の名前</th><th>ブース</th><th>出店料</th><th>状況</th><th></th></tr></thead><tbody>${L.map(a => html`<tr><td class="nw">${who(S, a.m).shop}</td><td>${a.b}</td><td class="nw">${a.free ? '無料特典' : yen(e.fee)}</td><td><span class="tag ${a.st === 3 ? 'ok' : a.st ? 'ac' : 'wa'}">${['入金待ち', '入金ずみ', '確定', '出店ずみ'][a.st]}</span></td><td class="r">${a.st < 3 && (a.st < 2 || e.t < Date.now()) ? html`<button class="btn sm" data-do="step:${a.id}">${NEXT[a.st]}</button>` : a.st === 2 ? html`<span class="sub">当日に記録</span>` : ''}</td></tr>`)}</tbody></table></div>${L.length ? '' : html`<p class="sub">まだ申込はありません。会員の画面から申しこむと、ここに出ます。</p>`}</div>`;
  }
  if (ui.s === 'mem') {
    const q = (ui.q || '').replace(/\s/g, ''), L = S.mem.filter(m => (m.shop + m.name + m.no + m.kind).replace(/\s/g, '').includes(q));
    return html`<div class="s-in"><header><h3>会員 ${S.mem.length}店</h3><input class="search" type="search" placeholder="店・名前・番号" aria-label="会員をさがす" data-ui="q" data-keep="q" value="${ui.q || ''}"><button class="btn sm" data-do="csvmem">${icon('down', 18)}CSV</button></header><div class="tbl-wrap"><table class="tbl act"><thead><tr><th>店の名前</th><th class="r">スタンプ</th><th>有効期限</th><th>状態</th><th></th></tr></thead><tbody>${L.map(m => html`<tr><td class="nw">${m.shop}<br><span class="sub">${m.no} ${m.name}</span></td><td class="r" data-l="スタンプ"><b data-n="n${m.id}">${m.n}</b></td><td class="nw" data-l="期限">${ymd(exp(m))}</td><td>${state(m)}</td><td class="r"><button class="btn sm" data-do="${dead(m) ? 'rejoin' : 'fix'}:${m.id}">${dead(m) ? '再入会' : '直す'}</button></td></tr>`)}</tbody></table></div>${L.length ? '' : html`<p class="sub">「${ui.q}」に合う会員はいません。</p>`}<p class="sub">最後の出店から1年たつと自動で失効になります。</p></div>`;
  }
  if (ui.s === 'ev') return html`<div class="s-in"><header><h3>マルシェの一覧</h3><button class="btn pri sm" data-do="newev">${icon('plus', 18)}マルシェを足す</button></header><div class="tbl-wrap"><table class="tbl"><thead><tr><th>開催日</th><th>名前</th><th class="r">出店料</th><th class="r">申込 / 上限</th><th>受付</th></tr></thead><tbody>${[...S.ev].sort((a, b) => b.t - a.t).map(e => html`<tr><td class="nw">${ymd(e.t)}</td><td>${e.name}<br><span class="sub">${e.place}</span></td><td class="r">${yen(e.fee)}</td><td class="r nw"><span data-n="v${e.id}">${S.ap.filter(a => a.e === e.id).length}</span> / ${e.cap}</td><td><span class="tag ${e.lim > Date.now() ? 'ok' : ''}">${e.lim > Date.now() ? left(e.lim) : '終わり'}</span></td></tr>`)}</tbody></table></div></div>`;
  if (ui.s === 'gift') return html`<div class="s-in"><header><h3>出店料1回無料の特典</h3></header><div class="nums"><div><b data-n="g0">${S.gift.filter(g => !g.used).length}</b><span>まだ使っていない</span></div><div><b data-n="g1">${S.gift.filter(g => g.used).length}</b><span>使いおわり</span></div></div><div class="tbl-wrap"><table class="tbl act"><thead><tr><th>店の名前</th><th>発行した日</th><th>状態</th><th></th></tr></thead><tbody>${[...S.gift].reverse().map(g => html`<tr><td>${who(S, g.m).shop}</td><td class="nw">${ymd(g.t)}</td><td><span class="tag ${g.used ? '' : 'ok'}">${g.used ? ymd(g.used) + ' に使用' : '使えます'}</span></td><td class="r">${g.used ? '' : html`<button class="btn sm" data-do="use:${g.id}">使用ずみにする</button>`}</td></tr>`)}</tbody></table></div><h3 class="t">もうすぐ${GOAL}個の店</h3><div class="lines">${[...S.mem].filter(m => !dead(m)).sort((a, b) => b.n - a.n).slice(0, 3).map(m => html`<div class="row"><span class="grow">${m.shop}</span><span>あと${GOAL - m.n}個</span></div>`)}</div></div>`;
  return html`<div class="s-in"><header><h3>操作の履歴</h3></header><div class="lines">${[...S.log].reverse().map(l => html`<div class="row"><span class="sub" style="width:104px;flex:none">${md(l.t)}<br>${hm(l.t)}</span><span class="grow" style="line-height:1.6">${l.b}</span></div>`)}</div></div>`;
}

const actions = {
  ev: ({ ui, draw }, id) => { ui.eid = id; ui.s = 'ap'; draw(); },
  apply: ({ S, ui, commit }, id) => {
    const e = evt(S, id), m = who(S, S.me), G = gifts(S, S.me), done = S.ap.filter(a => a.m === S.me && a.e === id).map(a => a.b), rest = e.cap - S.ap.filter(a => a.e === id).length;
    if (dead(m)) return toast('会員の期限が切れています。運営に再入会を申しこんでください');
    if (done.length === 3) return toast('3種類とも申しこみずみです');
    sheet(e.name, html`<p class="sub">${ymd(e.t)} ${e.place}<br>1ブース ${yen(e.fee)}</p><div class="f">ブースの種類(いくつでも)<div class="chips">${['物販', '飲食', '体験'].map(b => html`<label><input type="checkbox" name="b" value="${b}" ${done.includes(b) ? 'disabled' : ''}><span>${b}</span></label>`)}</div></div>${G.length ? html`<div class="chips"><label><input type="checkbox" name="free" value="1" checked><span>無料特典を1ブースに使う</span></label></div>` : ''}<button class="btn pri wide">申しこむ</button>`, (d, f) => {
      const B = f.getAll('b'); if (!B.length) { toast('ブースの種類をえらんでください'); return false; }
      if (B.length > rest) { toast(`のこり${rest}ブースです`); return false; }
      B.forEach((b, i) => { const fr = i === 0 && !!d.free; S.ap.push({ id: 'k' + Date.now() + i, m: S.me, e: id, b, st: fr ? 1 : 0, t: Date.now(), free: fr }); if (fr) { G[0].used = Date.now(); log(S, `${m.shop} ${e.name}の申込で無料特典を使用`); } });
      log(S, `${m.shop} ${e.name}に${B.join('・')}で申込`); ui.m = 'my'; ui.eid = id; commit(); toast('申しこみました');
    });
  },
  cancel: ({ S, commit }, id) => { const a = S.ap.find(x => x.id === id), e = evt(S, a.e); sheet('申しこみを取り消しますか', html`<p>${e.name} ${a.b}</p><button class="btn pri wide">取り消す</button>`, () => { S.ap = S.ap.filter(x => x.id !== id); log(S, `${who(S, a.m).shop} ${e.name}(${a.b})の申込を取り消し`); commit(); toast('取り消しました'); }); },
  step: ({ S, commit }, id) => {
    const a = S.ap.find(x => x.id === id), m = who(S, a.m), e = evt(S, a.e); let msg;
    if (a.st === 2) { // 同じマルシェは何ブースでもスタンプ1個
      const had = S.ap.some(x => x !== a && x.m === a.m && x.e === a.e && x.st === 3); a.st = 3;
      if (had) { msg = '同じマルシェなのでスタンプは増えません'; log(S, `${m.shop} ${e.name}(${a.b})に出店。同じ日のためスタンプは増やさない`); }
      else { m.last = Math.max(m.last, e.t); log(S, `${m.shop} ${e.name}に出店。スタンプ +1、期限を ${ymd(exp(m))} に延長`); msg = stamp(S, m, 1) ? `${m.shop}が${GOAL}個に! 無料特典を発行しました` : `${m.shop}にスタンプ1個。期限も1年のびました`; }
    } else { a.st++; msg = a.st === 1 ? '入金を確認しました' : '出店を確定しました'; log(S, `${m.shop} ${e.name}(${a.b}) ${msg}`); }
    commit(); toast(msg);
  },
  fix: ({ S, commit }, id) => { const m = who(S, id); sheet(m.shop, html`<div class="two"><label class="f">スタンプの数<input name="n" type="number" min="0" max="${GOAL - 1}" required value="${m.n}"></label><label class="f">最後に出店した日<input name="l" type="date" required value="${new Date(m.last - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}"></label></div><label class="f">直した理由(履歴に残ります)<input name="w" required maxlength="60" placeholder="例 紙のカードから移した"></label><button class="btn pri wide">保存する</button>`, d => { const o = m.n; m.n = +d.n; m.last = new Date(d.l + 'T10:00').getTime(); log(S, `${m.shop} 手で修正。スタンプ ${o}→${m.n}、期限 ${ymd(exp(m))}。理由: ${d.w}`); commit(); toast('直しました'); }); },
  rejoin: ({ S, commit }, id) => { const m = who(S, id); sheet(`${m.shop} の再入会`, html`<p>入会金 ${yen(JOIN)} を受け取ると、今日から1年有効になります。前のスタンプ${m.n}個は0に戻ります。</p><button class="btn pri wide">受け取って再入会にする</button>`, () => { m.n = 0; m.last = Date.now(); log(S, `${m.shop} 再入会。入会金 ${yen(JOIN)}`); commit(); toast('再入会にしました'); }); },
  use: ({ S, commit }, id) => { const g = S.gift.find(x => x.id === id); g.used = Date.now(); log(S, `${who(S, g.m).shop} 無料特典を使用ずみに`); commit(); toast('使用ずみにしました'); },
  newev: ({ S, commit }) => sheet('マルシェを足す', html`<label class="f">名前<input name="name" required maxlength="40"></label><div class="two"><label class="f">開催日<input name="t" type="date" required></label><label class="f">申込の締切<input name="lim" type="date" required></label></div><label class="f">場所<input name="place" required maxlength="40"></label><div class="two"><label class="f">1ブースの出店料<input name="fee" type="number" min="0" max="999999" required value="3000"></label><label class="f">ブースの上限<input name="cap" type="number" min="1" max="999" required value="30"></label></div><button class="btn pri wide">受付を始める</button>`, d => { if (d.lim > d.t) { toast('締切は開催日より前にしてください'); return false; } S.ev.push({ id: 'e' + Date.now(), name: d.name, t: new Date(d.t + 'T10:00').getTime(), lim: new Date(d.lim + 'T23:00').getTime(), place: d.place, fee: +d.fee, cap: +d.cap }); log(S, `${d.name} の受付を開始`); commit(); toast('会員の画面に出しました'); }),
  csvap: ({ S }, id) => csv(`${evt(S, id).name}_申込.csv`, [['会員番号', '店の名前', '名前', 'ブース', '出店料', '状況'], ...S.ap.filter(a => a.e === id).map(a => { const m = who(S, a.m); return [m.no, m.shop, m.name, a.b, fee(S, a), ['入金待ち', '入金ずみ', '確定', '出店ずみ'][a.st]]; })]),
  csvmem: ({ S }) => csv('会員.csv', [['会員番号', '店の名前', '名前', '種類', 'スタンプ', '有効期限', '状態'], ...S.mem.map(m => [m.no, m.shop, m.name, m.kind, m.n, ymd(exp(m)), dead(m) ? '失効' : '有効'])])
};
app({ key: 'marche', seed, member, staff, actions, memberTabs: [['card', '会員証', 'card'], ['ev', '申しこむ', 'flag'], ['my', '状況', 'list'], ['hist', '履歴', 'clock']], staffTabs: [['ap', '申込', 'list'], ['mem', '会員', 'users'], ['ev', 'マルシェ', 'flag'], ['gift', '特典', 'gift'], ['log', '履歴', 'clock']] });
