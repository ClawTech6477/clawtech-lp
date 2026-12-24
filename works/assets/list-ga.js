// 見本の一覧だけの計測: 開いた数・どの見本を押したか・相談へ進んだか。見本の中の入力は送らない
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());gtag('config','G-RZ1TP2K3N0');
(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=G-RZ1TP2K3N0';document.head.appendChild(s);})();
document.addEventListener('click',function(e){
  var a=e.target.closest('a');if(!a)return;
  if(a.dataset.cta)gtag('event','cta_click',{page:'works',position:a.dataset.cta,cta:'contact',transport_type:'beacon'});
  else if(a.closest('main'))gtag('event','sample_open',{page:'works',sample:a.getAttribute('href').replace(/[./]|html/g,''),transport_type:'beacon'});
});
