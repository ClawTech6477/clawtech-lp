/* ガチャファインダーのサイト: 営業中の表示・近くの売り場(この端末の中だけで計算)・検索・外へのリンクの計測
   競合の実測: data/research/gacha_finder/site_refs/README.md(足した物: いま営業中の数・営業中だけの絞り込み・メーカーで絞る・開店まであと何日・数の棒の伸び・頭の影) */
(function () {
  "use strict";
  var root = document.documentElement; root.classList.remove("ct-no-js");
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EN = root.lang === "en";
  // 英語の頁の文言(訳ではなく、英語の頁で出す文)
  var T = EN ? { h24: "Open 24 hours", open: "Open · until ", closed: "Closed · opens ", locating: "Finding your location…", nogeo: "Location isn't available in this browser. Search by station or area below.",
    geofail: "Couldn't get your location. Search by station or area below.", far: "No listed shops nearby — showing the 10 closest.", near10: "The 10 closest shops (straight-line distance).",
    loadfail: "Couldn't load the shop list. Please try again.", more: function (n) { return n + " more — add a word to narrow down."; }, none: "No match. Try a station or city name.",
    onlyNote: function (n) { return n + " open now (shops with a single daily range only)"; }, left: function (d) { return d > 0 ? "in " + d + " day" + (d > 1 ? "s" : "") : d === 0 ? "opens today" : "open"; },
    at: function (h, m) { return " (as of " + h + ":" + m + " JST)"; }, map: "Open in Maps", page: "Shop page (Japanese)", walk: " min walk" }
    : { h24: "24時間営業", open: "営業中 ", closed: "営業時間外 ", locating: "今いる場所を確かめています…", nogeo: "このブラウザでは今いる場所が使えません。下の欄で地名や駅をさがしてください。",
    geofail: "今いる場所が使えませんでした。下の欄で地名や駅をさがしてください。", far: "近くに載っている売り場がありません(いちばん近い順に10店)。", near10: "今いる場所から近い順に10店(直線の距離)。",
    loadfail: "店の一覧を読めませんでした。時間をおいてもう一度押してください。", more: function (n) { return "ほか " + n + " 店。語を足して絞ってください。"; }, none: "見つかりませんでした。別の書き方(駅名・市区町村)でさがしてください。",
    onlyNote: function (n) { return "営業中 " + n + "店(営業時間が1つの時間で書かれた店だけ)"; }, left: function (d) { return d > 0 ? "あと" + d + "日" : d === 0 ? "今日 開店" : "開店済み"; },
    at: function (h, m) { return "(" + h + ":" + m + " 時点)"; }, map: "地図で開く", page: "店のページ", walk: null };
  var base = (document.querySelector('link[rel="canonical"]') || {}).href || location.href;
  var dataUrl = "https://clawtechjp.com/gachafinder/stores.json";

  // 今の日本時間の分
  function jstMinutes() { var d = new Date(Date.now() + 540 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }   // UTC+9
  // 「10:00～20:00」のように1つの時間だけの店にだけ出す(曜日・祝日で変わる書き方は言い切らない)
  function openText(h) {
    if (!h || /[月火水木金土日祝]|平日|休|変動|季節|\d月/.test(h)) return null;
    if (/^24時間/.test(h)) return { open: true, t: T.h24 };
    var m = h.replace(/[０-９：]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).match(/^(\d{1,2}):(\d{2})\s*[~〜～\-–ー－]\s*(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    var o = +m[1] * 60 + +m[2], c = +m[3] * 60 + +m[4]; if (c <= o) c += 1440;
    var n = jstMinutes(); if (n < o && c > 1440 && n + 1440 < c) n += 1440;
    var hm = function (x) { x %= 1440; return Math.floor(x / 60) + ":" + ("0" + x % 60).slice(-2); };
    return n >= o && n < c ? { open: true, t: EN ? T.open + hm(c) : T.open + hm(c) + "まで" } : { open: false, t: EN ? T.closed + hm(o) : T.closed + hm(o) + "から" };
  }
  function markOpen(scope) {
    (scope || document).querySelectorAll(".g-store[data-h]").forEach(function (li) {
      var s = openText(li.getAttribute("data-h")), el = li.querySelector(".g-open");
      li.classList.toggle("is-open-now", !!(s && s.open));
      if (!s || !el) return; el.textContent = s.t; el.className = "g-open " + (s.open ? "is-open" : "is-closed");
    });
  }
  markOpen();

  // いま営業中の数(営業時間が1つの時間で書かれた店だけを数える)
  var on = document.getElementById("open-now");
  if (on) {
    try {
      var tally = JSON.parse(on.getAttribute("data-hours") || "{}"), n = 0;
      Object.keys(tally).forEach(function (h) { var s = openText(h); if (s && s.open) n += tally[h]; });
      var d = new Date(Date.now() + 540 * 60000), at = document.getElementById("open-at");
      if (at) at.textContent = T.at(d.getUTCHours(), ("0" + d.getUTCMinutes()).slice(-2));
      on.textContent = n.toLocaleString("ja-JP");
      if (window.CT && CT.countUp && !reduced) CT.countUp(on, n);
    } catch (e) { on.textContent = "—"; }
  }

  // 「いま営業中だけ」
  document.querySelectorAll("[data-only-open]").forEach(function (b) {
    var note = b.parentNode.querySelector("[data-only-note]");
    b.addEventListener("click", function () {
      var onx = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", onx ? "true" : "false");
      markOpen(); root.classList.toggle("is-only-open", onx);
      document.querySelectorAll(".g-city").forEach(function (sec) { sec.classList.toggle("is-empty", !sec.querySelector(".g-store.is-open-now")); });
      var shown = document.querySelectorAll("main .g-store.is-open-now").length;
      if (note) note.textContent = onx ? T.onlyNote(shown) : "";
      if (window.gtag) gtag("event", "only_open", { on: onx, transport_type: "beacon" });
    });
  });

  // メーカーで絞る(新作)
  var mk = document.querySelectorAll("[data-maker].g-tog");
  mk.forEach(function (b) {
    b.addEventListener("click", function () {
      var onx = b.getAttribute("aria-pressed") !== "true";
      mk.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      if (onx) b.setAttribute("aria-pressed", "true");
      var m = onx ? b.getAttribute("data-maker") : null;
      document.querySelectorAll(".g-cards .g-card").forEach(function (c) { c.classList.toggle("is-hidden", !!m && c.getAttribute("data-maker") !== m); });
      document.querySelectorAll(".g-month").forEach(function (sec) { sec.classList.toggle("is-hidden", !sec.querySelector(".g-card:not(.is-hidden)")); });
    });
  });

  // 開店まであと何日(日本の日付で数える)
  var today = new Date(Date.now() + 540 * 60000).toISOString().slice(0, 10);
  document.querySelectorAll("[data-open]").forEach(function (c) {
    var el = c.querySelector("[data-left]"); if (!el) return;
    var days = Math.round((Date.parse(c.getAttribute("data-open")) - Date.parse(today)) / 86400000);
    el.textContent = T.left(days);
  });

  // 数の棒: 画面に入ったら伸ばす
  if (!reduced && "IntersectionObserver" in window) {
    root.classList.add("g-anim");
    var bio = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); bio.unobserve(en.target); } }); }, { rootMargin: "0px 0px -10% 0px" });
    document.querySelectorAll(".g-bars").forEach(function (b) { bio.observe(b); });
  }

  // 頭: スクロールしたら影
  var head = document.querySelector(".g-head");
  if (head) { var sc = function () { head.classList.toggle("is-scrolled", scrollY > 8); }; addEventListener("scroll", sc, { passive: true }); sc(); }

  var cache = null;
  var enNames = {};
  if (EN) fetch(dataUrl.replace("stores.json", "en_names.json")).then(function (r) { return r.json(); }).then(function (j) { enNames = j; }).catch(function () {});
  function stores() { return cache ? Promise.resolve(cache) : fetch(dataUrl).then(function (r) { return r.json(); }).then(function (j) { cache = j.items || []; return cache; }); }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var IC_T = '<svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M9 20l-2 2M15 20l2 2M8.5 13h.01M15.5 13h.01"/></svg>';
  var IC_C = '<svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var IC_P = '<svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  var ALIAS = { gashacoco: ["ガシャココ"], "ガチャガチャの森": ["Pon!", "ガチャの森"] };
  function dname(s) {   // 店名にチェーンの名(か別名)が無い時だけ前に付ける(build.py の dname と同じ)
    var n = s.name || "", c = s.chain || "";
    if (!c || /^独立/.test(c) || c === "不明") return n;
    var base = c.replace(/[(（].*?[)）]/g, "").trim(), keys = [base, c].concat(ALIAS[base] || []);
    var inner = /[(（](.*?)[)）]/.exec(c); if (inner) keys.push(inner[1]);
    var flat = n.replace(/[\s\u3000]/g, "").toLowerCase();
    return keys.some(function (k) { return k && flat.indexOf(k.replace(/\s/g, "").toLowerCase()) >= 0; }) ? n : base + " " + n;
  }
  function row(s, dist) {
    var q = s.approx ? s.address : s.lat + "," + s.lng;
    var m = /^(.+?駅)\s*徒歩約(\d+)分/.exec(s.station || "");
    var sen = EN && enNames[s.id] ? enNames[s.id].split(" Station")[0] + " Station" : null;
    var sta = m ? (EN ? '<span class="g-walk">' + IC_T + (sen && /Station/.test(enNames[s.id]) ? esc(sen) + ' <span class="g-k" lang="ja">(' + esc(m[1]) + ")</span>" : '<span lang="ja">' + esc(m[1]) + "</span>") + ' · <b class="ct-num">' + m[2] + "</b>" + T.walk + "</span>"
      : '<span class="g-walk">' + IC_T + esc(m[1]) + ' 徒歩<b class="ct-num">' + m[2] + "</b>分</span>") : (s.station ? '<span class="g-walk">' + IC_T + esc(s.station) + "</span>" : "");
    var ch = s.chain && !/^独立/.test(s.chain) && s.chain !== "不明" ? '<span class="g-chain">' + esc(s.chain) + "</span>" : "";
    return '<li class="g-store" data-h="' + esc(s.hours) + '"><div class="g-store__top"><b>' + esc(dname(s)) + "</b>" + (dist != null ? '<span class="g-dist">' + (dist < 1000 ? Math.round(dist) + "m" : (dist / 1000).toFixed(1) + "km") + "</span>" : "") +
      '<span class="g-open"></span></div><div class="g-store__meta">' + sta + (s.hours ? '<span class="g-hours">' + IC_C + esc(s.hours) + "</span>" : "") + ch + '</div><div class="g-k">' + esc(s.address) +
      '</div><div class="g-links"><a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(q) + '" rel="noopener" data-out="gmap">' + IC_P + T.map + "</a>" + (s.url ? '<a href="' + esc(s.url) + '" rel="noopener nofollow" data-out="chain">' + T.page + '</a>' : "") + "</div></li>";
  }
  function meters(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371000; }

  var btn = document.getElementById("near-btn"), list = document.getElementById("near-list"), note = document.getElementById("near-note");
  if (btn && list) btn.addEventListener("click", function () {
    if (!navigator.geolocation) { note.textContent = T.nogeo; return; }
    btn.disabled = true; note.textContent = T.locating;
    list.innerHTML = [0, 1, 2].map(function () { return '<li class="g-skel ct-skeleton" aria-hidden="true"></li>'; }).join(""); list.hidden = false;
    navigator.geolocation.getCurrentPosition(function (p) {
      stores().then(function (all) {
        var la = p.coords.latitude, lo = p.coords.longitude;
        var near = all.filter(function (s) { return !(s.opens && s.opens > new Date().toISOString().slice(0, 10)); })
          .map(function (s) { return [meters(la, lo, s.lat, s.lng), s]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 10);
        list.innerHTML = near.map(function (x) { return row(x[1], x[0]); }).join(""); list.hidden = false; markOpen(list);
        note.textContent = near.length && near[0][0] > 30000 ? T.far : T.near10;
        btn.disabled = false; if (window.gtag) gtag("event", "near_search", { transport_type: "beacon" });
      }).catch(function () { note.textContent = T.loadfail; btn.disabled = false; });
    }, function () { note.textContent = T.geofail; btn.disabled = false; list.hidden = true; list.innerHTML = ""; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 });
  });

  var qi = document.getElementById("q"), ql = document.getElementById("q-list"), timer;
  function key(s) { return String(s || "").normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }).replace(/[\s・･\-‐_.,、。!?()（）「」#]/g, ""); }
  if (qi && ql) qi.addEventListener("input", function () {
    clearTimeout(timer); var v = qi.value.trim();
    if (v.length < 2) { ql.hidden = true; ql.innerHTML = ""; return; }
    timer = setTimeout(function () {
      stores().then(function (all) {
        var ws = v.split(/\s+/).map(key).filter(Boolean);
        var hit = all.filter(function (s) { var h = key([s.name, s.chain, s.station, s.address, enNames[s.id] || ""].join(" ")); return ws.every(function (w) { return h.indexOf(w) >= 0; }); });
        // 英語は語の頭で当たる物を先に(「Osaka」で Nakanosakae が先頭に来ていた 12/20)
        var raw = v.toLowerCase().split(/\s+/).filter(Boolean);
        var sc = function (s) { var t = " " + (enNames[s.id] || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") + " " + (s.name || "").toLowerCase(); return raw.reduce(function (a, w) { return a + (t.indexOf(" " + w) >= 0 ? 1 : 0); }, 0); };
        if (EN) hit = hit.map(function (s) { return [sc(s), s]; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
        ql.innerHTML = hit.slice(0, 30).map(function (s) { return row(s); }).join("") + (hit.length > 30 ? '<li class="g-k">' + T.more(hit.length - 30) + "</li>" : "") + (hit.length ? "" : '<li class="g-k">' + T.none + "</li>");
        ql.hidden = false; markOpen(ql);
      });
    }, 220);
  });

  // 外へ出るリンク(自社の見回りと分けるため beacon で送る)
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-out],a[data-store]"); if (!a || !window.gtag) return;
    var prog = a.getAttribute("data-out") || "appstore";
    gtag("event", "site_click", { program: prog, place: a.getAttribute("data-store") || "", page: location.pathname, transport_type: "beacon" });
  });
  window.GF = { openText: openText };   // アプリの頁(app/app.js)と同じ営業中の判定を使う
  void base;
})();
