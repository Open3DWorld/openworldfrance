(()=>{const s=document.querySelector('.jonction');if(!s)return;const st=s.querySelector('.jx-stage'),b=s.querySelector('button');let t=0,raf=0,x0=null,t0=0;
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const set=v=>{t=Math.max(0,Math.min(1,v));s.style.setProperty('--t',t);const on=t>.985;s.classList.toggle('jx-on',on);b.textContent=on?'Les séparer':'Réunir les deux villages'};
const go=to=>{cancelAnimationFrame(raf);if(calm())return set(to);const a=t,start=performance.now();const step=n=>{const k=Math.max(0,Math.min(1,(n-start)/900));set(a+(to-a)*(1-Math.pow(1-k,3)));if(k<1)raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)};
b.onclick=()=>go(t>.985?0:1);
st.onpointerdown=e=>{cancelAnimationFrame(raf);const r=st.getBoundingClientRect();x0=e.clientX;t0=t;st.dataset.side=x0<r.left+r.width/2?1:-1;st.classList.add('jx-drag');st.setPointerCapture(e.pointerId)};
st.onpointermove=e=>{if(x0===null)return;set(t0+st.dataset.side*(e.clientX-x0)/(st.clientWidth*.09))};
st.onpointerup=st.onpointercancel=()=>{if(x0===null)return;x0=null;st.classList.remove('jx-drag');go(t>.5?1:0)};
})();
