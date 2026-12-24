// 時刻と状態の計算。画面にも Vimeo にも触らないので、node で試験できる(test.mjs)
// 開催の状態は「サーバーの今の時刻」と「開始時刻」だけで決める。端末の時計・開いた時刻・再生の進み具合は使わない。
export const KEEP = 3600e3;               // 終わってから「終了しました」を出しておく時間
export const JST = 9 * 3600e3;

/** 今どの回の、どの状態か。sessions = 開始時刻(UTC ミリ秒)、len・ctaAt = 秒 */
export function phase(now, { sessions, len, ctaAt }) {
  const s = [...sessions].sort((a, b) => a - b), ms = len * 1000;
  const live = s.filter(t => t <= now && now < t + ms).pop();
  const next = s.find(t => t > now) ?? null;
  if (live != null) { const at = (now - live) / 1000; return { state: 'live', start: live, at, cta: ctaAt != null && at >= ctaAt, next }; }
  const last = s.filter(t => t + ms <= now).pop();
  if (last != null && (next == null || now < last + ms + KEEP)) return { state: 'ended', start: last, at: len, cta: ctaAt != null, next };
  if (next != null) return { state: 'before', start: next, at: (now - next) / 1000, cta: false, next };
  return { state: 'none', start: null, at: 0, cta: false, next: null };
}

/** 開催の決め方 → 今の前後の開始時刻。毎日 day / 曜日 week / 〇日ごと every / 日時 once。日付の境目は日本時間 */
export function sessions(r, now) {
  if (r.kind === 'once') return r.days;
  const D = 864e5, day = t => Math.floor((t + JST) / D), today = day(now), span = r.kind === 'every' ? r.n : r.kind === 'week' ? 7 : 1, out = [];
  for (let d = today - span - 1; d <= today + span + 1; d++) {
    if (r.kind === 'week' && !r.dows.includes((d + 4) % 7)) continue;          // 1970-01-01 は木曜(4)
    if (r.kind === 'every' && (d < r.base || (d - r.base) % r.n)) continue;    // 基準日より前は開かない
    out.push(d * D - JST + r.time * 60e3);
  }
  return out;
}
const DOW = '日月火水木金土', hm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
export const ruleText = r => r.kind === 'day' ? `毎日 ${hm(r.time)}` : r.kind === 'week' ? `毎週 ${[...r.dows].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(d => DOW[d]).join('・')} ${hm(r.time)}` : r.kind === 'every' ? `${r.n}日ごと ${hm(r.time)}` : `日時を指定(${r.days.length}回)`;
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
export const okRule = r => !!r && (r.kind === 'once' ? Array.isArray(r.days) && r.days.length > 0 && r.days.length <= 100 && r.days.every(Number.isFinite) : int(r.time, 0, 1439) && (r.kind === 'day' || (r.kind === 'week' && Array.isArray(r.dows) && r.dows.length > 0 && r.dows.every(d => int(d, 0, 6))) || (r.kind === 'every' && int(r.n, 2, 90) && int(r.base, 0, 1e5))));

/** 応答の Date(秒の単位)と、送った時刻・受けた時刻から、時計のずれの範囲をせばめる */
export function narrow(range, sent, got, dateHeader) {
  const d = Date.parse(dateHeader); if (Number.isNaN(d)) return range;
  const lo = Math.max(range[0], d - got), hi = Math.min(range[1], d + 1000 - sent);
  return lo <= hi ? [lo, hi] : [d - got, d + 1000 - sent];   // 途中で時計が動いた時は、新しい測り直しを採る
}

