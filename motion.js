/* Local number and meter transitions. No data writes or dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CaloriaMotion=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const formatters=new Map();
const format=(n,d=2)=>{if(!formatters.has(d))formatters.set(d,new Intl.NumberFormat('en-US',{maximumFractionDigits:d}));return formatters.get(d).format(n);};
const ease=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3);
const lerp=(a,b,t)=>a+(b-a)*ease(t);
const all=root=>Array.from(root?.querySelectorAll?.('[data-motion-key]')||[]);
function capture(root){const values=new Map();for(const el of all(root)){const val=Number(el.dataset.motionCurrent??el.dataset.motionValue);if(Number.isFinite(val))values.set(el.dataset.motionKey,val);}return values;}
function write(el,n){const d=el.dataset;d.motionCurrent=String(n);switch(d.motionKind){case 'width':el.style.width=Math.max(0,Math.min(n,100))+'%';break;case 'height':el.style.height=Math.max(0,Math.min(n,100))+'%';break;default:el.textContent=(d.motionPrefix||'')+format(n,Number(d.motionDecimals??2))+(d.motionSuffix||'');}}
const active=new WeakMap();
function cancel(root){const frame=active.get(root);if(frame!=null&&typeof globalThis.cancelAnimationFrame==='function')globalThis.cancelAnimationFrame(frame);active.delete(root);}
function animate(root,previous=new Map(),opts={}){
 cancel(root);
 const reduce=opts.reduce??globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
 const elements=all(root),items=[];
 for(const el of elements){
  const target=Number(el.dataset.motionValue);if(!Number.isFinite(target))continue;
  const has=previous.has(el.dataset.motionKey),from=has?previous.get(el.dataset.motionKey):(opts.enter?0:target);
  if(reduce||typeof globalThis.requestAnimationFrame!=='function'||Math.abs(target-from)<1e-8){write(el,target);continue;}
  write(el,from);items.push({el,from,target});
  if(has&&el.dataset.motionKind==='number'&&opts.highlight){
   const card=el.closest?.('.metric-card,.counter,.hero,.nutrient');
   card?.classList.add('motion-changed');
  }
 }
 if(!items.length)return;
 const duration=opts.duration??480;
 let start=null;
 function frame(now){
  if(start===null)start=now;
  const t=Math.min(1,(now-start)/duration);
  for(const x of items)write(x.el,t===1?x.target:lerp(x.from,x.target,t));
  if(t<1)active.set(root,globalThis.requestAnimationFrame(frame));else{active.delete(root);for(const x of items)x.el.closest?.('.motion-changed')?.classList.remove('motion-changed');}
 }
 active.set(root,globalThis.requestAnimationFrame(frame));
}
return {capture,cancel,animate,format,ease,lerp};
});
