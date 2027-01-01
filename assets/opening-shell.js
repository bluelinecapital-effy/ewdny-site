(function(){
 'use strict';
 var root=document.querySelector('.open-shell');
 if(!root)return;
 var layer=root.querySelector('.os-bubbles');
 var headline=root.querySelector('h1 span');
 var bubbles=[].slice.call(root.querySelectorAll('.os-bubble'));
 var priority=[],general=[];
 try{priority=JSON.parse(root.dataset.priority||'[]');general=JSON.parse(root.dataset.general||'[]');}catch(_){}
 var media=window.matchMedia('(prefers-reduced-motion: reduce)');
 var visible=true,turns=0,lastSize='',geometry=null;
 var usage={};
 var CYCLE=12,VISIBLE=5.4;

 // Four zones alternate between two bubbles. Each zone holds at most one visible bubble.
 var desktop=[
  [
   {x:.085,y:.23,angle:-28,drift:[-13,-9]},
   {x:.09,y:.23,angle:0,drift:[15,0]}
  ],
  [
   {x:.915,y:.26,angle:0,drift:[-15,0]},
   {x:.91,y:.26,angle:155,drift:[12,-8]}
  ],
  [
   {x:.075,y:.70,angle:90,drift:[0,-14]},
   {x:.085,y:.70,angle:-90,drift:[0,14]}
  ],
  [
   {x:.915,y:.72,angle:180,drift:[15,0]},
   {x:.91,y:.70,angle:-25,drift:[-12,9]}
  ]
 ];
 var mobile=[
  [
   {x:.26,y:.14,angle:-16,drift:[-7,-4]},
   {x:.27,y:.14,angle:0,drift:[9,0]}
  ],
  [
   {x:.73,y:.13,angle:180,drift:[-9,0]},
   {x:.72,y:.12,angle:155,drift:[7,-4]}
  ],
  [
   {x:.61,y:.81,angle:0,drift:[9,0]},
   {x:.60,y:.81,angle:180,drift:[-8,0]},
  ],
  [
   {x:.055,y:.57,angle:90,drift:[0,-9]},
   {x:.055,y:.57,angle:-90,drift:[0,9]}
  ]
 ];

 function cross(o,a,b){return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);}
 function hull(points){
  var p=points.slice().sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});
  var lo=[],up=[];
  p.forEach(function(v){while(lo.length>=2&&cross(lo[lo.length-2],lo[lo.length-1],v)<=0)lo.pop();lo.push(v);});
  p.slice().reverse().forEach(function(v){while(up.length>=2&&cross(up[up.length-2],up[up.length-1],v)<=0)up.pop();up.push(v);});
  lo.pop();up.pop();return lo.concat(up);
 }
 function intersects(a,b,gap){
  gap=gap||0;
  var polys=[a,b];
  for(var k=0;k<2;k++){
   var poly=polys[k];
   for(var i=0;i<poly.length;i++){
    var p=poly[i],q=poly[(i+1)%poly.length];
    var ax=-(q[1]-p[1]),ay=q[0]-p[0],len=Math.hypot(ax,ay)||1;
    ax/=len;ay/=len;
    var amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;
    for(var j=0;j<a.length;j++){var va=a[j][0]*ax+a[j][1]*ay;amin=Math.min(amin,va);amax=Math.max(amax,va);}
    for(var n=0;n<b.length;n++){var vb=b[n][0]*ax+b[n][1]*ay;bmin=Math.min(bmin,vb);bmax=Math.max(bmax,vb);}
    if(amax+gap<=bmin||bmax+gap<=amin)return false;
   }
  }
  return true;
 }
 function rotated(cx,cy,w,h,angle){
  var a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(function(p){
   return [cx+p[0]*c-p[1]*s,cy+p[0]*s+p[1]*c];
  });
 }

 function measure(){
  var w=root.clientWidth,h=root.clientHeight,rr=root.getBoundingClientRect();
  var a=175*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a);
  var len=Math.abs(w*dx)+Math.abs(h*dy);
  function edge(x){return h/2+(-0.1*len-(x-w/2)*dx)/dy;}
  layer.style.clipPath='polygon(0 0,100% 0,100% '+(edge(w)-2)+'px,0 '+(edge(0)-2)+'px)';
  var hr=headline.getBoundingClientRect();
  var cs=getComputedStyle(headline);
  var m=new DOMMatrix(cs.transform==='none'?undefined:cs.transform);
  var hw=headline.offsetWidth,hh=headline.offsetHeight;
  var hx=hr.left-rr.left+hr.width/2,hy=hr.top-rr.top+hr.height/2;
  var hq=[[-hw/2,-hh/2],[hw/2,-hh/2],[hw/2,hh/2],[-hw/2,hh/2]].map(function(p){
   return [hx+m.a*p[0]+m.c*p[1],hy+m.b*p[0]+m.d*p[1]];
  });
  var obstacles=[hq];
  document.querySelectorAll('.open-shell a[href^="tel:"],.header a[href^="tel:"],.mobile-cta a[href^="tel:"]').forEach(function(el){
   var r=el.getBoundingClientRect();
   if(!r.width||!r.height)return;
   var x=r.left-rr.left,y=r.top-rr.top;
   // Fixed elements are evaluated at the top of the page.
   if(el.closest('.mobile-cta'))y=r.top-(rr.top+window.scrollY);
   if(el.closest('.header'))y=r.top-(rr.top+window.scrollY);
   obstacles.push([[x,y],[x+r.width,y],[x+r.width,y+r.height],[x,y+r.height]]);
  });
  geometry={w:w,h:h,edge:edge,obstacles:obstacles,mobile:window.matchMedia('(max-width:740px)').matches};
 }

 function specFor(el){
  var zones=geometry.mobile?mobile:desktop;
  return zones[+el.dataset.zone][+el.dataset.variant];
 }

 function findPlace(el){
  var g=geometry,spec=specFor(el),span=el.firstElementChild;
  if(!g.w||!g.h)return null;
  var bw=span.offsetWidth,bh=span.offsetHeight;
  if(!bw||!bh)return null;
  var px=spec.x*g.w,py=spec.y*g.edge(px);
  var vertical=Math.abs(Math.sin(spec.angle*Math.PI/180))>.9;
  var step=g.mobile?5:12;
  var points=[[px,py]];
  for(var x=step;x<g.w;x+=step){
   for(var y=step;y<g.edge(x);y+=step)points.push([x,y]);
  }
  points.sort(function(a,b){return Math.pow(a[0]-px,2)+Math.pow(a[1]-py,2)-(Math.pow(b[0]-px,2)+Math.pow(b[1]-py,2));});
  var others=bubbles.filter(function(b){return b!==el&&b.dataset.zone!==el.dataset.zone&&b._place;}).map(function(b){return b._place.poly;});
  var angles=[spec.angle];
  if(vertical)angles.push(spec.angle===90?-90:90);
  var fallback=[0,180,-20,20,160].filter(function(a){return angles.indexOf(a)<0;});

  function attempt(angle,limit,scale){
   var dx=spec.drift[0]*scale,dy=spec.drift[1]*scale;
   for(var i=0;i<points.length;i++){
    var x=points[i][0],y=points[i][1];
    if(Math.hypot(x-px,y-py)>limit)break;
    var margin=Math.max(bw,bh)/2+Math.hypot(dx,dy);
    // Broad rejection below; exact convex sweep follows.
    var c1=rotated(x-dx,y-dy,bw,bh,angle);
    var c2=rotated(x+dx,y+dy,bw,bh,angle);
    var poly=hull(c1.concat(c2));
    var inside=true;
    for(var j=0;j<poly.length;j++){
     var p=poly[j];
     if(p[0]<5||p[0]>g.w-5||p[1]<5||p[1]>g.edge(p[0])-6){inside=false;break;}
    }
    if(!inside)continue;
    var hit=false;
    for(var k=0;k<g.obstacles.length;k++){if(intersects(poly,g.obstacles[k],10)){hit=true;break;}}
    if(hit)continue;
    for(var n=0;n<others.length;n++){if(intersects(poly,others[n],6)){hit=true;break;}}
    if(!hit)return {x:x,y:y,angle:angle,dx:dx,dy:dy,poly:poly};
   }
   return null;
  }
  var radius=g.mobile?125:260;
  for(var i=0;i<angles.length;i++){
   var found=attempt(angles[i],radius,1)||attempt(angles[i],radius,.35);
   if(found)return found;
  }
  return null;
 }

 function apply(el,place){
  el._place=place;
  if(!place){el.classList.add('os-unplaced');return;}
  el.classList.remove('os-unplaced');
  var a=place.angle*Math.PI/180;
  el.style.left=place.x+'px';
  el.style.top=place.y+'px';
  el.style.transform='translate(-50%,-50%) rotate('+place.angle+'deg)';
  el.style.setProperty('--dx',(place.dx*Math.cos(a)+place.dy*Math.sin(a)).toFixed(2)+'px');
  el.style.setProperty('--dy',(-place.dx*Math.sin(a)+place.dy*Math.cos(a)).toFixed(2)+'px');
 }

 function layout(force){
  var size=root.clientWidth+'x'+root.clientHeight+'x'+window.innerWidth;
  if(!force&&size===lastSize)return;
  lastSize=size;
  measure();
  bubbles.forEach(function(el){el._place=null;});
  var order=bubbles.slice().sort(function(a,b){
   var av=Math.abs(Math.sin(specFor(a).angle*Math.PI/180))>.9?0:1;
   var bv=Math.abs(Math.sin(specFor(b).angle*Math.PI/180))>.9?0:1;
   return av-bv||(+a.dataset.zone-+b.dataset.zone)||(+a.dataset.variant-+b.dataset.variant);
  });
  order.forEach(function(el,index){
   var place=findPlace(el);
   if(!place){
    // Try a shorter keyword already assigned to this page.
    var current=el.textContent;
    var candidates=[].concat(priority,general).filter(function(w){return w!==current&&!bubbles.some(function(b){return b!==el&&b.dataset.zone!==el.dataset.zone&&b.textContent===w;});});
    candidates.sort(function(a,b){
     var ap=priority.indexOf(a),bp=priority.indexOf(b);
     return (ap<0)-(bp<0)||a.length-b.length;
    });
    if(!candidates.length)candidates=[].concat(priority,general).slice().sort(function(a,b){return a.length-b.length;});
    for(var i=0;i<candidates.length&&!place;i++){
     el.firstElementChild.textContent=candidates[i];
     place=findPlace(el);
    }
    if(!place)el.firstElementChild.textContent=current;
   }
   apply(el,place);
  });
  layer.classList.add('os-ready');
 }

 function startOf(el){return (+el.dataset.zone)*1.5+(+el.dataset.variant)*6;}
 function timeOverlap(a,b){
  var sa=startOf(a),sb=startOf(b);
  for(var t=0;t<CYCLE;t+=.1){
   if((((t-sa)%CYCLE)+CYCLE)%CYCLE<VISIBLE && (((t-sb)%CYCLE)+CYCLE)%CYCLE<VISIBLE)return true;
  }
  return false;
 }
 function rotateWord(el){
  var current=el.textContent;
  turns++;
  var pool=priority.length&&turns%4!==0?priority:general;
  if(!pool.length)pool=priority;
  function candidates(list){
   return list.filter(function(w){
    return w!==current&&!bubbles.some(function(b){return b!==el&&b.textContent===w&&timeOverlap(el,b);});
   }).sort(function(a,b){return (usage[a]||0)-(usage[b]||0);});
  }
  var list=candidates(pool).concat(candidates(priority),candidates(general));
  list=list.filter(function(w,i,a){return a.indexOf(w)===i;});
  if(!list.length)return;
  measure();
  var old=el._place;
  el._place=null;
  for(var i=0;i<Math.min(list.length,5);i++){
   el.firstElementChild.textContent=list[i];
   var place=findPlace(el);
   if(place){
    usage[list[i]]=turns;
    apply(el,place);
    return;
   }
  }
  el.firstElementChild.textContent=current;
  apply(el,old||findPlace(el));
 }

 bubbles.forEach(function(el,i){
  var delay=parseFloat(el.style.getPropertyValue('--delay'))||0;
  var local=(((-delay)%CYCLE)+CYCLE)%CYCLE;
  var seen=local<VISIBLE;
  el.addEventListener('animationiteration',function(e){
   if(e.target!==el.firstElementChild||media.matches)return;
   if(!seen){seen=true;return;}
   rotateWord(el);
  });
  if(seen)usage[el.textContent]=0;
 });

 layout(true);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){layout(true);});
 if('ResizeObserver' in window)new ResizeObserver(function(){layout(false);}).observe(root);
 window.addEventListener('resize',function(){layout(false);});

 // Preserve the original full-height desktop hero. Show the extra desktop
 // call bar only after the visitor scrolls past the opening hero.
 function updateSticky(){
  document.body.classList.toggle('os-scrolled',root.getBoundingClientRect().bottom<window.innerHeight-20);
 }
 updateSticky();
 window.addEventListener('scroll',updateSticky,{passive:true});
 window.addEventListener('resize',updateSticky);

 function pause(){root.classList.toggle('is-paused',!visible||document.hidden);}
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting;pause();}).observe(root);
 document.addEventListener('visibilitychange',pause);
})();
