(() => {
 'use strict';
 const hero=document.getElementById('opening');
 const layer=hero && hero.querySelector('.ewd-keywords');
 if(!layer)return;
 const title=hero.querySelector('h1 > span');
 const items=[...layer.querySelectorAll('.ewd-keyword')];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const parse=s=>{try{return JSON.parse(s||'[]')}catch(_){return []}};
 const own=parse(hero.dataset.priority), other=parse(hero.dataset.general);
 const ctx=document.createElement('canvas').getContext('2d');
 const last=new Map(), usage=new Map();
 let turns=0, visible=true;
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,Math.max(a,b)));

 function layout(){
  const w=hero.clientWidth,h=hero.clientHeight;
  if(!w||!h)return;
  const mobile=matchMedia('(max-width:740px)').matches;
  const hr=hero.getBoundingClientRect(),tr=title.getBoundingClientRect(),cs=getComputedStyle(title);
  const m=new DOMMatrix(cs.transform==='none'?undefined:cs.transform);
  const tw=title.offsetWidth,th=title.offsetHeight;
  const cx=tr.left-hr.left+tr.width/2,cy=tr.top-hr.top+tr.height/2;
  const point=(x,y)=>({x:cx+m.a*x+m.c*y,y:cy+m.b*x+m.d*y});
  ctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  const text=title.textContent.toUpperCase(),ls=parseFloat(cs.letterSpacing)||0;
  const advance=n=>ctx.measureText(text.slice(0,n)).width+ls*n;
  const total=advance(text.length)||tw;
  const letter=n=>advance(n)/total*tw-tw/2;
  const metrics=ctx.measureText('F'),size=parseFloat(cs.fontSize);
  const fa=metrics.fontBoundingBoxAscent||size,fd=metrics.fontBoundingBoxDescent||size*.2;
  const baseline=(th-(fa+fd))/2+fa-th/2;
  const top=baseline-(metrics.actualBoundingBoxAscent||size*.85);
  const bottom=baseline+(metrics.actualBoundingBoxDescent||0);
  const grad=175*Math.PI/180,gx=Math.sin(grad),gy=-Math.cos(grad);
  const gl=Math.abs(w*gx)+Math.abs(h*gy);
  const edge=x=>h/2+(-.1*gl-(x-w/2)*gx)/gy;
  layer.style.clipPath='polygon(0 0,100% 0,100% '+(edge(w)-1)+'px,0 '+(edge(0)-1)+'px)';
  const slope=Math.tan(-5*Math.PI/180);

  items.forEach(el=>{
   const spot=Number(el.dataset.spot),inner=el.firstElementChild;
   el.style.fontSize='';
   let kw=inner.offsetWidth,kh=inner.offsetHeight;
   let x=0,y=0;
   if(spot===0){
    const f=point((letter(0)+letter(1))/2,top);
    x=clamp(f.x,kw/2+4,w-kw/2-4);
    y=f.y+slope*(x-f.x)-kh/2-(mobile?8:12);
   }else if(spot===1){
    const a=point(letter(2),mobile?bottom:top);
    x=a.x+(mobile?0:35);
    y=a.y+slope*(x-a.x)+(mobile?1:-1)*(kh/2+(mobile?9:14));
   }else if(spot===2){
    const right=tr.right-hr.left;
    if(mobile){
     const q=point(tw/2,bottom);
     x=w-kw/2-5;
     y=q.y+slope*((x-kw/2)-q.x)+kh/2+5;
    }else{
     const available=w-right-18;
     if(kw>available){
      el.style.fontSize=Math.max(20,parseFloat(getComputedStyle(el).fontSize)*available/kw)+'px';
      kw=inner.offsetWidth;kh=inner.offsetHeight;
     }
     x=right+kw/2+7;
     y=point(tw/2,(top+bottom)/2).y;
    }
   }else{
    if(mobile){
     x=10+kw/2;
     y=edge(x+kw/2)-kh/2-12;
    }else{
     const start=point(-tw/2,bottom);
     x=Math.max(12+kw/2,start.x-kw/2-18);
     y=Math.min(start.y,edge(x+kw/2)-kh/2-10);
    }
   }
   const tilt=spot===2?0:-5;
   const rad=tilt*Math.PI/180;
   const ey=(Math.abs(Math.sin(rad))*kw+Math.abs(Math.cos(rad))*kh)/2;
   x=clamp(x,kw/2+4,w-kw/2-4);
   y=clamp(y,ey+3,edge(x+kw/2)-ey-3);
   el.style.left=x.toFixed(1)+'px';
   el.style.top=y.toFixed(1)+'px';
   el.style.transform='translate(-50%,-50%) rotate('+tilt+'deg)';

   const scale=mobile?.65:1;
   const starts=[[-8,14],[6,14],[14,10],[-10,14]];
   const ends=[[6,-8],[-6,-8],[12,-6],[-6,-8]];
   for(const [name,v] of [['in',starts[spot]],['out',ends[spot]]]){
    const vx=v[0]*scale,vy=v[1]*scale;
    el.style.setProperty('--kw-'+name+'-x',(vx*Math.cos(rad)+vy*Math.sin(rad)).toFixed(2)+'px');
    el.style.setProperty('--kw-'+name+'-y',(-vx*Math.sin(rad)+vy*Math.cos(rad)).toFixed(2)+'px');
   }
  });
  layer.classList.add('ewd-keywords-ready');
 }

 items.forEach(el=>{
  last.set(el.textContent.trim(),Number(el.dataset.spot));
  el.addEventListener('animationiteration',e=>{
   if(e.target!==el.firstElementChild||reduced.matches)return;
   turns++;
   const spot=Number(el.dataset.spot),current=el.textContent.trim();
   const active=items.filter(i=>i!==el).map(i=>i.textContent.trim());
   const pool=own.length?(turns%4===0?other:own):other;
   for(const list of [pool,own,other]){
    const choices=list.filter(w=>w!==current&&!active.includes(w)&&last.get(w)!==spot);
    choices.sort((a,b)=>(usage.get(a)||0)-(usage.get(b)||0));
    if(choices.length){
     const next=choices[0];
     el.firstElementChild.firstElementChild.textContent=next;
     last.set(next,spot);usage.set(next,turns);
     layout();
     break;
    }
   }
  });
 });

 function pause(){layer.classList.toggle('ewd-keywords-paused',!visible||document.hidden);}
 function sticky(){document.body.classList.toggle('ewd-past-hero',hero.getBoundingClientRect().bottom<innerHeight-20);}
 layout();sticky();
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(layout);
 window.addEventListener('resize',()=>{layout();sticky();});
 window.addEventListener('scroll',sticky,{passive:true});
 if('IntersectionObserver' in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;pause();}).observe(hero);
 document.addEventListener('visibilitychange',pause);
})();
