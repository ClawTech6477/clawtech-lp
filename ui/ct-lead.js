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
  function bind(form){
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
          btn.disabled=false;btn.innerHTML=label;busy=false;
          n.scrollIntoView({block:'center'});
        });
    });
  }
  window.CTLead={sent:sent};
  function init(){document.querySelectorAll('form[data-ct-lead]').forEach(bind);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
