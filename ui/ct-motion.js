/* ct-motion.js — ClawTech 共通モーション v1 (2026-10-29)
 * GSAP 3.15.0 (cdnjs, Standard No-Charge License) を必要になった時だけ読む。読めなくても画面は完成形で出る。
 * 原則:
 *  - 動きは「処理の進み方」か「注目させたい1点」にだけ付ける。飾りで動かさない
 *  - 解析演出は実際の処理段階に対応させる(処理していないのに「計算中」と見せない)。合計1.6秒以内
 *  - prefers-reduced-motion では全て即時表示
 * 使い方:
 *  <script src="https://clawtechjp.com/ui/ct-motion.js" defer></script>
 *  data-ct-reveal                 → 画面に入ったらフェードアップ(兄弟は自動で時間差)
 *  CT.countUp(el, 1234, {unit})   → 数字のカウントアップ
 *  await CT.steps(listEl, [fn,..])→ 各段階の実処理を順に実行し、完了した行にチェックを付ける
 *  data-ct-count="1918"           → 画面に入ったら 0 から数え上げる(HTML には最終の数字を書く)。後から足した要素は CT.count(root)
 *  data-ct-progress               → 読了バー(.ct-readbar と組む)
 */
(function () {
  var GSAP_URL = "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.15.0/gsap.min.js";
  var GSAP_SRI = "sha384-XmJ9SoHtVOHoQUcKvFAzVXwdkKo1Ie3bhmSoIAkcdsHGaIrVJIkmozyq0FJeb/Ly";  /* 版を上げたら再計算 */
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var gsapReady = null;
  document.documentElement.classList.remove("ct-no-js");
  if (reduced) document.documentElement.classList.add("ct-reduced");

  function loadGsap() {
    if (window.gsap) return Promise.resolve(window.gsap);
    if (gsapReady) return gsapReady;
    gsapReady = new Promise(function (res) {
      var s = document.createElement("script");
      s.src = GSAP_URL; s.async = true; s.crossOrigin = "anonymous"; s.integrity = GSAP_SRI;
      s.onload = function () { res(window.gsap || null); };
      s.onerror = function () { res(null); };
      document.head.appendChild(s);
    });
    return gsapReady;
  }

  function fmt(n, digits) {
    return Number(n).toLocaleString("ja-JP", { maximumFractionDigits: digits || 0, minimumFractionDigits: digits || 0 });
  }

  function countUp(el, to, opt) {
    opt = opt || {};
    var digits = opt.digits || 0, dur = opt.duration || 1.1;
    var set = function (v) { el.textContent = fmt(v, digits); };
    if (reduced) { set(to); return Promise.resolve(); }
    return loadGsap().then(function (g) {
      if (!g) { set(to); return; }
      var o = { v: opt.from || 0 };
      return new Promise(function (res) {
        g.to(o, { v: to, duration: dur, ease: "power3.out", onUpdate: function () { set(o.v); }, onComplete: function () { set(to); res(); } });
      });
    });
  }

  /* 段階表示: 各行 <li> に対応する処理関数を順に実行。最低表示時間 minEach で読める速さを確保(合計上限 1.6s) */
  function steps(listEl, fns, opt) {
    opt = opt || {};
    var items = Array.prototype.slice.call(listEl.querySelectorAll("li"));
    var minEach = reduced ? 0 : Math.min(opt.minEach || 320, 1600 / Math.max(fns.length, 1));
    var results = [];
    var chain = Promise.resolve();
    fns.forEach(function (fn, i) {
      chain = chain.then(function () {
        var li = items[i];
        if (li) li.classList.add("is-active");
        var t0 = performance.now();
        return Promise.resolve(fn(results)).then(function (r) {
          results.push(r);
          var wait = Math.max(0, minEach - (performance.now() - t0));
          return new Promise(function (res) { setTimeout(res, wait); });
        }).then(function () { if (li) { li.classList.remove("is-active"); li.classList.add("is-done"); } });
      });
    });
    return chain.then(function () { return results; });
  }

  function reveal(root) {
    var els = (root || document).querySelectorAll("[data-ct-reveal]");
    if (!els.length) return;
    if (reduced || !("IntersectionObserver" in window)) {
      els.forEach(function (e) { e.style.opacity = 1; e.style.transform = "none"; });
      return;
    }
    loadGsap().then(function (g) {
      var io = new IntersectionObserver(function (entries) {
        var batch = entries.filter(function (en) { return en.isIntersecting; }).map(function (en) { io.unobserve(en.target); return en.target; });
        if (!batch.length) return;
        if (g) g.to(batch, { opacity: 1, y: 0, duration: .7, ease: "power3.out", stagger: .07 });
        else batch.forEach(function (e) { e.style.opacity = 1; e.style.transform = "none"; });
      }, { rootMargin: "0px 0px -8% 0px" });
      els.forEach(function (e) { io.observe(e); });
    });
  }

  /* 04 カウントアップ(属性で呼ぶ): <b data-ct-count="1918">1,918</b> — 画面に入った時に1回。HTML には最終の数字を書いておく(JS なし・reduced でもそのまま)
     GSAP を読まずに requestAnimationFrame で動かす(数字だけのページで 25KB を読まない) */
  function countAttr(root) {
    var els = Array.prototype.slice.call((root || document).querySelectorAll("[data-ct-count]:not([data-ct-counted])"));
    if (!els.length || reduced || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, to = parseFloat(el.getAttribute("data-ct-count")), dg = +(el.getAttribute("data-ct-digits") || 0);
        var dur = +(el.getAttribute("data-ct-dur") || 900), t0 = performance.now();
        if (!isFinite(to)) return;
        /* 数え上げ中に幅が変わると周りがずれる(CLS)。最終の数字の幅で固定してから動かす */
        /* 1行を占める数字(display:block など)は幅が変わらないので、並べ方を変えない(変えると下の行が横へ回り、頁の高さが縮む) */
        if (!el.style.minWidth && getComputedStyle(el).display === "inline") { el.style.display = "inline-block"; el.style.minWidth = el.getBoundingClientRect().width + "px"; }
        el.style.fontVariantNumeric = "tabular-nums";
        (function tick(t) {
          var k = Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt(to * e, dg);
          if (k < 1) requestAnimationFrame(tick); else el.textContent = fmt(to, dg);
        })(t0);
      });
    }, { rootMargin: "0px 0px -10% 0px" });
    els.forEach(function (e) { e.setAttribute("data-ct-counted", ""); io.observe(e); });
  }

  /* 11 読了バー: <div data-ct-progress class="ct-readbar"></div> — 読んだ割合ぶん上端の帯が伸びる(transform だけ) */
  function progress() {
    var bar = document.querySelector("[data-ct-progress]");
    if (!bar) return;
    var on = false;
    var upd = function () {
      on = false;
      var h = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = "scaleX(" + (h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0).toFixed(4) + ")";
    };
    addEventListener("scroll", function () { if (!on) { on = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  window.CT = { loadGsap: loadGsap, countUp: countUp, steps: steps, reveal: reveal, reduced: reduced, fmt: fmt, count: countAttr };
  var boot = function () { reveal(); countAttr(); progress(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
