/* ガチャファインダーのサイト: 営業中の表示・近くの売り場(この端末の中だけで計算)・検索・外へのリンクの計測 */
(function () {
  "use strict";
  var root = document.documentElement; root.classList.remove("ct-no-js");
  var base = (document.querySelector('link[rel="canonical"]') || {}).href || location.href;
  var dataUrl = "https://clawtechjp.com/gachafinder/stores.json";

  // 今の日本時間の分
  function jstMinutes() { var d = new Date(Date.now() + 540 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }   // UTC+9
  // 「10:00～20:00」のように1つの時間だけの店にだけ出す(曜日・祝日で変わる書き方は言い切らない)
  function openText(h) {
    if (!h || /[月火水木金土日祝]|平日|休|変動|季節|\d月/.test(h)) return null;
    if (/^24時間/.test(h)) return { open: true, t: "24時間営業" };
    var m = h.replace(/[０-９：]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).match(/^(\d{1,2}):(\d{2})\s*[~〜～\-–ー－]\s*(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    var o = +m[1] * 60 + +m[2], c = +m[3] * 60 + +m[4]; if (c <= o) c += 1440;
    var n = jstMinutes(); if (n < o && c > 1440 && n + 1440 < c) n += 1440;
    var hm = function (x) { x %= 1440; return Math.floor(x / 60) + ":" + ("0" + x % 60).slice(-2); };
    return n >= o && n < c ? { open: true, t: "営業中 " + hm(c) + "まで" } : { open: false, t: "営業時間外 " + hm(o) + "から" };
  }
  function markOpen(scope) {
    (scope || document).querySelectorAll(".g-store[data-h]").forEach(function (li) {
      var s = openText(li.getAttribute("data-h")), el = li.querySelector(".g-open");
      if (!s || !el) return; el.textContent = s.t; el.className = "g-open " + (s.open ? "is-open" : "is-closed");
    });
  }
  markOpen();

  var cache = null;
  function stores() { return cache ? Promise.resolve(cache) : fetch(dataUrl).then(function (r) { return r.json(); }).then(function (j) { cache = j.items || []; return cache; }); }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function row(s, dist) {
    var q = s.approx ? s.address : s.lat + "," + s.lng;
    return '<li class="g-store" data-h="' + esc(s.hours) + '"><div class="g-store__top"><b>' + esc(s.name) + "</b>" + (dist != null ? '<span class="g-dist">' + (dist < 1000 ? Math.round(dist) + "m" : (dist / 1000).toFixed(1) + "km") + "</span>" : "") +
      '<span class="g-open"></span></div><div class="g-k">' + esc(s.address) + '</div><div class="g-k">' + esc(s.station) + (s.station && s.hours ? " ・ " : "") + esc(s.hours) +
      '</div><div class="g-links"><a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(q) + '" rel="noopener" data-out="gmap">地図で開く</a>' + (s.url ? '<a href="' + esc(s.url) + '" rel="noopener nofollow" data-out="chain">店のページ</a>' : "") + "</div></li>";
  }
  function meters(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371000; }

  var btn = document.getElementById("near-btn"), list = document.getElementById("near-list"), note = document.getElementById("near-note");
  if (btn && list) btn.addEventListener("click", function () {
    if (!navigator.geolocation) { note.textContent = "このブラウザでは今いる場所が使えません。下の欄で地名や駅をさがしてください。"; return; }
    btn.disabled = true; note.textContent = "今いる場所を確かめています…";
    navigator.geolocation.getCurrentPosition(function (p) {
      stores().then(function (all) {
        var la = p.coords.latitude, lo = p.coords.longitude;
        var near = all.filter(function (s) { return !(s.opens && s.opens > new Date().toISOString().slice(0, 10)); })
          .map(function (s) { return [meters(la, lo, s.lat, s.lng), s]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 10);
        list.innerHTML = near.map(function (x) { return row(x[1], x[0]); }).join(""); list.hidden = false; markOpen(list);
        note.textContent = near.length && near[0][0] > 30000 ? "近くに載っている売り場がありません(いちばん近い順に10店)。" : "今いる場所から近い順に10店(直線の距離)。";
        btn.disabled = false; if (window.gtag) gtag("event", "near_search", { transport_type: "beacon" });
      }).catch(function () { note.textContent = "店の一覧を読めませんでした。時間をおいてもう一度押してください。"; btn.disabled = false; });
    }, function () { note.textContent = "今いる場所が使えませんでした。下の欄で地名や駅をさがしてください。"; btn.disabled = false; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 });
  });

  var qi = document.getElementById("q"), ql = document.getElementById("q-list"), timer;
  function key(s) { return String(s || "").normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }).replace(/[\s・･\-‐_.,、。!?()（）「」#]/g, ""); }
  if (qi && ql) qi.addEventListener("input", function () {
    clearTimeout(timer); var v = qi.value.trim();
    if (v.length < 2) { ql.hidden = true; ql.innerHTML = ""; return; }
    timer = setTimeout(function () {
      stores().then(function (all) {
        var ws = v.split(/\s+/).map(key).filter(Boolean);
        var hit = all.filter(function (s) { var h = key([s.name, s.chain, s.station, s.address].join(" ")); return ws.every(function (w) { return h.indexOf(w) >= 0; }); });
        ql.innerHTML = hit.slice(0, 30).map(function (s) { return row(s); }).join("") + (hit.length > 30 ? '<li class="g-k">ほか ' + (hit.length - 30) + " 店。語を足して絞ってください。</li>" : "") + (hit.length ? "" : '<li class="g-k">見つかりませんでした。別の書き方(駅名・市区町村)でさがしてください。</li>');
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
  void base;
})();
