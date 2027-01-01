const $=s=>document.querySelector(s), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
if($('.poster, .open-shell')){
 const poster=$('.poster, .open-shell')
 const observer=new IntersectionObserver(([e])=>document.body.classList.toggle('onPoster',e.intersectionRatio>.28),{threshold:[0,.28,.3]})
 observer.observe(poster)
 const items=[...document.querySelectorAll('.selection button')], screen=$('.screen')
 function pick(b){
 items.forEach(i=>i.setAttribute('aria-pressed',i===b))
 screen.querySelector('img').src=b.dataset.photo
 screen.querySelector('h3').textContent=b.textContent
 screen.querySelector('p').textContent=b.dataset.desc
 screen.querySelector('a').href=b.dataset.url
 if(!reduced){
 const timing={duration:530,easing:'cubic-bezier(.16,1,.3,1)'}
 screen.querySelector('img').animate([{clipPath:'polygon(0 0,110% 0,110% 0,0 25%)',transform:'scale(1.12)'},{clipPath:'polygon(0 0,110% 0,110% 100%,0 125%)',transform:'scale(1)'}],timing)
 screen.querySelector('h3').animate([{opacity:0,transform:'translateX(-32px)'},{opacity:1,transform:'none'}],timing)
 }
 }
 items.forEach(b=>b.onclick=()=>{pick(b);if(innerWidth<761)screen.scrollIntoView({block:'center'})})
 document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('.filter').forEach(i=>{i.classList.toggle('active',b===i);i.setAttribute('aria-pressed',b===i)})
 items.forEach(i=>i.hidden=b.dataset.filter!='all'&&i.dataset.category!=b.dataset.filter)
 pick(items.find(i=>!i.hidden))
 })
 if(items.length){pick(items[0])}
}
const handle=$('.compare input')
if(handle){
 let auto=!reduced, queued=false
 const box=handle.parentElement
 function sync(){box.style.setProperty('--split',handle.value+'%')}
 function follow(){queued=false;if(!auto)return;const r=box.getBoundingClientRect();handle.value=Math.round(Math.max(8,Math.min(92,50+115*((r.top+r.height/2)/innerHeight-.5))));sync()}
 for(const event of ['focus','pointerdown','input'])handle.addEventListener(event,()=>{auto=false;sync()})
 if(auto){follow();window.addEventListener('scroll',()=>{if(auto&&!queued){queued=true;requestAnimationFrame(follow)}},{passive:true})}
}
if(!reduced){
 const enter=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
 if(!isIntersecting)return
 enter.unobserve(target)
 target.animate([{clipPath:'inset(0 100% 0 0)',translate:'0 18px'},{clipPath:'inset(-5% -5% -5% -5%)',translate:'0 0'}],{duration:700,easing:'cubic-bezier(.2,.8,.2,1)'})
 }),{threshold:.12})
 document.querySelectorAll('.section h2,.detail-hero h1,.process-step,.detail-image').forEach(el=>enter.observe(el))
}

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
 const reveal = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) if(isIntersecting){
   reveal.unobserve(target);
   target.animate([{opacity:.45,transform:target.closest('.care')?'translateY(32px)':'translateX(-5%)'},{opacity:1,transform:'none'}],{duration:950,easing:'cubic-bezier(.18,.72,.2,1)'});
  }
 },{threshold:.12});
 document.querySelectorAll('.care .care-logo-panel, .care > img').forEach(el=>reveal.observe(el));
}

// Continue the flood reflection into the services section, sampling
// narrow bands of water below the phone. Each droplet displaces the bands.
if($('.night')){
 const scene=$('.night'),photo=scene.querySelector('img'),water=scene.querySelector('canvas')
 const ctx=water.getContext('2d'),rings=[],pi=Math.PI
 let running=false,raf,last=-100,next=0,trail=0,scrollPos=scrollY,energy=0
 function drop(x,y,force){
   if(rings.length>=8)rings.shift()
   rings.push({x,y,force,start:performance.now()})
 }
 function draw(now){
   if(running&&!reduced)raf=requestAnimationFrame(draw)
   if(!photo.naturalWidth||now-last<32)return
   last=now
   const w=water.width,h=water.height,s=photo.naturalWidth,b=photo.naturalHeight
   if(!reduced&&now>next){
     drop(.23+Math.random()*.7,.08+Math.random()*.48,.55)
     next=now+800+Math.random()*1050
   }
   const t=reduced?0:now/1000
   energy*=.91
   for(let i=0;i<h;i+=2){
     const u=i/h,depth=1-Math.pow(1-u,2.38)
     const v=.78+.217*depth
     const offset=reduced?0:Math.min(1,u*8)*(.002+.006*u+energy*.005)*(Math.sin(82*u-t*2)+.55*Math.sin(i*1.3+t*3)+.3*Math.sin(u*263+t))
     const pad=Math.abs(offset)
     ctx.drawImage(photo,s*(pad+offset),b*v,s*(1-2*pad),Math.max(1,b*1.04/h*(1-depth)),0,i,w,2)
   }
   for(let j=rings.length-1;j>=0;j--){
     const p=rings[j],a=(now-p.start)/1550
     if(a>=1){rings.splice(j,1);continue}
     if(a<=0)continue
     ctx.save();ctx.translate(w*p.x,h*p.y);ctx.scale(1,.24)
     for(let k=0;k<3;k++){
       const r=w*(.012+.15*Math.sqrt(a)*p.force)-k*w*.012
       if(r<=0)continue
       ctx.globalAlpha=(1-a)**2*(.82-k*.19)
       ctx.lineWidth=2+k;ctx.strokeStyle=k===1?'#062938':'#adfaff'
       ctx.beginPath();ctx.arc(0,0,r,0,2*pi);ctx.stroke()
     }
     ctx.restore()
   }
   scene.classList.add('lit')
 }
 function setup(){
   water.width=Math.min(1440,Math.round(water.clientWidth*1.5))
   water.height=Math.min(600,Math.round(water.clientHeight*1.5))
   last=-100
   if(!running||reduced)draw(performance.now())
 }
 new ResizeObserver(setup).observe(water)
 photo.addEventListener('load',setup);setup()
 if(!reduced){
   new IntersectionObserver(([e])=>{
     running=e.isIntersecting;cancelAnimationFrame(raf)
     if(running)raf=requestAnimationFrame(draw)
   }).observe(water)
   function touch(e){
     if(!running||e.target.closest('a,button,input,textarea,select'))return
     const r=water.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
     if(x<0||x>1||y<-.95||y>1)return
     if(e.type==='pointermove'&&e.timeStamp-trail<95)return
     trail=e.timeStamp;drop(x,Math.max(.08,y),e.type==='pointerdown'?1.6:.78)
   }
   for(const event of ['pointermove','pointerdown'])window.addEventListener(event,touch,{passive:true})
   window.addEventListener('scroll',()=>{
     if(running)energy=Math.min(1,energy+Math.abs(scrollY-scrollPos)/170)
     scrollPos=scrollY
   },{passive:true})
 }
}
