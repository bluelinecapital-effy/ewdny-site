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
 var visible=true,turns=0,lastSize='',g=null;
 var CYCLE=12,VISIBLE=11.52;
 var names=['above-f','between-l-o','right-of-question','bottom-left'];
 var lastAnchor={},usage={},anchorUsage=[0,0,0,0];
 var canvas=document.createElement('canvas');

 function word(el){return el.textContent.trim();}
 function setWord(el,w){el.querySelector('b').textContent=w;}
 function clamp(v,a,b){return Math.max(a,Math.min(b,v));}

 function measure(){
  var w=root.clientWidth,h=root.clientHeight,rr=root.getBoundingClientRect();
  var a=175*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a);
  var len=Math.abs(w*dx)+Math.abs(h*dy);
  function edge(x){return h/2+(-.1*len-(x-w/2)*dx)/dy;}
  layer.style.clipPath='polygon(0 0,100% 0,100% '+(edge(w)-2)+'px,0 '+(edge(0)-2)+'px)';

  var hr=headline.getBoundingClientRect(),cs=getComputedStyle(headline);
  var m=new DOMMatrix(cs.transform==='none'?undefined:cs.transform);
  var hw=headline.offsetWidth,hh=headline.offsetHeight;
  var cx=hr.left-rr.left+hr.width/2,cy=hr.top-rr.top+hr.height/2;
  function point(x,y){return [cx+m.a*x+m.c*y,cy+m.b*x+m.d*y];}

  var ctx=canvas.getContext('2d');
  ctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  var spacing=parseFloat(cs.letterSpacing)||0;
  var text=headline.textContent.toUpperCase();
  function advance(n){return ctx.measureText(text.slice(0,n)).width+spacing*n;}
  var total=advance(text.length)||hw;
  function letterX(n){return advance(n)/total*hw-hw/2;}

  var f=point((letterX(0)+letterX(1))/2,-hh/2);
  // The boundary after "FL" is between L and O.
  var loBelow=point(letterX(2),hh/2);
  var loAbove=point(letterX(2),-hh/2);
  var q=point(hw/2,-hh*.12);
  g={w:w,h:h,edge:edge,f:f,loBelow:loBelow,loAbove:loAbove,q:q,
     headRight:hr.right-rr.left,headBottom:hr.bottom-rr.top,
     mobile:window.matchMedia('(max-width:740px)').matches,
     slope:Math.tan(-5*Math.PI/180)};
 }

 function orientations(anchor,cycle){
  var desktop=[
   [-8,0,-14],
   [-5,175,-5],
   [25,180,0],
   [0,18,180]
  ];
  var mobile=[
   [-12,0,-20],
   [180,0,-8],
   [12,180,-12],
   [0,16,180]
  ];
  var list=(g.mobile?mobile:desktop)[anchor];
  var k=cycle%list.length;
  return list.slice(k).concat(list.slice(0,k));
 }

 function candidate(el,anchor,angle){
  var span=el.firstElementChild;
  var bw=span.offsetWidth,bh=span.offsetHeight;
  var a=angle*Math.PI/180;
  var ex=(Math.abs(Math.cos(a))*bw+Math.abs(Math.sin(a))*bh)/2;
  var ey=(Math.abs(Math.sin(a))*bw+Math.abs(Math.cos(a))*bh)/2;
  var pad=g.mobile?6:10,gap=g.mobile?5:6;
  var x=0,y=0;

  if(anchor===0){
   x=g.f[0]-(g.mobile?0:bw*.12);
   x=clamp(x,pad+ex,Math.max(pad+ex,g.w-pad-ex));
   y=g.f[1]+g.slope*((x+ex)-g.f[0])-ey-gap;
   // Desktop has limited room above F; sit directly over its top edge.
   if(!g.mobile)y=Math.max(pad+ey,y);
  }else if(anchor===1){
   if(g.mobile){
    x=g.loBelow[0]+bw*.12;
    x=clamp(x,pad+ex,Math.max(pad+ex,g.w-pad-ex));
    y=g.loBelow[1]+g.slope*((x-ex)-g.loBelow[0])+ey+gap;
   }else{
    // Above the junction between L and O on desktop.
    x=g.loAbove[0]+bw*.18;
    x=clamp(x,pad+ex,Math.max(pad+ex,g.w-pad-ex));
    y=g.loAbove[1]+g.slope*((x+ex)-g.loAbove[0])-ey-gap;
   }
  }else if(anchor===2){
   if(g.mobile){
    // The right edge is narrow on phones, so use the space just below
    // and to the right of the question mark.
    x=g.w-pad-ex;
    y=g.loBelow[1]+g.slope*((x-ex)-g.loBelow[0])+ey+gap;
   }else{
    x=g.headRight+ex+14;
    y=g.q[1]+55;
   }
  }else{
   x=pad+ex+(g.mobile?2:8);
   y=g.edge(x+ex)-ey-pad;
  }

  var originalX=x,originalY=y;
  x=clamp(x,pad+ex,Math.max(pad+ex,g.w-pad-ex));
  var maxY=g.edge(x+ex)-ey-pad;
  y=clamp(y,pad+ey,Math.max(pad+ey,maxY));
  var fit=bw>0&&bh>0&&ex*2+pad*2<=g.w&&ey*2+pad*2<=g.edge(x+ex);
  var movement=Math.abs(x-originalX)+Math.abs(y-originalY);
  return {x:x,y:y,ex:ex,ey:ey,angle:angle,fit:fit,movement:movement};
 }

 function overlaps(a,b){
  return !!a&&!!b&&Math.abs(a.x-b.x)<a.ex+b.ex+3&&Math.abs(a.y-b.y)<a.ey+b.ey+3;
 }

 function localTime(el){
  var anim=el.firstElementChild.getAnimations()[0];
  if(!anim)return 0;
  var delay=anim.effect.getTiming().delay||0;
  var t=Number(anim.currentTime)||0;
  return (((t-delay)%12000)+12000)%12000/1000;
 }
 function active(el){
  if(media.matches)return getComputedStyle(el).visibility!=='hidden';
  return localTime(el)<VISIBLE;
 }

 function place(el,avoidOthers){
  var anchor=+el.dataset.zone;
  var angles=[];
  orientations(anchor,+el.dataset.cycle||0).concat([0,180]).forEach(function(a){if(angles.indexOf(a)<0)angles.push(a);});
  var best=null,bestScore=Infinity;
  for(var i=0;i<angles.length;i++){
   var c=candidate(el,anchor,angles[i]);
   if(!c.fit)continue;
   var score=c.movement+i*6;
   if(avoidOthers){
    bubbles.forEach(function(b){
     if(b!==el&&b._place&&overlaps(c,b._place))score+=250;
    });
   }
   if(score<bestScore){best=c;bestScore=score;}
   if(score<10)break;
  }
  if(!best)best=candidate(el,anchor,0);
  el._place=best;
  el.dataset.anchor=names[anchor];
  el.style.left=best.x.toFixed(2)+'px';
  el.style.top=best.y.toFixed(2)+'px';
  el.style.transform='translate(-50%,-50%) rotate('+best.angle+'deg)';
  // Convert upward screen movement into the bubble's rotated coordinates.
  var a=best.angle*Math.PI/180;
  var rise=g.mobile?10:18;
  el.style.setProperty('--rx',(Math.sin(a)*rise).toFixed(2)+'px');
  el.style.setProperty('--ry',(Math.cos(a)*rise).toFixed(2)+'px');
 }

 function layout(force){
  var size=root.clientWidth+'x'+root.clientHeight+'x'+window.innerWidth;
  if(!force&&size===lastSize)return;
  lastSize=size;
  measure();
  bubbles.forEach(function(b){b._place=null;});
  bubbles.forEach(function(b){place(b,true);});
  layer.classList.add('os-ready');
 }

 function rotateWord(el){
  turns++;
  var current=word(el),oldAnchor=+el.dataset.zone;
  var others=bubbles.filter(function(b){return b!==el&&active(b);});
  var occupied=others.map(function(b){return +b.dataset.zone;});
  var free=[0,1,2,3].filter(function(a){return occupied.indexOf(a)<0;});
  if(!free.length)free=[oldAnchor];
  free.sort(function(a,b){
   return ((a===oldAnchor)?1:0)-((b===oldAnchor)?1:0) || anchorUsage[a]-anchorUsage[b];
  });

  var pool=priority.length&&turns%4!==0?priority:general;
  if(!pool.length)pool=priority;
  var lists=[pool,priority,general];
  var chosen=null,anchor=free[0];

  for(var l=0;l<lists.length&&!chosen;l++){
   var options=lists[l].filter(function(w){
    return w!==current&&!others.some(function(b){return word(b)===w;});
   }).slice().sort(function(a,b){return (usage[a]||0)-(usage[b]||0);});
   for(var i=0;i<options.length&&!chosen;i++){
    for(var j=0;j<free.length;j++){
     if(lastAnchor[options[i]]!==free[j]){
      chosen=options[i];anchor=free[j];break;
     }
    }
   }
  }
  if(!chosen)chosen=[].concat(priority,general).filter(function(w){return w!==current;})[0]||current;

  lastAnchor[current]=oldAnchor;
  setWord(el,chosen);
  usage[chosen]=turns;
  el.dataset.zone=String(anchor);
  el.dataset.cycle=String((+el.dataset.cycle||0)+1);
  lastAnchor[chosen]=anchor;
  anchorUsage[anchor]=turns;
  measure();
  // Only visible neighbours should constrain the new position.
  var saved=bubbles.map(function(b){return b._place;});
  bubbles.forEach(function(b){if(b!==el&&others.indexOf(b)<0)b._place=null;});
  place(el,true);
  bubbles.forEach(function(b,i){if(b!==el)b._place=saved[i];});
 }

 bubbles.forEach(function(el){
  var delay=parseFloat(el.style.getPropertyValue('--delay'))||0;
  var local=(((-delay)%CYCLE)+CYCLE)%CYCLE;
  var seen=local<VISIBLE;
  lastAnchor[word(el)]=+el.dataset.zone;
  el.addEventListener('animationiteration',function(e){
   if(e.target!==el.firstElementChild||media.matches)return;
   if(!seen){seen=true;return;}
   rotateWord(el);
  });
 });

 layout(true);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){layout(true);});
 if('ResizeObserver' in window)new ResizeObserver(function(){layout(false);}).observe(root);
 window.addEventListener('resize',function(){layout(false);});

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
