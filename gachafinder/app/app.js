/* アプリの販促の頁の見せ場2つ(2026-12-24)。①歩いて回る=アプリの Walk.swift と同じ計算 ②新作のガチャ。データは頁の中と demo.json だけ(外へ何も送らない・計測は回数だけ) */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); };
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function ev(name, o) { if (window.gtag) { o = o || {}; o.transport_type = "beacon"; gtag("event", name, o); } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---- 歩いて回る ---- */
  var areas = JSON.parse($("demo-first").textContent), area = 0, mins = 60, only = null, W = 640, H = 480;
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function minutes(m) { return Math.max(1, Math.ceil(m * 1.3 / 80)); }
  function plan(list, limit) {
    var o = { x: 0, y: 0 }, left = limit * 80 / 1.3, spots = [];
    list.forEach(function (s) {
      if (dist(o, s) > left) return;
      var hit = spots.filter(function (p) { return dist(p[0], s) < 30; })[0];
      if (hit) hit.push(s); else spots.push([s]);
    });
    var at = o, path = [], why = "";
    while (spots.length) {
      if (path.length >= 10) { why = "cap"; break; }
      var i = 0; spots.forEach(function (p, k) { if (dist(at, p[0]) < dist(at, spots[i][0])) i = k; });
      var d = dist(at, spots[i][0]); if (d > 1500) { why = "far"; break; } if (d > left) { why = "time"; break; }
      left -= d; at = spots[i][0]; path.push(spots.splice(i, 1)[0]);
    }
    var len = function (p) { var a = o, t = 0; p.forEach(function (s) { t += dist(a, s[0]); a = s[0]; }); return t; };
    var better = path.length > 2;
    while (better) {
      better = false;
      for (var a = 0; a < path.length; a++) for (var b = a + 1; b < path.length; b++) {
        var q = path.slice(0, a).concat(path.slice(a, b + 1).reverse(), path.slice(b + 1));
        if (len(q) < len(path) - 1) { path = q; better = true; }
      }
    }
    return { stops: path, m: len(path), why: why };
  }
  function draw() {
    var A = areas[area], open = A.s.filter(function (s) { var o = window.GF && GF.openText(s.h); return o && o.open; });
    // 初めは営業中だけ。深夜などで3か所に足りない時は、閉まっている店も入れて見せる。押した後は押した通り
    var use = only === null ? plan(open, mins).stops.length >= 3 : only;
    $("only").setAttribute("aria-pressed", use ? "true" : "false");
    var r = plan(use ? open : A.s, mins), pts = [{ x: 0, y: 0 }].concat(r.stops.map(function (p) { return p[0]; }));
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var k = Math.min((W - 110) / Math.max(x1 - x0, 260), (H - 110) / Math.max(y1 - y0, 200)), tx = W / 2 - (x0 + x1) / 2 * k, ty = H / 2 - (y0 + y1) / 2 * k;
    var P = pts.map(function (p) { return { x: p.x * k + tx, y: p.y * k + ty }; });
    var name = A.k.replace(/駅$/, ""), w = name.length * 15 + 22;
    for (var n = 0; n < 60; n++) for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {   // 重なる印を少し離す
      var dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, d = Math.hypot(dx, dy) || .01, want = 31;
      if (!i) {   // 駅の札は横に長い→札の四角の外へ、近い方(上下か左右)に出す
        var ox = w / 2 + 18 - Math.abs(dx), oy = 34 - Math.abs(dy);
        if (ox > 0 && oy > 0) { if (oy <= ox) P[j].y += dy < 0 ? -oy : oy; else P[j].x += dx < 0 ? -ox : ox; }
        continue;
      }
      if (d < want) { var u = (want - d) / 2 / d; P[i].x -= dx * u; P[i].y -= dy * u; P[j].x += dx * u; P[j].y += dy * u; }
    }
    var used = {}; r.stops.forEach(function (p) { p.forEach(function (s) { used[s.n] = 1; }); });
    var others = A.s.filter(function (s) { return !used[s.n]; }).map(function (s) { return '<circle class="o" cx="' + (s.x * k + tx).toFixed(1) + '" cy="' + (s.y * k + ty).toFixed(1) + '" r="5"/>'; }).join("");
    $("demo-map").innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(A.k) + "から" + r.stops.length + 'か所を回る順番の地図"><path class="r" transform="matrix(' + k + " 0 0 " + k + " " + tx + " " + ty + ')" d="' + A.r + '"/>' + others +
      '<path class="w" d="M' + P.map(function (p) { return p.x.toFixed(1) + " " + p.y.toFixed(1); }).join("L") + '"/>' +
      '<g class="s" transform="translate(' + P[0].x.toFixed(1) + " " + P[0].y.toFixed(1) + ')"><rect x="' + -w / 2 + '" y="-14" width="' + w + '" height="28" rx="14"/><text>' + esc(name) + "</text></g>" +
      P.slice(1).map(function (p, i) { return '<g class="p" transform="translate(' + p.x.toFixed(1) + " " + p.y.toFixed(1) + ')"><circle r="14"/><text>' + (i + 1) + "</text></g>"; }).join("") + "</svg>";
    var shops = r.stops.reduce(function (t, p) { return t + p.length; }, 0), prev = { x: 0, y: 0 };
    $("demo-sum").textContent = shops ? A.k + "から " + (shops > r.stops.length ? r.stops.length + "か所・" : "") + shops + "店、歩いて約" + minutes(r.m) + "分" : A.k + "からこの時間で回れる店はありません";
    $("demo-why").textContent = [use ? "" : "閉まっている店も含みます。", !shops ? "" : r.why === "far" ? "この先の店は1.5km以上離れているので、ここまでです。" : r.why === "cap" ? "1回で回るのは10か所までです。" : r.why === "time" ? mins + "分に収まる店だけを選んでいます。" : ""].join("");
    $("demo-list").innerHTML = r.stops.map(function (p, i) {
      var s = p[0], leg = minutes(dist(prev, s)), o = window.GF && GF.openText(s.h); prev = s;
      return "<li><i>" + (i + 1) + "</i><div><b>" + esc(s.n) + (p.length > 1 ? " ほか" + (p.length - 1) + "店" : "") + "</b><span>" + (i ? "前の店から" : "駅から") + "約" + leg + "分" + (o ? ' ・ <span class="' + (o.open ? "on" : "") + '">' + esc(o.t) + "</span>" : "") + "</span></div></li>";
    }).join("");
    $("demo-list").scrollTop = 0;
  }
  function press(sel, el) { document.querySelectorAll(sel).forEach(function (b) { b.setAttribute("aria-pressed", b === el ? "true" : "false"); }); }
  var all = null;
  document.querySelectorAll("[data-area]").forEach(function (b) {
    b.addEventListener("click", function () {
      var i = +b.getAttribute("data-area");
      ev("walk_try", { area: b.textContent, minutes: mins });
      all = all || fetch("demo.json").then(function (r) { if (!r.ok) throw 0; return r.json(); });
      all.then(function (j) { areas = j; area = i; press("[data-area]", b); draw(); }).catch(function () { all = null; $("demo-sum").textContent = "読み込めませんでした。もう一度押してください。"; });
    });
  });
  document.querySelectorAll("[data-min]").forEach(function (b) {
    b.addEventListener("click", function () { mins = +b.getAttribute("data-min"); press("[data-min]", b); draw(); ev("walk_try", { area: areas[area].k, minutes: mins }); });
  });
  $("only").addEventListener("click", function () { only = this.getAttribute("aria-pressed") !== "true"; draw(); ev("walk_try", { area: areas[area].k, minutes: mins, open_only: only ? 1 : 0 }); });
  draw();

  /* ---- 回す ---- */
  var toys = JSON.parse($("toys").textContent), btn = $("spin"), box = $("toy"), turn = 0, busy = false, bag = [];
  function next() {   // 全部出るまで同じ物は出ない
    if (!bag.length) { bag = toys.map(function (_, i) { return i; }); for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = bag[i]; bag[i] = bag[j]; bag[j] = t; } }
    return toys[bag.pop()];
  }
  function show(x) {
    var meta = [x.maker, x.price ? x.price + "円" : null, x.kinds ? "全" + x.kinds + "種" : null].filter(Boolean).join(" ・ ");
    box.innerHTML = '<div class="a-toy__c is-in"><img src="' + esc(x.img) + '?_ex=300x300" width="300" height="300" alt=""><div><span class="g-when">' + esc(x.when) + "</span><b>" + esc(x.title) + '</b><span class="g-k">' + esc(meta) +
      '</span><div class="a-toy__b"><a href="' + esc(x.buy) + '" rel="sponsored noopener" data-out="rakuten">全種セットを楽天で見る</a><span class="ct-pr">PR</span></div></div></div>';
    var q = box.getBoundingClientRect(), foot = innerWidth <= 900 ? 84 : 0;   // 下の帯に隠れる時だけ、札が見える所まで送る
    if (q.bottom > innerHeight - foot) box.scrollIntoView({ block: innerWidth <= 900 ? "end" : "nearest", behavior: reduced ? "auto" : "smooth" });
  }
  if (!toys.length) { btn.disabled = true; box.firstElementChild.textContent = "いま写真のある新作がありません。"; }
  btn.addEventListener("click", function () {
    if (busy || !toys.length) return;
    var x = next(), pre = new Image(); pre.src = x.img + "?_ex=300x300"; ev("gacha_spin", { title: x.title });
    if (reduced) { btn.classList.add("is-drop"); show(x); return; }
    busy = true; btn.classList.remove("is-drop"); btn.classList.add("is-spin"); turn += 360;
    btn.querySelector(".m-knob").style.transform = "rotate(" + turn + "deg)";
    setTimeout(function () { btn.classList.remove("is-spin"); btn.classList.add("is-drop"); }, 700);
    setTimeout(function () { show(x); busy = false; }, 1150);
  });

  /* ---- 下の帯: 最初と最後のボタンが見えていない間だけ(スマホ) ---- */
  if ("IntersectionObserver" in window) {
    var vis = {}, bar = $("bar"), io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { vis[e.target.id] = e.isIntersecting; }); bar.hidden = !!(vis["hero-act"] || vis.end);
    });
    io.observe($("hero-act")); io.observe($("end"));
  }
})();
