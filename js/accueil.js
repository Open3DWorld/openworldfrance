(()=>{const C=document.createElement('div');C.className='dc';
C.innerHTML='<p><b>11</b> villes ont commencé. <br>Il en reste <em>34 958</em>.</p><div class="hex" aria-hidden="true">'+Array.from({length:18},(_,k)=>'<i'+(k<2?' class="on"':k===2?' class="next"':'')+'></i>').join('')+'</div><div class="try"></div>';
for(const [v,code] of [["Sète", "34301"], ["Nîmes", "30189"], ["Annecy", "74010"], ["Bayonne", "64102"]]){const b=document.createElement('button');b.type='button';const i=new Image();i.src='a/blason-'+code+'.webp';i.alt='';const s=document.createElement('span');s.textContent=v+' ?';b.append(i,s);
b.onclick=()=>{const q=document.querySelector('#q');q.value=v;document.querySelector('#search').requestSubmit()};C.querySelector('.try').append(b)}
document.querySelector('#hero').append(C)})()
