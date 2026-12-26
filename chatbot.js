/* ============================================================
   藍 AIアシスタント チャットボットウィジェット v1.0
   LP改修時は CHATBOT_KNOWLEDGE だけ更新すれば OK
   ============================================================ */
(function () {
  'use strict';

  /* ─── LP改修時はここを更新 ─────────────────────────── */
  var K = {
    contact_link:   '/#contact',
    diagnosis_link: '/shindan.html',
    demo_link:      '/karute-app/demo/index.html',
    services: {
      homepage: {
        name: 'LP・ホームページ制作',
        price: '¥98,000〜',
        turnaround: '最短7営業日',
        keywords: /hp|ホームページ|web|サイト|コーポレート|landing|lp/i
      },
      app: {
        name: 'アプリ開発',
        price: '¥198,000〜（買い切り）',
        maintenance: '¥9,900/月〜',
        keywords: /アプリ|app|ios|android|スマホ|システム|管理/i
      },
      automation: {
        name: '業務自動化',
        price: '¥98,000〜',
        turnaround: '2〜4週間',
        keywords: /自動|dx|業務|効率|ai|rpa|chatgpt|ワークフロー/i
      },
      seo: {
        name: 'Googleマップ集客(MEO)・SEO記事',
        price: 'MEO ¥20,000/月(口コミ返信つき・縛りなし)／SEO記事の月額サービス ¥29,800〜/月',
        keywords: /seo|meo|検索|上位|集客|google|ランキング/i
      }
    },
    affiliates: {
      accounting: {
        keywords: /会計|経理|freee|弥生|青色申告|確定申告/i,
        msg: '弥生会計・freeeなどのクラウド会計ツールとの連携もご提案できます。お気軽にご相談ください。'
      },
      booking: {
        keywords: /予約|salon|美容|エステ|サロン|クリニック/i,
        msg: '予約管理システムの導入・カスタマイズもお任せください。サロン向けには、カルテと来店記録の画面を「カルテ帖」のデモで触れます（予約の機能は入っていません）。'
      },
      cms: {
        keywords: /wix|wordpress|cms|ブログ|記事|更新/i,
        msg: 'WordPress・CMS構築も対応しています。自分で更新できるサイトをお作りします。'
      },
      sales: {
        keywords: /営業|crm|メール|顧客管理|リスト/i,
        msg: '営業自動化・CRM連携のご相談は無料DX診断から承っています。'
      }
    },
    faqs: [
      { q: /期間|納期|いつ|どのくら/i,   a: 'LPは最短7営業日、業務自動化は2〜4週間、アプリは4〜8週間が目安です。詳しくは無料相談でお聞かせください。' },
      { q: /保守|アフター|修正|更新/i,    a: '納品後の保守・修正対応も月額¥9,900〜で承っています。長期的にサポートいたします。' },
      { q: /実績|事例|どんな|過去/i,      a: 'お見せできるのは自社で作った物です。カルテ帖（デモを触れます）、App Storeで公開中のGLP-1トラッカー、業務システムの見本5つ（clawtechjp.com/works/）です。' },
      { q: /支払|決済|分割|請求/i,        a: 'お支払いは銀行振込です。ほかの方法をご希望の場合はご相談ください。' },
      { q: /相談|無料|聞きた|話した/i,    a: '無料相談は24時間受け付けています。お気軽にどうぞ！' }
    ]
  };
  /* ──────────────────────────────────────────────────── */

  var fab, widget, body, backbar, input, sendBtn;
  var isOpen = false;
  var leadState = null;   // null=通常モード、それ以外は{data:{...}}(ミニフォームで収集中の値)
  var lastFreeText = '';  // 直近のユーザー自由入力(自然発語)。リード送信時にmessage欄へ引き継ぐ

  /* ─── チャット内完結の問い合わせフロー(ミニフォーム版) ───
     2026-08-15 UU指摘: 1問1答は「だるい」、2項目ずつ記載→次へ次へで進める方が良い。
     既存の問い合わせフォーム(index.html #contactForm)と同じ項目・同じFormspree
     エンドポイントへ、ページ遷移せずチャット内のミニフォームで完結させる。
     自由入力(自然発語)で既に読み取れているサービス種別等はcontextとして
     引き継ぎ、同じ質問を二度させない */
  var LEAD_STEPS = [
    { key: 'step1', fields: [
      { name: 'name',    label: 'お名前',      type: 'text',  required: true, placeholder: '山田 太郎' },
      { name: 'company', label: '会社名・屋号（任意）', type: 'text', required: false, placeholder: '株式会社〇〇' }
    ]},
    { key: 'step2', fields: [
      { name: 'email', label: 'メールアドレス', type: 'email', required: true, placeholder: 'example@email.com' },
      { name: 'hope',  label: 'ご希望の対応', type: 'chips', required: true,
        options: ['まず資料だけ欲しい', '無料DX診断の詳細レポート希望', '無料相談したい（オンラインOK）'] }
    ]},
    { key: 'step3', fields: [
      { name: 'service', label: 'ご相談内容（任意）', type: 'chips', required: false,
        options: ['LP・ホームページ制作', 'MEO対策', '業務自動化', 'iOS・Androidアプリ', 'SEO記事の月額サービス', 'LP改善の月額サービス', '営業リストと電話営業の準備', 'その他'] },
      { name: 'budget', label: 'ご予算感（任意）', type: 'chips', required: false,
        options: ['未定', '〜5万', '〜15万', '〜50万', '50万〜', '月額顧問希望'] }
    ]}
  ];

  function startLeadFlow(context) {
    context = context || {};
    leadState = { data: {}, message: lastFreeText || '' };
    if (context.service) leadState.data.service = context.service;
    if (context.hope) leadState.data.hope = context.hope;
    typing(500, function () {
      appendMsg('bot', 'かしこまりました！<br>下の項目にご記入のうえ「次へ」をお願いします。');
      runLeadStep(0);
    });
  }

  function runLeadStep(stepIndex) {
    if (stepIndex >= LEAD_STEPS.length) { submitLead(); return; }
    var step = LEAD_STEPS[stepIndex];
    // 既に自由入力等からわかっている項目(chips型のみ、事前選択済みとして)は
    // その値を含めてスキップ判定。ただしrequired項目は必ず表示して確認させる
    var fieldsToShow = step.fields.filter(function (f) {
      return f.required || !leadState.data[f.name];
    });
    if (fieldsToShow.length === 0) { runLeadStep(stepIndex + 1); return; }
    appendMiniForm(fieldsToShow, leadState.data, function (values) {
      Object.keys(values).forEach(function (k) { leadState.data[k] = values[k]; });
      runLeadStep(stepIndex + 1);
    });
  }

  function appendMiniForm(fields, presetData, onNext) {
    var wrap = el('div', 'cb-msg bot');
    var card = el('div', 'cb-miniform');
    var getters = {};

    fields.forEach(function (f) {
      var group = el('div', 'cb-mf-group');
      var label = el('label', 'cb-mf-label', f.label + (f.required ? '<span class="cb-mf-req">*</span>' : ''));
      group.appendChild(label);

      if (f.type === 'chips') {
        var chipRow = el('div', 'cb-mf-chips');
        var selected = presetData[f.name] || null;
        f.options.forEach(function (opt) {
          var b = el('button', 'cb-mf-chip' + (opt === selected ? ' active' : ''), opt);
          b.type = 'button';
          b.addEventListener('click', function () {
            Array.prototype.forEach.call(chipRow.querySelectorAll('.cb-mf-chip'), function (c) { c.classList.remove('active'); });
            b.classList.add('active');
            selected = opt;
            checkReady();
          });
          chipRow.appendChild(b);
        });
        group.appendChild(chipRow);
        getters[f.name] = function () { return selected; };
      } else {
        var inp = document.createElement('input');
        inp.type = f.type || 'text';
        inp.className = 'cb-mf-input';
        inp.placeholder = f.placeholder || '';
        inp.addEventListener('input', checkReady);
        group.appendChild(inp);
        getters[f.name] = function () { return inp.value.trim(); };
      }
      card.appendChild(group);
    });

    var nextBtn = el('button', 'cb-mf-next', '次へ →');
    nextBtn.type = 'button';
    nextBtn.disabled = !fields.every(function (f) { return !f.required; });
    card.appendChild(nextBtn);

    function checkReady() {
      var ok = fields.every(function (f) {
        if (!f.required) return true;
        var v = getters[f.name]();
        if (f.type === 'email') return v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
        return !!v;
      });
      nextBtn.disabled = !ok;
    }
    checkReady();

    nextBtn.addEventListener('click', function () {
      var values = {};
      fields.forEach(function (f) { values[f.name] = getters[f.name](); });
      Array.prototype.forEach.call(card.querySelectorAll('input,button'), function (el2) { el2.disabled = true; });
      nextBtn.textContent = '✓ 送信しました';
      onNext(values);
    });

    wrap.appendChild(card);
    body.appendChild(wrap);
    scrollBottom();
    return wrap;
  }

  function submitLead() {
    typing(700, function () {
      var d = leadState.data;
      var body = new URLSearchParams();
      body.append('_subject', '【LP制作】お問い合わせ（チャット経由）');
      body.append('name', d.name || '');
      if (d.company) body.append('company', d.company);
      body.append('email', d.email || '');
      body.append('hope', d.hope || '無料相談したい');
      if (d.service) body.append('service', d.service);
      if (d.budget) body.append('予算感', d.budget);
      if (leadState.message) body.append('message', leadState.message);
      body.append('流入元', 'チャットボット（藍）');

      fetch('https://formspree.io/f/xpqjbyya', {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString()
      }).then(function (res) {
        if (res.ok) {
          appendMsg('bot', 'ありがとうございます、' + (d.name || 'お客') + '様！<br>24時間以内に担当よりご連絡いたします。');
        } else {
          throw new Error('send failed');
        }
      }).catch(function () {
        appendMsg('bot', '送信がうまくいきませんでした。お手数ですが、下記フォームからも送信いただけます。');
        appendCTAs([{ label: '📞 フォームから送信する', href: K.contact_link }]);
      }).finally(function () {
        leadState = null;
        appendRestartLink();
      });
    });
  }

  function now() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }

  function scrollBottom() {
    setTimeout(function () { body.scrollTop = body.scrollHeight; }, 60);
  }

  function appendMsg(role, text) {
    var wrap = el('div', 'cb-msg ' + role);
    var bubble = document.createElement('div');
    bubble.className = 'cb-bubble';
    if (role === 'bot') {
      bubble.innerHTML = text; // hardcoded trusted strings only
    } else {
      bubble.textContent = text; // user input — never innerHTML
    }
    var time = document.createElement('div');
    time.className = 'cb-time';
    time.textContent = now();
    wrap.appendChild(bubble);
    wrap.appendChild(time);
    body.appendChild(wrap);
    scrollBottom();
    return wrap;
  }

  function appendChips(items, onClick) {
    var row = el('div', 'cb-chips');
    items.forEach(function (item) {
      var c = el('button', 'cb-chip', item.label);
      c.addEventListener('click', function () { onClick(item); });
      row.appendChild(c);
    });
    body.appendChild(row);
    scrollBottom();
    return row;
  }

  function appendCTAs(items) {
    var row = el('div', 'cb-ctas');
    items.forEach(function (item) {
      var b = el('button', 'cb-cta' + (item.big ? ' big' : '') + (item.ghost ? ' ghost' : ''), item.label);
      b.addEventListener('click', function () {
        if (item.href) window.open(item.href, item.blank ? '_blank' : '_self');
        if (item.fn) item.fn();
      });
      row.appendChild(b);
    });
    body.appendChild(row);
    scrollBottom();
    return row;
  }

  function appendRestartLink() {
    var btn = el('button', 'cb-restart', '↩ 最初に戻る');
    btn.addEventListener('click', welcome);
    body.appendChild(btn);
    scrollBottom();
  }

  function showBackbar(show) {
    backbar.style.display = show ? '' : 'none';
  }

  function typing(ms, cb) {
    var t = el('div', 'cb-msg bot');
    var dots = el('div', 'cb-typing');
    dots.innerHTML = '<i></i><i></i><i></i>';
    t.appendChild(dots);
    body.appendChild(t);
    scrollBottom();
    setTimeout(function () {
      body.removeChild(t);
      cb();
    }, ms);
  }

  /* ─── ウェルカム ─── */
  function welcome() {
    body.innerHTML = '';
    showBackbar(false);
    leadState = null;
    typing(600, function () {
      appendMsg('bot', 'こんにちは！\n<strong>藍</strong>です 😊<br>ClawTechのAIアシスタントです。\n\nご用件をお選びいただくか、\nお気軽に話しかけてください！');
      appendChips([
        { label: '💻 HP・サイト制作',   flow: 'homepage' },
        { label: '📱 アプリ開発',        flow: 'app' },
        { label: '🤖 AI・業務自動化',   flow: 'automation' },
        { label: '🔍 SEO / MEO対策',    flow: 'seo' },
        { label: '💰 料金を知りたい',    flow: 'pricing' },
        { label: '📋 無料DX診断',        flow: 'diagnosis' }
      ], function (item) {
        handleChip(item);
      });
    });
  }

  /* ─── チップ選択 ─── */
  function handleChip(item) {
    appendMsg('user', item.label);
    showBackbar(true);
    switch (item.flow) {
      case 'homepage':   flowService('homepage'); break;
      case 'app':        flowService('app');      break;
      case 'automation': flowAutomation();        break;
      case 'seo':        flowService('seo');      break;
      case 'pricing':    flowPricing();           break;
      case 'diagnosis':  flowDiagnosis();         break;
      default:           flowDefault();           break;
    }
  }

  /* ─── サービスフロー（汎用） ─── */
  function flowService(key) {
    var s = K.services[key];
    typing(700, function () {
      var priceInfo = s.price ? '\n💴 費用: ' + s.price : '';
      var turnInfo  = s.turnaround ? '\n⏱ 納期: ' + s.turnaround : '';
      var maintInfo = s.maintenance ? '\n🛠 保守: ' + s.maintenance : '';
      appendMsg('bot', '<strong>' + s.name + '</strong>' + priceInfo + turnInfo + maintInfo + '\n\n詳しくご相談しますか？');
      appendCTAs([
        { label: '📞 無料相談する', big: true, fn: function () { startLeadFlow({ service: s.name }); } },
        { label: '📋 DX診断（30秒）', ghost: true, href: K.diagnosis_link, blank: true }
      ]);
      appendRestartLink();
    });
  }

  /* ─── 自動化フロー ─── */
  function flowAutomation() {
    typing(700, function () {
      appendMsg('bot', 'AI・業務自動化のご検討ですね！\nどんなお悩みが近いですか？');
      appendChips([
        { label: '⏰ 繰り返し作業を自動化したい', sub: 'auto_repeat' },
        { label: '📊 データ集計・レポートを自動化',  sub: 'auto_data' },
        { label: '💬 チャットbot・AI導入',            sub: 'auto_chat' },
        { label: '🔗 ツール間の連携',                 sub: 'auto_integrate' }
      ], function (item) {
        appendMsg('user', item.label);
        typing(600, function () {
          appendMsg('bot', 'ご状況わかりました！\n具体的な課題を無料相談でお聞きすると、最適な自動化プランをご提案できます。');
          appendCTAs([
            { label: '📞 無料相談する（24h返信）', big: true, fn: function () { startLeadFlow({ service: 'AI・業務自動化' }); } },
            { label: '📋 DX診断で課題を整理', ghost: true, href: K.diagnosis_link, blank: true }
          ]);
          appendRestartLink();
        });
      });
    });
  }

  /* ─── 料金フロー ─── */
  function flowPricing() {
    typing(700, function () {
      appendMsg('bot',
        '💴 <strong>料金の目安</strong>\n\n' +
        '• LP・HP: ¥98,000〜\n' +
        '• アプリ開発: ¥198,000〜（買い切り）\n' +
        '• 業務自動化: ¥98,000〜\n' +
        '• MEO: ¥20,000/月（口コミ返信つき・縛りなし）\n' +
        '• 営業リストと電話営業の準備: ¥33,000（50社・税込）\n' +
        '• SEO記事の月額サービス: ¥29,800〜/月\n' +
        '• LP改善の月額サービス: ¥49,800〜/月\n\n' +
        '規模や機能によって変わります。\n無料相談でお気軽にお聞きください！'
      );
      appendCTAs([
        { label: '📞 無料相談する', big: true, fn: function () { startLeadFlow({}); } },
        { label: '📋 DX診断（30秒）', ghost: true, href: K.diagnosis_link, blank: true }
      ]);
      appendRestartLink();
    });
  }

  /* ─── DX診断フロー ─── */
  function flowDiagnosis() {
    typing(500, function () {
      appendMsg('bot', '無料DX診断は30秒で完了します！\n現状の課題からベストな施策をご提案します。');
      appendCTAs([
        { label: '📋 DX診断を受ける（無料）', big: true, href: K.diagnosis_link, blank: true }
      ]);
      appendRestartLink();
    });
  }

  /* ─── デフォルトフロー（問い合わせへ） ─── */
  function flowDefault() {
    typing(500, function () {
      appendMsg('bot', 'ありがとうございます！\n詳しくは無料相談でお聞かせください。\n24時間以内にご返信します。');
      appendCTAs([
        { label: '📞 無料相談する', big: true, fn: function () { startLeadFlow({}); } },
        { label: '📋 DX診断（30秒）', ghost: true, href: K.diagnosis_link, blank: true }
      ]);
      appendRestartLink();
    });
  }

  /* ─── 自由文入力のインテント判定 ─── */
  function handleFreeText(text) {
    appendMsg('user', text);
    showBackbar(true);
    lastFreeText = text; // 自然発語を記憶し、後でリード送信時のmessage欄に引き継ぐ

    var t = text;

    /* 1. FAQ先行マッチ */
    for (var i = 0; i < K.faqs.length; i++) {
      if (K.faqs[i].q.test(t)) {
        var ans = K.faqs[i].a;
        typing(600, function (a) { return function () {
          appendMsg('bot', a);
          appendCTAs([
            { label: '📞 無料相談する', fn: function () { startLeadFlow({}); } },
            { label: '📋 DX診断', ghost: true, href: K.diagnosis_link, blank: true }
          ]);
          appendRestartLink();
        }; }(ans));
        return;
      }
    }

    /* 2. サービスキーワード */
    if (K.services.homepage.keywords.test(t)) { flowService('homepage'); return; }
    if (K.services.app.keywords.test(t))      { flowService('app');      return; }
    if (K.services.automation.keywords.test(t)) { flowAutomation();       return; }
    if (K.services.seo.keywords.test(t))      { flowService('seo');      return; }

    /* 3. アフィリエイト系キーワード */
    var affKeys = Object.keys(K.affiliates);
    for (var j = 0; j < affKeys.length; j++) {
      var aff = K.affiliates[affKeys[j]];
      if (aff.keywords.test(t)) {
        var msg = aff.msg;
        typing(600, function (m) { return function () {
          appendMsg('bot', m);
          appendCTAs([{ label: '📞 詳しく相談する', big: true, fn: function () { startLeadFlow({}); } }]);
          appendRestartLink();
        }; }(msg));
        return;
      }
    }

    /* 4. 料金キーワード */
    if (/料金|値段|いくら|費用|price|cost/i.test(t)) { flowPricing(); return; }

    /* 5. デフォルト */
    flowDefault();
  }

  /* ─── 送信処理 ─── */
  function sendUserText() {
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    input.style.height = '';
    handleFreeText(text);
  }

  /* ─── 開閉 ─── */
  function openChat() {
    fab.classList.add('cb-hidden');
    widget.classList.add('cb-open');
    isOpen = true;
    input.focus();
  }

  function closeChat() {
    widget.classList.remove('cb-open');
    fab.classList.remove('cb-hidden');
    isOpen = false;
  }

  /* ─── 初期化 ─── */
  function init() {
    fab     = document.getElementById('cbFab');
    widget  = document.getElementById('cbWidget');
    body    = document.getElementById('cbBody');
    backbar = document.getElementById('cbBackbar');
    input   = document.getElementById('cbInput');
    sendBtn = document.getElementById('cbSend');

    if (!fab) return;

    fab.addEventListener('click', openChat);
    document.getElementById('cbMin').addEventListener('click', closeChat);
    document.getElementById('cbBackbarBtn').addEventListener('click', welcome);

    sendBtn.addEventListener('click', sendUserText);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendUserText();
      }
    });
    input.addEventListener('input', function () {
      this.style.height = '';
      this.style.height = Math.min(this.scrollHeight, 96) + 'px';
    });

    /* FABを表示してウェルカムメッセージを準備 */
    fab.classList.remove('cb-hidden');
    welcome();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
