const v = document.getElementById('v'), b = [...document.querySelectorAll('[data-t]')];
b.forEach(e => e.onclick = () => { v.currentTime = +e.dataset.t + 0.02; v.play(); });
v.ontimeupdate = () => { const c = b.filter(e => +e.dataset.t <= v.currentTime).pop(); b.forEach(e => e === c && v.currentTime > 0 ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current')); };
