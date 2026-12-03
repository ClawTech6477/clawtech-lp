/* GLP-1 Tracker サイト共通(2026-12-03)。道具は全部ブラウザの中で計算し、入力を外に送らない。
   計測: ストアへのクリック(site_click)と道具を初めて使った時(tool_use)だけ。設定の元は ~/openclaw/scripts/sites/glp1_site/facts.py(薬ごとの決まりは window.GLP1_MEDS で渡る) */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  var fmtS = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  var used = {};
  function track(tool) { if (!used[tool] && window.gtag) { used[tool] = 1; gtag('event', 'tool_use', { tool: tool }); } }
  function parse(v) { if (!v) return null; var p = v.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return isNaN(d) ? null : d; }
  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function add(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function days(a, b) { return Math.round((a - b) / 864e5); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function text(el, s) { if (el) el.textContent = s; }

  /* 上の帯の影・読んだ割合の帯 */
  var head = $('.g-head'), prog = $('.g-prog');
  function onScroll() {
    if (head) head.classList.toggle('is-stuck', window.scrollY > 8);
    if (prog) { var h = document.documentElement.scrollHeight - innerHeight; prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; }
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* 主ボタンの光: 画面に入った時に1回 */
  if (!reduced && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-shine'); io.unobserve(e.target); } }); }, { threshold: .6 });
    $$('.g-store').forEach(function (b) { io.observe(b); });
  }

  /* ストアへのクリック */
  $$('[data-store]').forEach(function (a) {
    a.addEventListener('click', function () { if (window.gtag) gtag('event', 'site_click', { program: 'appstore_glp1', src: a.getAttribute('data-store'), page: location.pathname, transport_type: 'beacon' }); });
  });

  /* 道具1: 次の投与日 */
  (function () {
    var last = $('#ns-last'), every = $('#ns-every'); if (!last) return;
    last.max = iso(new Date());
    function run() {
      var d = parse(last.value), nx = $('#ns-next'), left = $('#ns-left'), list = $('#ns-list'); if (!d) return;
      if (d > today()) { text(nx, '—'); text(left, 'Pick a date that is today or earlier.'); list.hidden = true; return; }
      var step = +every.value, n = add(d, step), k = days(n, today());
      text(nx, fmtS.format(n));
      text(left, k > 0 ? plural(k, 'day') + ' from today' : k === 0 ? 'That is today' : 'That was ' + plural(-k, 'day') + ' ago. Check with your clinician or pharmacist about what to do.');
      list.innerHTML = ''; for (var i = 2; i <= 5; i++) { var li = document.createElement('li'); li.textContent = fmtS.format(add(d, step * i)); list.appendChild(li); }
      list.hidden = false; track('next_shot');
    }
    last.addEventListener('input', run); every.addEventListener('change', run);
  })();

  /* 道具2: 4週間ごとの区切りの日(量は出さない。表と並べて見る) */
  (function () {
    var start = $('#cp-start'); if (!start) return;
    function run() {
      var d = parse(start.value), out = $('#cp-list'), msg = $('#cp-msg'); if (!d) return;
      out.innerHTML = '';
      [1, 5, 9, 13, 17, 21].forEach(function (w) { var li = document.createElement('li'); li.textContent = 'Week ' + w + ' starts ' + fmt.format(add(d, (w - 1) * 7)); out.appendChild(li); });
      text(msg, 'First dose: ' + fmt.format(d)); out.hidden = false; track('checkpoints');
    }
    start.addEventListener('input', run);
  })();

  /* 道具3: 打ち忘れ(添付文書の決まりに日数を当てはめる。日単位なので境目は薬剤師に確かめる案内を出す) */
  (function () {
    var med = $('#md-med'), day = $('#md-day'), M = window.GLP1_MEDS; if (!med || !M) return;
    day.max = iso(new Date());
    function run() {
      var m = M[med.value], d = parse(day.value), big = $('#md-big'), sub = $('#md-sub'), rule = $('#md-rule'); if (!m) return;
      rule.innerHTML = ''; var b = document.createElement('strong'); b.textContent = 'What the ' + m.brand + ' label says: '; rule.appendChild(b); rule.appendChild(document.createTextNode(m.rule + (m.extra ? ' ' + m.extra : '')));
      if (!d) { text(big, '—'); text(sub, 'Pick the day the dose was due.'); return; }
      if (d > today()) { text(big, '—'); text(sub, 'Pick a date that is today or earlier.'); return; }
      var since = days(today(), d);
      if (m.mode === 'daily') {
        /* 添付文書は「最後に打ってから3日超」で数える。飲み忘れた日の前日までは打っていた前提で、最後の投与からの日数 = since + 1 */
        var lastAgo = since + 1;
        text(big, since === 0 ? 'It is still your dose day' : plural(lastAgo, 'day') + ' since your last dose');
        text(sub, since === 0 ? 'Take it at your usual time.' : (lastAgo > m.limit ? 'That is more than ' + m.limit + ' days, counting from the dose you took the day before the one you missed. The label says the prescriber restarts the schedule. Contact your prescriber before your next dose.' : 'Counting from the dose you took the day before the one you missed. Per the label: no extra dose. Take the next one at your usual time.'));
      } else {
        var until = 7 - since;
        text(big, plural(since, 'day') + ' since it was due');
        var s;
        if (since === 0) s = 'It is still your dose day.';
        else if (since >= 7) s = 'A full week or more has passed. Your next weekly dose day has already come. Check with your prescriber or pharmacist.';
        else if (m.mode === 'since_missed') s = since < m.limit ? 'This is inside the label\'s ' + m.limit + '-day window.' : since === m.limit ? 'This is right at the label\'s ' + m.limit + '-day limit. The label counts in hours, so check the exact time with your pharmacist.' : 'This is past the label\'s ' + m.limit + '-day window. Your next regular dose is in ' + plural(until, 'day') + '.';
        else s = until > m.limit ? 'Your next regular dose is ' + plural(until, 'day') + ' away, which is more than the label\'s ' + m.limit + '-day mark.' : until === m.limit ? 'Your next regular dose is ' + plural(until, 'day') + ' away, right at the label\'s ' + m.limit + '-day mark. The label counts in hours, so check the exact time with your pharmacist.' : 'Your next regular dose is ' + plural(until, 'day') + ' away, which is less than the label\'s ' + m.limit + '-day mark.';
        text(sub, s);
      }
      track('missed_dose');
    }
    med.addEventListener('change', run); day.addEventListener('input', run); run();
  })();

  /* 道具4: 体重の変化(%)と単位の換算 */
  (function () {
    var a = $('#wt-start'), b = $('#wt-now'), u = $('#wt-unit'); if (!a) return;
    function run() {
      var s = parseFloat(a.value), n = parseFloat(b.value), big = $('#wt-big'), sub = $('#wt-sub'), ul = $('#wt-list');
      if (!(s > 0) || !(n > 0)) { text(big, '—'); text(sub, 'Enter both weights.'); ul.hidden = true; return; }
      var diff = n - s, pct = diff / s * 100, unit = u.value;
      text(big, (pct > 0 ? '+' : '') + pct.toFixed(1) + '%');
      text(sub, (diff > 0 ? '+' : '') + diff.toFixed(1) + ' ' + unit + ' from your starting weight');
      var kg = unit === 'kg' ? n : n * 0.45359237, lb = kg / 0.45359237, st = Math.floor(lb / 14), rem = lb - st * 14;
      ul.innerHTML = '';
      [['Current weight', kg.toFixed(1) + ' kg = ' + lb.toFixed(1) + ' lb = ' + st + ' st ' + rem.toFixed(1) + ' lb'],
       ['5% below your start', (s * .95).toFixed(1) + ' ' + unit], ['10% below your start', (s * .9).toFixed(1) + ' ' + unit], ['15% below your start', (s * .85).toFixed(1) + ' ' + unit]]
        .forEach(function (r) { var li = document.createElement('li'); li.textContent = r[0] + ': ' + r[1]; ul.appendChild(li); });
      ul.hidden = false; track('weight_pct');
    }
    [a, b].forEach(function (e) { e.addEventListener('input', run); }); u.addEventListener('change', run);
  })();

  /* 道具5: 印刷できる記録表(何週ぶんか・始まりの日を選ぶ。入力は保存しない) */
  (function () {
    var box = $('#pt-sheets'); if (!box) return;
    var weeks = $('#pt-weeks'), start = $('#pt-start'), kind = $('#pt-kind');
    function cell(tag, t) { var e = document.createElement(tag); if (t != null) e.textContent = t; return e; }
    function build() {
      box.innerHTML = ''; var d0 = parse(start.value), n = +weeks.value, daily = kind.value === 'daily';
      for (var w = 0; w < n; w++) {
        var wrap = document.createElement('div'); wrap.className = 'g-sheet g-scroll';
        var t = document.createElement('table'), cap = cell('caption', 'Week ' + (w + 1) + (d0 ? ' · starting ' + fmt.format(add(d0, w * 7)) : '')); t.appendChild(cap);
        var hr = document.createElement('tr'); ['Day', daily ? 'Dose taken (mg)' : 'Shot (mg) and site', 'Weight', 'Side effects (mild / moderate / strong)', 'Notes'].forEach(function (h) { hr.appendChild(cell('th', h)); });
        var th = document.createElement('thead'); th.appendChild(hr); t.appendChild(th); var tb = document.createElement('tbody');
        for (var i = 0; i < 7; i++) {
          var tr = document.createElement('tr'); tr.appendChild(cell('th', d0 ? fmtS.format(add(d0, w * 7 + i)) : 'Day ' + (i + 1)));
          for (var c = 0; c < 4; c++) { var td = document.createElement('td'), inp = document.createElement('input'); inp.type = 'text'; inp.setAttribute('aria-label', 'Week ' + (w + 1) + ' day ' + (i + 1) + ' column ' + (c + 1)); td.appendChild(inp); tr.appendChild(td); }
          tb.appendChild(tr);
        }
        t.appendChild(tb); wrap.appendChild(t); box.appendChild(wrap);
      }
    }
    [weeks, start, kind].forEach(function (e) { e.addEventListener('input', build); e.addEventListener('change', build); });
    var pr = $('#pt-print'); if (pr) pr.addEventListener('click', function () { track('printable'); window.print(); });
    build();
  })();
})();
