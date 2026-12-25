(()=>{const s=document.querySelector('.totemx');if(!s)return;const pins=[...s.querySelectorAll('.tx-pin')],img=s.querySelector('.tx-card img'),b=s.querySelector('.tx-card b'),l=s.querySelector('.tx-card span');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;let cur=0,timer=0,touched=false;
const show=i=>{cur=i;pins.forEach((p,k)=>p.setAttribute('aria-pressed',k===i));const p=pins[i];img.src=p.querySelector('img').getAttribute('src');b.textContent=p.dataset.titre;l.textContent=p.dataset.lieu};
const stop=()=>{clearInterval(timer);timer=0};
pins.forEach((p,i)=>{const pick=()=>{touched=true;stop();show(i)};p.onclick=pick;p.onfocus=pick;p.onpointerenter=e=>e.pointerType==='mouse'&&pick()});
if(!calm&&'IntersectionObserver' in window){s.classList.add('tx-wait');new IntersectionObserver(es=>es.forEach(e=>{if(e.intersectionRatio>=.25){s.classList.remove('tx-wait');s.classList.add('tx-in');if(!timer&&!touched)timer=setInterval(()=>show((cur+1)%pins.length),2600)}else if(!e.isIntersecting)stop()}),{threshold:[0,.25]}).observe(s)}
})();
