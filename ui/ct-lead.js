/* ct-lead.js - 問い合わせフォームの送信と完了の計測を、全ページ同じ形にする(2026-12-24)
   使い方: <form action="https://formspree.io/..." method="POST" data-ct-lead="sales" data-ct-event="sales_lead" data-ct-done="完了の文">
   受け付けられた時だけ GA4 に generate_lead {form, page} を1回送る。data-ct-event は今までの名前(並行で残す)。
   受け付けられなかった時は入力を残したまま、見える位置で知らせて「別の画面で送る」(普通のフォーム送信)を出す。20秒返事が無い時も同じ。この部品が読めない時は、普通のフォーム送信のまま動く。 */
(function(){
  function track(name,p){try{if(typeof gtag==='function')gtag('event',name,Object.assign({transport_type:'beacon'},p));}catch(e){}}
  function src(){try{return new URLSearchParams(location.search).get('src')||'';}catch(e){return '';}}
  function sent(form,extra){
    var p=Object.assign({form:form,page:location.pathname,src:src()},extra||{});
    track('generate_lead',p);return p;
  }
  function note(form){
    var n=form.querySelector('.ct-lead-note');
    if(!n){n=document.createElement('p');n.className='ct-lead-note';n.setAttribute('role','alert');
      n.style.cssText='margin:12px 0 0;font-size:14px;line-height:1.7;font-weight:700;color:inherit';form.appendChild(n);}
    return n;
  }
  // 入力の間違い: ブラウザ任せだと、欄が画面の外や上の帯の下に隠れて「押したのに何も起きない」ように見える。欄を画面の中ほどへ出し、すぐ下に理由を書く(2026-12-26)
  function guide(form){
    var first=null;
    function clear(el){el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');if(el._ctErr){el._ctErr.remove();el._ctErr=null;}}
    form.addEventListener('invalid',function(e){
      e.preventDefault();if(first)return;var el=first=e.target;
      setTimeout(function(){
        first=null;clear(el);
        var v=el.validity,m=document.createElement('span'),at=el.closest('label')||el,box=at.parentNode;
        m.className='ct-lead-err';m.id='ct-lead-err-'+(el.id||el.name);m.setAttribute('role','alert');
        m.textContent=v.valueMissing?(el.type==='checkbox'?'チェックを入れると送れます。':'ここを入れると送れます。'):v.typeMismatch&&el.type==='email'?'メールアドレスの形を確かめてください(例: name@example.com)。':el.validationMessage;
        m.style.cssText='display:block;margin:6px 0 12px;font-size:14px;line-height:1.6;font-weight:700;text-align:left;color:inherit';
        var bs=getComputedStyle(box);if(box!==form&&bs.display==='flex'&&bs.flexDirection.indexOf('row')===0)at=box;
        at.parentNode.insertBefore(m,at.nextSibling);el._ctErr=m;el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby',m.id);
        el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:'instant'});
      },0);
    },true);
    ['input','change'].forEach(function(n){form.addEventListener(n,function(e){if(e.target._ctErr)clear(e.target);});});
  }
  function bind(form){
    guide(form);
    var id=form.dataset.ctLead,btn=form.querySelector('[type=submit]'),label=btn.innerHTML,busy=false;
    form.addEventListener('submit',function(e){
      e.preventDefault();if(busy)return;busy=true;
      btn.disabled=true;btn.textContent='送信中…';note(form).textContent='';
      var ac=window.AbortController?new AbortController():null,timer=ac&&setTimeout(function(){ac.abort();},20000);
      fetch(form.action,{method:'POST',body:new FormData(form),headers:{Accept:'application/json'},signal:ac?ac.signal:undefined})
        .then(function(r){
          clearTimeout(timer);if(!r.ok)throw 0;
          var sel=form.querySelector('select'),kind=form.dataset.ctKind||(sel&&sel.value)||'',p=sent(id,kind?{kind:kind}:{});
          if(form.dataset.ctEvent)track(form.dataset.ctEvent,p);
          var done=form.dataset.ctDoneId&&document.getElementById(form.dataset.ctDoneId);
          if(done){done.classList.add('show');form.style.display='none';btn.disabled=false;btn.innerHTML=label;busy=false;}
          else{done=document.createElement('div');done.style.cssText='padding:32px 8px;text-align:center;font-size:16px;line-height:1.9;font-weight:700';
            done.textContent=form.dataset.ctDone||'送信しました。24時間以内にメールでお返事します。';form.replaceWith(done);}
          done.setAttribute('role','status');done.tabIndex=-1;done.focus({preventScroll:true});
          done.scrollIntoView({block:'center'});
        })
        .catch(function(){
          clearTimeout(timer);
          var n=note(form),b=document.createElement('button');
          n.textContent='送信を確認できませんでした。入力した内容は残っています。もう一度押すか、下のボタンをお試しください。';
          b.type='button';b.textContent='別の画面で送る';
          b.style.cssText='display:block;width:100%;min-height:48px;margin-top:10px;padding:10px 16px;border:1.5px solid currentColor;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer';
          b.addEventListener('click',function(){if(form.reportValidity())HTMLFormElement.prototype.submit.call(form);});
          n.appendChild(b);
          // 送れなかった時だけ、直接の連絡先を出す(2026-12-24 UU の OK)
          var m=document.createElement('span'),a=document.createElement('a');
          m.style.cssText='display:block;margin-top:10px;font-weight:400';a.href='mailto:opcl6477@gmail.com';a.textContent='opcl6477@gmail.com';
          a.style.cssText='display:inline-block;padding:10px 0;color:inherit;text-decoration:underline;overflow-wrap:anywhere';
          m.appendChild(document.createTextNode('それでも送れない時は、このアドレスへ直接メールをください: '));m.appendChild(a);n.appendChild(m);
          btn.disabled=false;btn.innerHTML=label;busy=false;
          n.scrollIntoView({block:'center'});
        });
    });
  }
  // 無料診断の結果から来た人だけ: 診断の答えを、見える形で相談に付ける(外せる)。URL には載せず sessionStorage で受け取る(2026-12-24)
  function carry(form){
    var t='';try{t=sessionStorage.getItem('ct_shindan')||'';}catch(e){}
    if(!t||src().indexOf('shindan-lv')!==0||form.dataset.ctLead==='shindan')return;
    var l=document.createElement('label'),c=document.createElement('input'),s=document.createElement('span');
    l.className='ct-lead-carry';l.style.cssText='display:flex;gap:10px;align-items:flex-start;margin:14px 0;padding:10px 0;min-height:44px;font-size:13px;line-height:1.7;font-weight:400;text-align:left;color:inherit;cursor:pointer';
    c.type='checkbox';c.checked=true;c.name='診断の答え';c.value=t;c.style.cssText='width:20px;height:20px;margin:2px 0 0;flex:none';
    s.textContent='診断の答えも一緒に送る: '+t;s.style.cssText='min-width:0;overflow-wrap:anywhere';
    l.appendChild(c);l.appendChild(s);var b=form.querySelector('[type=submit]');b.parentNode.insertBefore(l,b);
  }
  window.CTLead={sent:sent};
  function init(){document.querySelectorAll('form[data-ct-lead]').forEach(function(f){bind(f);carry(f);});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
