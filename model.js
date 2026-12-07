/* Pure data and calculations; no network or DOM dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Nutrition=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const keys=['kcal','protein','carbs','fat','sugar','fiber','sodium','potassium'];
const macros=['protein','carbs','fat'];
const units=['g','kg','mL','L','pcs'];
const goalKeys=['kcal','protein','carbs','fat','water','steps'];
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const round=(n,d=2)=>Math.round((n+Number.EPSILON)*10**d)/10**d;
const number=(v,fallback=0)=>finite(v)?v:fallback;
const validN=v=>finite(v)&&v>=0&&v<=1e9;
const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
const blank=()=>Object.fromEntries(keys.map(k=>[k,null]));
const estimate=n=>round(4*number(n.protein)+4*number(n.carbs)+9*number(n.fat));
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function parseDate(s){const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d,12);}
function shift(s,n){const d=parseDate(s);d.setDate(d.getDate()+n);return dateKey(d);}
function weekStart(s,start=1){const d=parseDate(s);return shift(s,-((d.getDay()-start+7)%7));}
function weekDates(s,start=1){const a=weekStart(s,start);return Array.from({length:7},(_,i)=>shift(a,i));}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&dateKey(parseDate(s))===s;
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function defaultSettings(){return {goals:Object.fromEntries(goalKeys.map(k=>[k,null])),goalMode:'manual',waterUnit:'L',waterPresets:[250,330,500,1000],stepPresets:[100,500,1000,2000],weekStart:1,theme:'dark'};}
function fresh(today=dateKey()){return {version:1,week:weekStart(today,1),settings:defaultSettings(),meals:[],days:{}};}
function emptyDay(){return {entries:[],adjust:[],water:0,steps:0,calorieMode:'manual'};}
function day(state,s){if(!state.days[s])state.days[s]=emptyDay();return state.days[s];}
function rollover(state,today=dateKey()){const w=weekStart(today,state.settings.weekStart);const e=shift(w,6);let changed=state.week!==w;state.week=w;for(const k of Object.keys(state.days)){if(k<w||k>e){delete state.days[k];changed=true;}}return changed;}
function normalizeNutrition(raw){const out=blank();for(const k of keys){const v=raw?.[k];if(validN(v))out[k]=round(v);}return out;}
function ingredientTotals(ingredients){const out=blank();for(const k of keys){if(ingredients.length&&ingredients.every(i=>validN(i.nutrition[k])))out[k]=round(ingredients.reduce((a,i)=>a+i.nutrition[k],0));}return out;}
function mealNutrition(meal){const v=meal.source==='ingredients'?ingredientTotals(meal.ingredients):normalizeNutrition(meal.nutrition);if(meal.calorieMode==='auto')v.kcal=macros.every(k=>validN(v[k]))?estimate(v):null;return v;}
function snapshot(meal,portion){if(!validN(portion)||portion<=0||portion>100)throw Error('عدد الحصص غير صالح');const vals=mealNutrition(meal);return {id:id(),mealId:meal.id,name:meal.name,portion, nutrition:Object.fromEntries(keys.map(k=>[k,vals[k]===null?null:round(vals[k]*portion)])),ingredients:meal.ingredients.map(i=>({name:i.name,quantity:round(i.quantity*portion,6),unit:i.unit})),created:Date.now()};}
function totals(d){const t=zero(),unknown=Object.fromEntries(keys.map(k=>[k,false]));for(const e of d.entries){for(const k of keys){if(e.nutrition[k]===null)unknown[k]=true;else t[k]+=number(e.nutrition[k]);}}for(const a of d.adjust){for(const k of keys)t[k]+=number(a.values[k]);}for(const k of keys)t[k]=Math.max(0,round(t[k]));if(d.calorieMode==='auto'){t.kcal=estimate(t);unknown.kcal=macros.some(k=>unknown[k]);}return {values:t,unknown,water:d.water,steps:d.steps};}
function adjust(d,k,mode,amount){if(!keys.includes(k)||!validN(amount))throw Error('قيمة غير صالحة');if(k==='kcal')d.calorieMode='manual';const raw=d.entries.reduce((sum,e)=>sum+number(e.nutrition[k]),0)+d.adjust.reduce((sum,a)=>sum+number(a.values[k]),0);const current=Math.max(0,round(raw));const desired=mode==='set'?amount:current+amount;const delta=round(desired-raw);if(delta!==0)d.adjust.push({id:id(),values:{[k]:delta},created:Date.now()});}
function setGoal(settings,k,v){if(!goalKeys.includes(k))throw Error('هدف غير صالح');if(v!==null&&(!validN(v)||v<=0))throw Error('الهدف يجب أن يكون موجبًا أو فارغًا');if(k==='kcal'&&v!==null&&v<1500)throw Error('لا يمكن تعيين هدف سعرات أقل من 1,500 kcal.');settings.goals[k]=v;}
function refreshGoal(settings){if(settings.goalMode==='auto'){const g=settings.goals;const v=macros.every(k=>validN(g[k])&&g[k]>0)?estimate(g):null;if(v!==null&&v<1500)throw Error('هدف السعرات الناتج أقل من 1,500 kcal.');g.kcal=v;}}
function string(v,max=160){return typeof v==='string'?v.trim().slice(0,max):'';}
function sanitize(raw,today=dateKey()){
 if(!raw||raw.version!==1||!Array.isArray(raw.meals)||!raw.settings||typeof raw.days!=='object'||raw.days===null||Array.isArray(raw.days))throw Error('صيغة النسخة الاحتياطية غير صحيحة.');
 const out=fresh(today),s=raw.settings, p=out.settings;
 p.weekStart=Number.isInteger(s.weekStart)&&s.weekStart>=0&&s.weekStart<=6?s.weekStart:1;
 p.theme=['light','dark','system'].includes(s.theme)?s.theme:'dark';p.waterUnit=s.waterUnit==='mL'?'mL':'L';p.goalMode=s.goalMode==='auto'?'auto':'manual';
 for(const k of goalKeys){const v=s.goals?.[k];if(validN(v)&&v>0&&(k!=='kcal'||v>=1500))p.goals[k]=v;}
 try{refreshGoal(p);}catch{p.goalMode='manual';p.goals.kcal=null;}
 for(const [k,max] of [['waterPresets',100000],['stepPresets',1000000]])if(Array.isArray(s[k])){const v=s[k].filter(n=>Number.isInteger(n)&&n>0&&n<=max).slice(0,6);if(v.length)p[k]=v;}
 const used=new Set();
 for(const m of raw.meals.slice(0,10000)){
  if(!m||!string(m.name))continue;
  let mid=string(m.id)||id();if(used.has(mid))mid=id();used.add(mid);
  const ing=(Array.isArray(m.ingredients)?m.ingredients:[]).slice(0,100).filter(i=>i&&string(i.name)&&validN(i.quantity)&&i.quantity>0&&units.includes(i.unit)).map(i=>({id:id(),name:string(i.name),quantity:round(i.quantity,6),unit:i.unit,nutrition:normalizeNutrition(i.nutrition)}));
  out.meals.push({id:mid,name:string(m.name),note:string(m.note,1000),favorite:!!m.favorite,source:m.source==='ingredients'?'ingredients':'manual',calorieMode:m.calorieMode==='auto'?'auto':'manual',nutrition:normalizeNutrition(m.nutrition),ingredients:ing,created:number(m.created,Date.now())});
 }
 out.week=weekStart(today,p.weekStart);
 for(const [key,rawD] of Object.entries(raw.days)){
  if(!validDate(key)||key<out.week||key>shift(out.week,6)||!rawD||typeof rawD!=='object')continue;
  const d=emptyDay();d.water=validN(rawD.water)?Math.round(rawD.water):0;d.steps=validN(rawD.steps)?Math.round(rawD.steps):0;d.calorieMode=rawD.calorieMode==='auto'?'auto':'manual';
  for(const e of (Array.isArray(rawD.entries)?rawD.entries:[]).slice(0,10000)){if(!e||!string(e.name))continue;d.entries.push({id:id(),mealId:string(e.mealId),name:string(e.name),portion:validN(e.portion)&&e.portion>0?e.portion:1,nutrition:normalizeNutrition(e.nutrition),ingredients:(Array.isArray(e.ingredients)?e.ingredients:[]).filter(i=>i&&string(i.name)&&validN(i.quantity)&&units.includes(i.unit)).slice(0,100).map(i=>({name:string(i.name),quantity:i.quantity,unit:i.unit})),created:number(e.created,Date.now())});}
  for(const a of (Array.isArray(rawD.adjust)?rawD.adjust:[]).slice(0,10000)){if(!a?.values)continue;const values={};for(const k of keys)if(finite(a.values[k])&&Math.abs(a.values[k])<=1e9)values[k]=round(a.values[k]);if(Object.keys(values).length)d.adjust.push({id:id(),values,created:number(a.created,Date.now())});}
  out.days[key]=d;
 }
 return out;
}
return {keys,macros,units,goalKeys,round,validN,blank,zero,estimate,dateKey,parseDate,shift,weekStart,weekDates,validDate,id,fresh,emptyDay,day,rollover,normalizeNutrition,ingredientTotals,mealNutrition,snapshot,totals,adjust,setGoal,refreshGoal,sanitize};
});