/** Vimeo の URL → 番号と、限定公開の合言葉(h) */
export function vimeo(url) {
  let u; try { u = new URL(String(url).trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/(^|\.)vimeo\.com$/.test(u.hostname)) return null;
  const m = u.pathname.match(/\/(\d{6,12})(?:\/([0-9a-f]{6,20}))?\/?$/); if (!m) return null;
  const h = m[2] || u.searchParams.get('h') || '';
  return { id: m[1], h: /^[0-9a-f]{6,20}$/.test(h) ? h : '' };
}

/** ボタンのリンクは http(s) だけ。javascript: などは通さない */
export const safeLink = s => { try { const u = new URL(String(s).trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };

/** 入力欄の「2027-01-10T20:00」を、見ている端末の地域に関係なく日本時間として読む */
export const fromJst = s => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) - JST : null; };
export const toJst = t => new Date(t + JST).toISOString().slice(0, 16);
const W = '日月火水木金土';
export const jp = t => { const d = new Date(t + JST); return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日(${W[d.getUTCDay()]}) ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
export const mmss = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
/** 「12:30」「1:02:03」「90」→ 秒 */
export const secs = s => { const p = String(s).trim().split(':'); if (!p.length || p.length > 3 || p.some(x => !/^\d+$/.test(x)) || p.slice(1).some(x => +x > 59)) return null; return p.reduce((a, x) => a * 60 + +x, 0); };

/** 公開 URL に載せる中身。本番では番号だけを載せ、中身はサーバーから渡す */
export const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function unpack(s) {
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    if (!/^\d{6,12}$/.test(o.video?.id) || !(o.len > 0) || !okRule(o.rule)) return null;
    const btn = b => ({ text: String(b?.text ?? ''), url: safeLink(b?.url ?? ''), at: Number.isFinite(b?.at) ? b.at : null });
    return { ...o, video: { id: o.video.id, h: /^[0-9a-f]{6,20}$/.test(o.video.h || '') ? o.video.h : '' }, title: String(o.title ?? ''), ctas: (Array.isArray(o.ctas) ? o.ctas : []).slice(0, 2).map(btn).filter(b => b.text && b.url && b.at != null), end: o.end?.text && safeLink(o.end.url) ? btn(o.end) : null };
  } catch { return null; }
}

const K = 'sample.seminar.v3';
/** 見本の初めの中身。動画は Blender Foundation の公開作品(CC BY・9分57秒)。コピー防止つきの動画はシミュレータや自動操作のブラウザで絵が出ないので使わない */
export function seed() {
  const day = Date.now() + JST, base = day - day % 864e5 - JST, at = (n, h) => base + n * 864e5 + h * 3600e3;
  const v = { id: '1084537', h: '' };
  return { at: Date.now(), me: 'u1',
    users: [{ id: 'u1', name: 'みなと料理教室', mail: 'minato@example.com', limit: 3, stopped: false, used: 2 }, { id: 'u2', name: '佐野コーチング', mail: 'sano@example.com', limit: 5, stopped: false, used: 4 }, { id: 'u3', name: 'はなの着付け', mail: 'hana@example.com', limit: 1, stopped: true, used: 1 }],
    items: [
      { id: 's1', title: 'はじめての出汁 無料オンライン講座', url: 'https://vimeo.com/1084537', video: v, len: 597, rule: { kind: 'week', time: 1200, dows: [2, 5] }, ctas: [{ text: '春の講座に申し込む', url: 'https://example.com/apply', at: 300 }, { text: '個別に相談する', url: 'https://example.com/talk', at: 480 }], end: { text: '見逃した方へのご案内', url: 'https://example.com/again' }, note: true },
      { id: 's2', title: '作り置きの基本 説明会', url: 'https://vimeo.com/1084537', video: v, len: 597, rule: { kind: 'once', days: [at(-3, 20)] }, ctas: [{ text: '資料を受け取る', url: 'https://example.com/doc', at: 420 }], end: null, note: true }] };
}
export function load() { let s; try { s = JSON.parse(localStorage.getItem(K)); } catch { /* 下で作り直す */ } return Array.isArray(s?.items) && Array.isArray(s.users) && Date.now() - s.at < 6048e5 ? s : seed(); }
export function save(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* 保存できない端末でも動く */ } }
export function wipe() { try { localStorage.removeItem(K); } catch { /* 同上 */ } }
