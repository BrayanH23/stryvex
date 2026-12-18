import { nutritionWidgetCopyText } from './nutritionWidget.js';
import { addMeal, listNutrition, saveSetting, deleteNutritionEntry } from './db.js';
import { previousMeals, barcode, barcodePortionGrams, entry, entryAmount, food, fromProduct, goal, GOAL_KEY, LABEL, localDate, localTomorrow, MEALS, NUTRI, planFragment, portion, totals, validDate } from './nutritionModel.js';
import { foodSearchUrl, searchMatches, packagedSearchPortion } from './nutritionSearch.js';
import { commonFood, commonFoodSuggestions, validPortion } from './commonFoods.js';
import { genericFoodSearch, searchQuantity } from './genericFoodSearch.js';
import { parseRestaurantFacts, restaurantLookup } from './restaurantNutrition.js';

let lastToday=localDate(), selectedDay=lastToday, pendingPlan=null;
const prettyDay=day=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(day));
export function captureNutritionLink(hash){
 if(hash!=='#nutrition'&&!hash.startsWith('#nutrition?targets='))return false;
 const t=planFragment(hash);
 if(t){pendingPlan=t;window.history.replaceState(null,'','#nutrition');}
 return true;
}
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const rounded=(v,k)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:k==='kcal'?0:k==='servings'?2:1}).format(v);
const amountLabel=v=>v.barcodeServings!==undefined?`${rounded(v.barcodeServings,'servings')} ${v.barcodeServings===1?'serving':'servings'} (${rounded(v.grams,'grams')} g)`:v.food.unit==='serving'?`${rounded(v.servings,'servings')} ${v.servings===1?'serving':'servings'}`:`${rounded(v.grams,'grams')} g`;
const formatEnergy=(value)=>rounded(value,'kcal')+' kcal';
const macroText=(v)=>`${rounded(v.protein,'protein')} g protein · ${rounded(v.carbs,'carbs')} g carbs · ${rounded(v.fat,'fat')} g fat`;
const sumLine=(v)=>`${rounded(v.kcal,'kcal')} kcal · ${rounded(v.protein,'protein')} P · ${rounded(v.fat,'fat')} F · ${rounded(v.carbs,'carbs')} C`;
const field=(label,name,value='',extra='')=>`<label class="nt-field">${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
const numeric=(label,name,value='')=>field(label,name,value,'type="text" inputmode="decimal" maxlength="8" required');
const get=(f)=>Object.fromEntries(new FormData(f).entries());
const fkey=code=>'nutrition:barcode:'+code;
function groupList(items,planned){
 if(!items.length)return `<div class="nt-empty"><strong>${planned?'No meals planned yet':'Nothing logged yet'}</strong><p class="muted">${planned?'Add what you know now; fill in the rest later.':'Search for a food, scan a label, or add it yourself.'}</p></div>`;
 return MEALS.map(meal=>{
  const meals=items.filter(x=>x.value.meal===meal);
  if(!meals.length)return '';
  const total=totals(meals.map(row=>row.value));
  return `<div class="nt-meal"><div class="nt-meal-heading"><h3>${meal}</h3><span>${formatEnergy(total.kcal)}</span></div>
   ${meals.map(({key,value:v})=>{
    const nutrition=portion(v.food,entryAmount(v));
    return `<div class="nt-row"><div><strong>${esc(v.food.name)}</strong><small>${amountLabel(v)} · ${formatEnergy(nutrition.kcal)}</small><small class="nt-row-macros">${macroText(nutrition)}</small></div><button type="button" class="quiet-button" data-nt="edit" data-key="${esc(key)}" aria-label="Edit ${esc(v.food.name)}">Edit</button></div>`;
   }).join('')}</div>`;
 }).join('');
}
function summaryStats(sum,target){
 const pct=target?.kcal?Math.min(1,sum.kcal/target.kcal):0;
 const left=target?Math.round(target.kcal-sum.kcal):0;
 return `<div class="food-dial">
   <svg viewBox="0 0 144 144" aria-hidden="true"><circle cx="72" cy="72" r="63"/><circle cx="72" cy="72" r="63" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-pct}" transform="rotate(-90 72 72)" /></svg>
   <div><strong>${rounded(sum.kcal,'kcal')}</strong><small>${target?'of '+rounded(target.kcal,'kcal')+' ':''}kcal</small></div>
 </div>
 <div class="food-bars">${['protein','carbs','fat'].map(k=>{
   const fraction=target?.[k]>0?Math.min(100,sum[k]*100/target[k]):0;
   return `<div class="food-bar ${k}"><div><strong>${LABEL[k]}</strong><span>${rounded(sum[k],k)}${target?' / '+rounded(target[k],k):''} g</span></div>
     <div class="fuel-track"><i style="width:${fraction}%"></i></div></div>`;
 }).join('')}</div>
 <div class="nt-balance"><b>${target?(left===0?'At target':formatEnergy(Math.abs(left))+(left<0?' above target':' left')):'No targets yet'}</b>
 <button class="quiet-button" data-nt="targets">${target?'Edit':'Set'} targets</button></div>`;
}
function dayOffset(date,n){
 const d=new Date(date+'T12:00:00');
 d.setDate(d.getDate()+n);
 return localDate(d);
}
export function mountNutrition(root, showToday=false, heading=""){
 const mountedToday=localDate();
 if(showToday||selectedDay===lastToday)selectedDay=mountedToday;
 lastToday=mountedToday;
 let dead=false, loaded=false, records=[], control=null, cameraVersion=0, requestVersion=0, controller=null, editKey=null, draftFood=null, barcodeDraft=null;
 let matches=[], restaurantMatches=[], estimateMatches=[], searchPortion=null, manualDrafts={};
 const nameCache=new Map();
 const shell=(html)=>{root.innerHTML=html;};
 const status=(message)=>{const target=root.querySelector('[data-nt-status]');if(target)target.textContent=message;};
 const error=(message)=>{const target=root.querySelector('[data-nt-error]');if(target)target.textContent=message;};
 const stopCamera=()=>{cameraVersion++;control?.stop();control=null;const v=root.querySelector('video');if(v){v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;}};
 const searchStatus=text=>{const el=root.querySelector('[data-nt-search-status]');if(el)el.textContent=text;};
 const showMatches=items=>{
  matches=items;
  const target=root.querySelector('[data-nt-results]');if(!target)return;
  target.hidden=!items.length;
  target.innerHTML=items.map((result,i)=>{
   const {item,name,brand,canada}=result;
   const grams=packagedSearchPortion(result,searchPortion)?.grams;
   return `<button type="button" class="nt-match secondary-button" data-nt="pick-food" data-match="${i}"><strong>${esc(name)}</strong><small>${esc([brand,canada?'Canada':''].filter(Boolean).join(' · '))}</small><small>${grams?`Your portion: ${sumLine(portion(item,grams))}`:`Per 100 g: ${sumLine(item)}`}</small></button>`;
  }).join('');
 };
 const showRestaurants=(items=[],guide=null)=>{
  restaurantMatches=items;
  const target=root.querySelector('[data-nt-restaurant-results]');if(!target)return;
  target.hidden=!items.length&&!guide;
  target.innerHTML=items.map(({item},i)=>`<button type="button" class="nt-match secondary-button" data-nt="pick-restaurant" data-match="${i}"><strong>${esc(item.name)}</strong><small>Per serving: ${sumLine(item)}</small></button>`).join('')+(guide?`<p class="muted nt-note"><a href="${esc(guide.guide)}" target="_blank" rel="noopener noreferrer">Open ${esc(guide.name)}’s Canadian nutrition guide</a></p>`:'');
 };
 const showEstimates=(items=[],packagedQuery='')=>{
  estimateMatches=items;
  const target=root.querySelector('[data-nt-estimate-results]');if(!target)return;
  target.hidden=!items.length;
  target.innerHTML=items.map(({item,grams,portionLabel,approximate},i)=>`<button type="button" class="nt-match secondary-button" data-nt="pick-estimate" data-match="${i}"><strong>${esc(item.name)}</strong><small>${grams?`${portionLabel?portionLabel+' · ':''}${approximate?'~':''}${grams} g · ${sumLine(portion(item,grams))}`:`No portion weight · Per 100 g: ${sumLine(item)}`}</small></button>`).join('')+
   (packagedQuery?`<button type="button" class="quiet-button" data-nt="search-packaged" data-query="${esc(packagedQuery)}">Search packaged foods instead</button>`:'');
 };
 const stopLookup=()=>{requestVersion++;controller?.abort();controller=null;showMatches([]);showRestaurants();showEstimates();searchStatus('');};
 const keyboardClose=(e)=>{if(e.key==='Escape'&&!root.querySelector('[data-nt-camera]')?.hidden)closeCamera();};
 const onVisibility=()=>{
  if(document.hidden){closeCamera();return;}
  const today=localDate();
  if(loaded&&!draftFood&&!saving&&lastToday!==today){
   if(selectedDay===lastToday)selectedDay=today;
   lastToday=today;
   paint();
  }
 };
 const closeCamera=()=>{stopCamera();const box=root.querySelector('[data-nt-camera]');if(box)box.hidden=true;};
 document.addEventListener('visibilitychange',onVisibility);
 root.addEventListener('keydown',keyboardClose);
 const isPlanned=()=>selectedDay>localDate();
 const dayItems=()=>records.filter(x=>x.key.startsWith('nutrition:entry:')&&x.value.date===selectedDay).reverse();
 const goals=()=>records.find(x=>x.key===GOAL_KEY)?.value||null;
 const recent=()=>{
  const seen=new Set();return records.filter(x=>x.key.startsWith('nutrition:entry:')).sort((a,b)=>b.value.date.localeCompare(a.value.date)).filter(x=>{
   const v=x.value.food,signature=v.code||JSON.stringify([v.name,v.unit??'grams',v.basis,...NUTRI.map(k=>v[k])]);if(seen.has(signature))return false;seen.add(signature);return true;
  }).slice(0,8);
 };
 function paint(message=''){
  if(dead)return;
  closeCamera();stopLookup();editKey=null;draftFood=null;
  const items=dayItems(),target=goals(),sum=totals(items.map(row=>row.value)),rec=recent();
  const today=localDate(),tomorrow=localTomorrow(),planned=isPlanned();
  const meals=previousMeals(records,selectedDay);
  shell(`${heading}
  <div class="room-grid">
  <div class="flow food-overview">
  <section class="card nt-card nt-summary" aria-label="Daily summary"><div class="nt-top"><h2>${planned?'Planned totals':'Daily totals'}</h2><label><span class="sr-only">Log date</span><input id="nt-day" type="date" value="${selectedDay}"></label></div>
  <div class="nt-days" role="group" aria-label="Quick date selection"><button type="button" class="secondary-button" data-nt="prev-date" aria-label="Previous day">‹</button>${[['today','Today',today],['tomorrow','Tomorrow',tomorrow]].map(([key,label,date])=>`<button type="button" class="secondary-button" data-nt="${key}" aria-pressed="${selectedDay===date}">${label}</button>`).join('')}<button type="button" class="secondary-button" data-nt="next-date" aria-label="Next day">›</button></div>
  ${planned?'<p class="muted nt-note">These foods count toward the selected date only. You can edit them later.</p>':''}
  <div class="macro-panel">${summaryStats(sum,target)}</div>
  ${selectedDay===today&&/(iPhone|iPad|iPod)/i.test(navigator.userAgent)?`<div class="nt-widget" role="group" aria-label="iPhone Home Screen widget"><div class="nt-widget-actions">${typeof navigator.share==='function'?'<button type="button" class="secondary-button" data-nt="widget-share">Share to widget</button>':''}<button type="button" class="secondary-button" data-nt="widget-sync">Copy widget totals</button><a class="quiet-button" href="./widgets/" target="_blank" rel="noopener">Set up widget</a></div><p class="nt-message" data-nt-widget-status role="status"></p></div>`:''}</section>
  ${pendingPlan?`<section class="card nt-card nt-plan"><h2>Maintenance plan</h2><p>${sumLine(pendingPlan)}</p><button type="button" class="primary-button" data-nt="apply">Use these targets</button></section>`:''}
  <details class="card nt-card nt-goals"><summary>Daily targets &amp; maintenance plan</summary>
  <p class="muted">Start with a steady target on training and rest days. Compare two weekly weight averages before changing calories. Nutrition entries are included in STRYVEX backups.</p>
  <form data-nt-form="goals" class="nt-stack"><div class="nt-inputs">${NUTRI.map(k=>numeric(LABEL[k]+(k==='kcal'?' (kcal)':' (g)'),k,target?.[k])).join('')}</div><p role="alert" class="nt-error"></p><button class="primary-button">Save targets</button></form></details>
  <section class="card nt-card nt-log"><div class="nt-top"><h2>${planned?'Planned meals':'Food log'}</h2>${items.length?`<small class="nt-log-count">${items.length} ${items.length===1?'item':'items'}</small>`:''}</div>${groupList(items,planned)}</section>
  </div><div class="flow food-actions">
  <section class="card nt-card nt-add" aria-label="Add a food"><div class="nt-top"><h2>Add food</h2><button type="button" class="quiet-button" data-nt="manual">Add manually</button></div>
   <form class="nt-lookup" data-nt-form="food-search"><label class="sr-only" for="nt-food-query">Food name</label><input id="nt-food-query" name="food-query" type="search" enterkeyhint="search" maxlength="100" placeholder="Food or restaurant" autocomplete="off" required><button class="secondary-button">Search</button></form>
   <div class="food-actions-row">
     <button type="button" class="secondary-button" data-nt="camera"><svg viewBox="0 0 24 24"><path d="M3 6v12M6 6v12M11 6v12M14 6v12M17 6v12M21 6v12M8 6v12"/></svg>Scan barcode</button>
     <button type="button" class="secondary-button" data-nt="quick"><svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg>Quick macros</button>
     ${meals.length?'<button type="button" class="secondary-button" data-nt="repeat-meal"><svg viewBox="0 0 24 24"><path d="m4 10 4-4m-4 4L1 6m3 4a9 9 0 1 1 2 8"/></svg>Repeat meal</button>':''}
   </div>
   <p class="muted nt-note">Search by portion, like “2 eggs” or “1 tbsp peanut butter”.</p>
   <p class="nt-message" data-nt-search-status role="status"></p>
   <div class="nt-matches" data-nt-estimate-results aria-label="Spelling suggestions" hidden></div>
   <div class="nt-matches" data-nt-results aria-label="Food search results" hidden></div>
   <div class="nt-matches" data-nt-restaurant-results aria-label="Restaurant menu results" hidden></div>
   <details class="nt-restaurant-import" data-nt-import>
    <summary>Paste restaurant nutrition</summary>
    <form data-nt-form="restaurant-paste" class="nt-stack">
     <p class="muted nt-note">Canadian menu matches include Tim Hortons, McDonald’s, Subway, Harvey’s, St-Hubert, and selected Starbucks drinks. For other orders, copy the labelled values for one portion from the restaurant’s site. Nothing you paste is sent online.</p>
     ${field('Menu item','restaurant-name','','maxlength="100" required')}
     <label class="nt-field">Nutrition facts<textarea name="facts" rows="4" maxlength="4000" required placeholder="Calories: 340&#10;Protein: 20 g&#10;Carbs: 45 g&#10;Fat: 10 g"></textarea></label>
     <button class="secondary-button">Use these values</button><p class="nt-error" data-nt-paste-error role="alert"></p>
    </form>
   </details>

   <div class="nt-camera" data-nt-camera hidden><video playsinline muted aria-label="Barcode camera preview"></video><button type="button" class="secondary-button" data-nt="closecamera">Close camera</button></div>
   <details class="nt-scan-options"><summary>More barcode options</summary>
   <div class="nt-scan-options-body"><form class="nt-lookup" data-nt-form="lookup"><label class="sr-only" for="nt-code">Barcode digits</label><input id="nt-code" name="barcode" type="text" inputmode="numeric" maxlength="14" placeholder="Enter barcode" required><button class="secondary-button">Look up</button></form>
   <label class="nt-photo">Scan from a photo<input type="file" accept="image/*" aria-label="Scan barcode from a photo" data-nt-photo></label>
   <p class="muted nt-note">Online lookups send the food name you search for or the barcode to <a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts</a>. Portion weights, camera images and your food log stay on this device.</p></div></details>
  </section>
  <p class="nt-message" data-nt-status role="status">${esc(message)}</p><section class="card nt-card" data-nt-editor hidden></section>
  ${rec.length?`<section class="card nt-card"><h2>Recent foods</h2><div class="nt-recent">${rec.map(x=>`<button type="button" class="secondary-button" data-nt="reuse" data-key="${esc(x.key)}">${esc(x.value.food.name)}</button>`).join('')}</div></section>`:''}
  </div></div>`);
 }
 async function refresh(message=''){
  const rows=await listNutrition();if(dead)return;
  records=rows;loaded=true;paint(message);
 }
 function repeatMeal(){
  const meals=previousMeals(records,selectedDay);
  const section=root.querySelector('[data-nt-editor]');
  closeCamera();stopLookup();editKey=null;draftFood={};
  section.hidden=false;
  section.innerHTML=`<div class="nt-top"><h2 tabindex="-1">Repeat a meal</h2><button class="quiet-button" data-nt="canceledit">Close</button></div>
   <form data-nt-form="repeat" class="nt-stack">
     <label class="nt-field">Previous meal<select name="source">${meals.map((m,i)=>`<option value="${i}">${m.date} · ${m.meal} · ${m.items.length} items</option>`).join('')}</select></label>
     <div class="repeat-list"></div>
     <label class="nt-field">Add to ${selectedDay}<select name="meal">${MEALS.map(m=>`<option>${m}</option>`).join('')}</select></label>
     <output class="nt-portion" aria-live="polite"></output>
     <p class="nt-error" data-nt-error role="alert"></p><button class="primary-button">Add selected foods</button>
   </form>`;
  const form=section.querySelector('form');
  function update(source){
    const meal=meals[Number(form.elements.source.value)];
    if(source){
      form.elements.meal.value=meal.meal;
      form.querySelector('.repeat-list').innerHTML=meal.items.map((v,i)=>`<label><input type="checkbox" checked name="items" value="${i}"><span>${esc(v.food.name)}<small>${amountLabel(v)} · ${formatEnergy(portion(v.food,entryAmount(v)).kcal)}</small></span></label>`).join('');
    }
    const chosen=meal.items.filter((_,i)=>form.querySelectorAll('[name=items]')[i].checked);
    form.querySelector('output').textContent=sumLine(totals(chosen));
    form.querySelector('button').disabled=!chosen.length;
  }
  form.onchange=e=>update(e.target.name==='source');
  update(true);
  section.querySelector('h2').focus();
 }
 function editor(values={},old=null,reuse=null,estimate=null,manual=false,barcodeMode=null){
  if(dead)return;
  draftFood=values;editKey=old?.key||null;
  const section=root.querySelector('[data-nt-editor]');
  const serving=values.unit==='serving';
  const packaged=Boolean(values.code);
  const portionData=old?.value??reuse??{};
  const gramCount=values.grams??portionData.grams??estimate?.grams??'';
  const packCount=values.barcodeServings??portionData.barcodeServings??1;
  const byPackage=packaged&&(barcodeMode?barcodeMode==='serving':(portionData.barcodeServings!==undefined||(!old&&!reuse&&Boolean(values.servingGrams))));
  if(packaged&&barcodeMode===null)barcodeDraft={old,reuse,original:values};
  else if(!packaged)barcodeDraft=null;
  const amountFields=serving?numeric(isPlanned()?'Servings to plan':'Servings eaten','servings',old?.value.servings??reuse?.servings??values.servings??estimate?.servings??1):
   byPackage?`<div class="nt-inputs">${numeric(isPlanned()?'Servings to plan':'Servings eaten','barcodeServings',packCount)}${numeric('One serving weighs (g)','servingGrams',values.servingGrams??'')}</div>`:
   `<div class="nt-inputs">${numeric(isPlanned()?'Planned portion (g)':'Amount you ate (g)','grams',gramCount)}${!packaged?numeric(estimate?'Reference weight (g)':'Label reference (g)','basis',values.basis??100):''}</div>`;
  const macroFields=`<div class="nt-inputs">${NUTRI.map(k=>numeric(LABEL[k]+(serving?' per serving':'')+(k==='kcal'?' (kcal)':' (g)'),k,values[k])).join('')}</div>`;
  const labelFields=`<div class="nt-stack">${numeric('Nutrition values below are for (g)','basis',values.basis??100)}${macroFields}</div>`;
  section.hidden=false;
  section.innerHTML=`<div class="nt-top"><h2 tabindex="-1">${old?'Edit entry':isPlanned()?'Plan a portion':'Log a portion'}</h2><button type="button" class="quiet-button" data-nt="canceledit">Close</button></div>
  <form data-nt-form="entry" data-unit="${serving?'serving':'grams'}" data-package-mode="${byPackage?'serving':packaged?'grams':''}" class="nt-stack">
   <p class="muted nt-note">${isPlanned()?'Planning for':'Food log for'} ${prettyDay(selectedDay)}</p>
   ${field('Food name','name',values.name,'maxlength="100" required')}
   ${packaged?`<div class="nt-days" role="group" aria-label="Measure barcode food by">
    <button type="button" class="secondary-button" data-nt="package-serving" aria-pressed="${byPackage}">By serving</button>
    <button type="button" class="secondary-button" data-nt="package-grams" aria-pressed="${!byPackage}">By grams</button>
   </div>`:''}
   ${manual?`<div class="nt-days" role="group" aria-label="Measure food by">
    <button type="button" class="secondary-button" data-nt="measure-grams" aria-pressed="${!serving}">By grams</button>
    <button type="button" class="secondary-button" data-nt="measure-serving" aria-pressed="${serving}">By serving</button>
   </div>`:''}
   ${manual&&!serving?'<div data-nt-estimate hidden><button type="button" class="secondary-button" data-nt="use-estimate">Use nutrition estimate</button></div>':''}
   ${amountFields}
   ${packaged?`<p class="muted nt-note">${byPackage?'Use the grams printed next to one serving, not the whole package.':'Enter the amount you ate in grams. Choose By serving to use the package’s serving size.'}</p>
    <details class="nt-scan-options"${NUTRI.some(k=>values[k]===undefined||values[k]==='')?' open':''}><summary>Nutrition label details</summary><div class="nt-scan-options-body">${labelFields}</div></details>`:
    `<p class="muted nt-note">${serving&&estimate?.url?`Canadian menu data: <a href="${esc(estimate.url)}" target="_blank" rel="noopener noreferrer">${esc(estimate.source)}</a>. ${esc(estimate.note)}`:serving?'Enter the calories and macros for one serving. If the numbers are for the whole recipe and you ate it all, enter 1.':estimate?.url?`Estimate from <a href="${esc(estimate.url)}" target="_blank" rel="noopener noreferrer">${esc(estimate.source)}</a>.${estimate.approximate?` Portion estimated at ${estimate.grams} g. You can adjust it.`:''} ${esc(estimate.note)}`:'Use the nutrition numbers for the label’s reference weight, not your portion.'}</p>${macroFields}`}
   <label class="nt-field">Meal<select name="meal">${MEALS.map(m=>`<option${m===(old?.value.meal||reuse?.meal||values.meal||'Lunch')?' selected':''}>${m}</option>`).join('')}</select></label>
   <output class="nt-portion" aria-live="polite"></output><p class="nt-error" data-nt-error role="alert"></p>
   <button class="primary-button">${old?'Save changes':isPlanned()?'Plan food':'Log food'}</button>
   ${old?'<button type="button" class="quiet-button nt-remove" data-nt="remove">Delete this entry</button>':''}
   </form>`;
  updatePortion(section.querySelector('form'));
  section.querySelector('h2').focus();
 }
 function updatePortion(f){
  const out=f.querySelector('output');if(!out)return;
  try{
   const raw=get(f),serving=f.dataset.unit==='serving';
   const item=food({...raw,name:raw.name||'Food',basis:serving?1:raw.basis,unit:f.dataset.unit});
   const measured=f.dataset.packageMode==='serving';
   const amount=measured?barcodePortionGrams(raw.servingGrams,raw.barcodeServings):serving?raw.servings:raw.grams;
   out.textContent=`Your portion: ${sumLine(portion(item,amount))}${measured?` · ${rounded(amount,'grams')} g`:''}`;
  }
  catch{out.textContent='Enter your portion to see its totals.';}
 }
 async function lookupFood(input,packagedOnly=false){
  if(saving)return;
  closeCamera();stopLookup();const ticket=requestVersion;
  const restaurant=packagedOnly?null:restaurantLookup(input);
  if(restaurant){
   if(restaurant.match){status('');editor(restaurant.match.item,null,null,restaurant.match);return;}
   showRestaurants(restaurant.suggestions,restaurant.guide);
   searchStatus(restaurant.suggestions.length?(restaurant.typo?'Did you mean one of these menu items?':'Choose the exact item and size.'):'No verified exact match. Use the restaurant’s menu or paste its nutrition facts.');
   if(!restaurant.suggestions.length){
    const paste=root.querySelector('[data-nt-import]');paste.open=true;
    const name=paste.querySelector('[name="restaurant-name"]');
    if(!name.value.trim())name.value=String(input).trim().slice(0,100);
   }
   return;
  }
  const parsed=searchQuantity(input);
  if(!parsed){searchStatus('Enter a food with a valid positive amount.');return;}
  if(!packagedOnly){
   const estimate=commonFood(input);
   if(estimate){status('');editor(estimate.item,null,null,estimate);return;}
   let generic;
   try{generic=await genericFoodSearch(input,{fuzzy:false});}catch{/* Packaged search still works without the catalogue. */}
   if(dead||ticket!==requestVersion)return;
   if(generic?.items.length){
    showEstimates(generic.items,input);searchStatus('Choose the closest match. Results use average nutrition values.');return;
   }
   const corrections=commonFoodSuggestions(input);
   if(corrections.length){showEstimates(corrections,input);searchStatus('Did you mean this? Check the food before logging.');return;}
   try{generic=await genericFoodSearch(input);}catch{/* Keep the existing online fallback. */}
   if(dead||ticket!==requestVersion)return;
   if(generic?.typo){showEstimates(generic.items,input);searchStatus('Did you mean one of these? Check the food before logging.');return;}
   if(/\b(?:cooked|cuit|cuite)\b/.test(parsed.query)&&/\b(?:rice|riz)\b/.test(parsed.query)){
    searchStatus('No cooked match. Use the prepared nutrition values, not the dry rice label.');return;
   }
  }
  searchPortion=parsed;
  let url;
  try{url=foodSearchUrl(parsed.query);}catch(e){searchStatus(e.message);return;}
  const cached=nameCache.get(url.href);
  if(cached&&Date.now()-cached.time<600000){showMatches(cached.items);searchStatus(cached.items.length?'Pick the product that matches your package.':'No complete match. Try the brand or scan the barcode.');return;}
  if(!navigator.onLine){searchStatus('You’re offline. Use Recent foods or Add manually.');return;}
  controller=new AbortController();const signal=controller.signal;
  const timer=setTimeout(()=>controller?.signal===signal&&controller.abort(),9000);
  searchStatus('Searching Open Food Facts…');
  try{
   const response=await fetch(url,{signal,referrerPolicy:'no-referrer',credentials:'omit'});
   if(dead||ticket!==requestVersion)return;
   if(response.status===429){searchStatus('Food search is busy. Try again shortly or add it manually.');return;}
   if(!response.ok)throw Error('Search unavailable.');
   const payload=await response.json();if(dead||ticket!==requestVersion)return;
   const items=searchMatches(payload,parsed.query);
   if(nameCache.size>=12)nameCache.delete(nameCache.keys().next().value);
   nameCache.set(url.href,{items,time:Date.now()});
   showMatches(items);
   searchStatus(items.length?'Pick the product that matches your package.':'No complete match. Try the brand or scan the barcode.');
  }catch{if(!dead&&ticket===requestVersion)searchStatus('Food search is unavailable. Try the barcode or add it manually.');}
  finally{clearTimeout(timer);if(controller?.signal===signal)controller=null;}
 }
 async function lookup(input){
  closeCamera();stopLookup();const ticket=requestVersion;
  let code;
  try{code=barcode(input);}catch(e){status(e.message);return;}
  root.querySelector('#nt-code').value=code;
  try{
   const local=(await listNutrition()).find(x=>x.key===fkey(code));
   if(dead||ticket!==requestVersion)return;
   if(local&&(local.value.servingGrams||local.value.source!=='off'||!navigator.onLine)){status('Found on this device.');editor(local.value);return;}
   const showCached=()=>{if(!local)return false;status('Found on this device. Check your package for its serving weight.');editor(local.value);return true;};
   if(!navigator.onLine){status('You’re offline. Add this label manually; STRYVEX will remember its barcode.');editor({code});return;}
   controller=new AbortController();const signal=controller.signal;
   const timer=setTimeout(()=>controller?.signal===signal&&controller.abort(),8500);
   status('Looking up this package…');
   try{
    const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields=code,product_name,nutriments,nutrition_data_per,product_quantity_unit,quantity,serving_size,serving_quantity,serving_quantity_unit',{signal,referrerPolicy:'no-referrer',credentials:'omit'});
    if(dead||ticket!==requestVersion)return;
    if(response.status===404){if(showCached())return;status('No match. Enter the nutrition label once and reuse it next time.');editor({code});return;}
    if(!response.ok)throw Error('Lookup unavailable.');
    const result=await response.json();if(dead||ticket!==requestVersion)return;
    const match=fromProduct(result,code);
    if(local){
     if(!match?.servingGrams){showCached();return;}
     status('Found on this device. Check the serving size on the package.');
     editor({...local.value,servingGrams:match.servingGrams});return;
    }
    status(match?'Found on Open Food Facts. Check the package before logging.':'No reliable gram-based match. Enter the values from your label.');
    editor(match||{code});
   }catch(err){if(!dead&&ticket===requestVersion&&showCached())return;throw err;}finally{clearTimeout(timer);}
  }catch{if(!dead&&ticket===requestVersion){status('Online lookup didn’t finish. You can enter the label manually.');editor({code});}}
 }
 async function camera(){
  closeCamera();stopLookup();const version=cameraVersion;
  if(!navigator.mediaDevices?.getUserMedia){const more=root.querySelector('.nt-scan-options');if(more)more.open=true;status('Camera unavailable here. Use a photo or type the barcode.');return;}
  const area=root.querySelector('[data-nt-camera]');area.hidden=false;
  const video=area.querySelector('video');
  status('Point the rear camera at the barcode.');
  try{
   const {scanner}=await import('./vendor/nutritionScanner.js');if(dead||version!==cameraVersion)return;
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
   if(dead||version!==cameraVersion){stream.getTracks().forEach(t=>t.stop());return;}
   video.srcObject=stream;
   const reader=scanner();
   try{
    const next=await reader.decodeFromStream(stream,video,(result,_err,controls)=>{
     if(!result||dead||version!==cameraVersion)return;
     let code;try{code=barcode(result.getText());}catch{return;}
     controls.stop();lookup(code);
    });
    if(dead||version!==cameraVersion)next.stop();else control=next;
   }catch(err){stream.getTracks().forEach(t=>t.stop());throw err;}
  }catch{if(!dead&&version===cameraVersion){closeCamera();const more=root.querySelector('.nt-scan-options');if(more)more.open=true;status('Couldn’t open the camera. You can scan a photo or type the barcode.');}}
 }
 async function photo(file){
  if(!file)return;closeCamera();stopLookup();const ticket=requestVersion;
  if(file.size>20*1024*1024){status('Choose a barcode image under 20 MB.');return;}
  const url=URL.createObjectURL(file);
  try{
   status('Reading photo on this device…');
   const {scanner}=await import('./vendor/nutritionScanner.js');
   const result=await scanner().decodeFromImageUrl(url);
   if(!dead&&ticket===requestVersion)await lookup(result.getText());
  }catch{if(!dead&&ticket===requestVersion)status('No barcode found in the photo. Try a sharp, well-lit close-up or enter the digits.');}
  finally{URL.revokeObjectURL(url);}
 }
 let saving=false;
 root.addEventListener('invalid',e=>{const details=e.target.closest('details');if(details)details.open=true;},true);
 root.addEventListener('submit',async e=>{
  const f=e.target,kind=f.dataset.ntForm;if(!kind)return;e.preventDefault();e.stopPropagation();
  if(kind==='lookup'){await lookup(get(f).barcode);return;}
  if(kind==='food-search'){await lookupFood(get(f)['food-query']);return;}
  if(kind==='restaurant-paste'){
   if(saving)return;
   const error=f.querySelector('[data-nt-paste-error]');
   try{
    const v=get(f), item=parseRestaurantFacts(v.facts,v['restaurant-name']);
    closeCamera();stopLookup();error.textContent='';
    status('Review the values from the restaurant before saving.');
    editor(item,null,null,{servings:1});
   }catch(e){error.textContent=e.message||'Couldn’t read these nutrition facts.';}
   return;
  }
  if(saving)return;saving=true;
  try{
   const data=get(f);
   if(kind==='repeat'){
     const meal=previousMeals(records,selectedDay)[Number(data.source)];
     const selected=new FormData(f).getAll('items').map(i=>entry({...meal.items[Number(i)],meal:data.meal,date:selectedDay}));
     if(!selected.length)return;
     const existing=dayItems().filter(r=>r.value.meal===data.meal);
     if(existing.some(({value})=>selected.some(v=>v.food.name===value.food.name))&&!confirm('This meal already includes one of these foods. Add another portion?'))return;
     await addMeal(selected);
     await refresh(selected.length+(selected.length===1?' food':' foods')+' added to '+data.meal+'.');
     root.querySelector('.nt-log')?.scrollIntoView({block:'nearest'});
     return;
   }
   if(kind==='goals'){
     try{await saveSetting(GOAL_KEY,goal(data));}
     catch(error){f.querySelector('[role=alert]').textContent=error.message;return;}
     await refresh('Daily targets saved.');
     root.querySelector('.nt-summary')?.scrollIntoView({block:'start'});
     return;
   }
   const unchanged=(barcodeDraft?.original.source??draftFood?.source)==='off'&&['name','basis',...NUTRI].every(k=>k==='name'?data[k].trim()===(barcodeDraft?.original??draftFood)[k]:Number(data[k].replace(',','.'))===(barcodeDraft?.original??draftFood)[k]);
   const serving=f.dataset.unit==='serving';
   const measured=f.dataset.packageMode==='serving';
   const amount=measured?{grams:barcodePortionGrams(data.servingGrams,data.barcodeServings),barcodeServings:data.barcodeServings}:serving?{servings:data.servings}:{grams:data.grams};
   const checked=entry({date:selectedDay,meal:data.meal,...amount,food:{...data,basis:serving?1:data.basis,unit:f.dataset.unit,code:draftFood?.code,servingGrams:data.servingGrams??draftFood?.servingGrams,source:unchanged?'off':'manual'}});
   const editing=Boolean(editKey), planned=isPlanned();
   const key=editKey||'nutrition:entry:'+crypto.randomUUID();
   await saveSetting(key,checked);
   if(checked.food.code)try{await saveSetting(fkey(checked.food.code),checked.food);}catch{/* Entry is already saved. */}
   await refresh(editing?'Food entry updated.':planned?'Food added to your plan.':'Food logged.');
  }catch(err){if(kind==='entry'||kind==='repeat')error(err.message);else status(err.message);}
  finally{saving=false;}
 });
 const estimateForDraft=form=>{
  const data=get(form);
  if(NUTRI.some(key=>String(data[key]).trim()))return null;
  return commonFood(data.name);
 };
 root.addEventListener('input',e=>{
  if(e.target?.id==='nt-food-query'){stopLookup();return;}
  const f=e.target.closest('[data-nt-form="entry"]');if(!f)return;
  error('');updatePortion(f);
  const hint=f.querySelector('[data-nt-estimate]');
  if(hint)hint.hidden=!estimateForDraft(f);
 });
 function selectDay(date,control){
  if(saving||!validDate(date)){
   const calendar=root.querySelector('#nt-day');if(calendar)calendar.value=selectedDay;return;
  }
  const today=localDate();
  if(date===selectedDay&&lastToday===today)return;
  lastToday=today;
  selectedDay=date;
  paint();
  root.querySelector(control)?.focus({preventScroll:true});
 }
 root.addEventListener('change',e=>{
  if(e.target.id==='nt-day')selectDay(e.target.value,'#nt-day');
  if(e.target.matches('[data-nt-photo]')){const file=e.target.files?.[0];e.target.value='';photo(file);}
 });
 root.addEventListener('click',async e=>{
  const b=e.target.closest('[data-nt]');if(!b)return;e.stopPropagation();
  if(!loaded)return;
  const kind=b.dataset.nt;
  try{
   if(saving)return;
   if(kind==='prev-date'||kind==='next-date')selectDay(dayOffset(selectedDay,kind==='prev-date'?-1:1),`[data-nt="${kind}"]`);
   if(kind==='targets'){
     const goals=root.querySelector('.nt-goals');
     goals.open=true;goals.querySelector('input').focus();
   }
   if(kind==='repeat-meal')repeatMeal();
   if(kind==='quick'){
     closeCamera();stopLookup();status('');
     editor({name:'Quick macros',unit:'serving',servings:1});
     const form=root.querySelector('[data-nt-form="entry"]');
     form.querySelector('[name=servings]').closest('label').hidden=true;
     form.querySelector('.nt-note').textContent='Enter totals for one portion. Rename it to reuse later.';
     form.querySelector('[name=kcal]').focus();
   }
   if(kind==='widget-sync'||kind==='widget-share'){
    const widgetStatus=root.querySelector('[data-nt-widget-status]');
    if(saving){widgetStatus.textContent='Wait for your changes to finish saving, then try again.';return;}
    if(selectedDay!==localDate()){selectDay(localDate(),'[data-nt="today"]');return;}
    if(kind==='widget-share'){
     try{
      await navigator.share({text:nutritionWidgetCopyText(records)});
     }catch(err){
      if(err?.name!=='AbortError')widgetStatus.textContent='Sharing didn’t open. Use Copy widget totals instead.';
     }
     return;
    }
    try{
     await navigator.clipboard.writeText(nutritionWidgetCopyText(records));
     widgetStatus.textContent='Copied. In Scriptable, run STRYVEX Nutrition and tap Paste today’s totals.';
    }catch{
     widgetStatus.textContent='Couldn’t copy totals. Reopen STRYVEX and try again.';
    }
    return;
   }
   if(kind==='apply'&&pendingPlan&&!saving){saving=true;try{await saveSetting(GOAL_KEY,pendingPlan);pendingPlan=null;await refresh('Maintenance targets saved.');}finally{saving=false;}}
   if(kind==='today'||kind==='tomorrow')selectDay(kind==='today'?localDate():localTomorrow(),`[data-nt="${kind}"]`);
   if(kind==='use-estimate'&&!saving){
    const f=b.closest('form'), estimate=estimateForDraft(f);if(!estimate)return;
    const previous=get(f);
    if(previous.grams.trim()){estimate.grams=previous.grams;estimate.approximate=false;}
    editor(estimate.item,null,{meal:previous.meal},estimate);
   }
   if(kind==='pick-estimate'&&!saving){
    const result=estimateMatches[Number(b.dataset.match)];if(!result)return;
    stopLookup();closeCamera();status('');editor(result.item,null,null,result);
   }
   if(kind==='pick-restaurant'&&!saving){
    const result=restaurantMatches[Number(b.dataset.match)];if(!result)return;
    stopLookup();closeCamera();status('');editor(result.item,null,null,result);
   }
   if(kind==='search-packaged'&&!saving){await lookupFood(b.dataset.query,true);return;}
   if(kind==='pick-food'&&!saving){
    const result=matches[Number(b.dataset.match)];if(!result)return;
    const p=searchPortion, picked=packagedSearchPortion(result,p);
    stopLookup();closeCamera();
    if(picked){
     status('Check that this matches your package.');
     if(picked.servings!==undefined)editor(result.item,null,{barcodeServings:picked.servings},null,false,'serving');
     else editor(result.item,null,{grams:picked.grams},null,false,'grams');
    }else if(p?.amount!==null&&p?.amount!==undefined){
     status('This product doesn’t have a verified weight for that measure. Use grams or the package serving size.');
     editor(result.item,null,null,null,false,'grams');
    }else{
     status('Check the package and choose your portion.');
     editor(result.item);
    }
   }
   if(kind==='camera'){searchStatus('');camera();}
   if(kind==='closecamera'){closeCamera();status('Camera closed.');}
   if(kind==='manual'){closeCamera();stopLookup();status('');manualDrafts={};editor({},null,null,null,true);}
   if((kind==='package-grams'||kind==='package-serving')&&!saving&&barcodeDraft){
    const f=b.closest('form'), previous=get(f), next=kind==='package-grams'?'grams':'serving';
    if(f.dataset.packageMode===next)return;
    const values={...draftFood,...previous};
    if(next==='grams'){
     try{values.grams=barcodePortionGrams(previous.servingGrams,previous.barcodeServings);}catch{values.grams='';}
    }else if(previous.grams&&values.servingGrams){
     const raw=Number(previous.grams.replace(',','.'))/Number(String(values.servingGrams).replace(',','.'));
     const count=Math.round(raw*100)/100;
     try{values.barcodeServings=barcodePortionGrams(values.servingGrams,count)===Number(previous.grams.replace(',','.'))?count:'';}catch{values.barcodeServings='';}
    }else if(previous.grams)values.barcodeServings='';
    editor(values,barcodeDraft.old,barcodeDraft.reuse,null,false,next);
    root.querySelector(`[data-nt="${kind}"]`)?.focus();
   }
   if((kind==='measure-grams'||kind==='measure-serving')&&!saving){
    const f=b.closest('form'), previous=get(f), next=kind==='measure-grams'?'grams':'serving';
    if(f.dataset.unit===next)return;
    manualDrafts[f.dataset.unit]=previous;
    editor({...manualDrafts[next],name:previous.name,meal:previous.meal,unit:next},null,null,null,true);
    root.querySelector(`[data-nt="${kind}"]`)?.focus();
   }
   if(kind==='canceledit'){root.querySelector('[data-nt-editor]').hidden=true;editKey=null;draftFood=null;root.querySelector('[data-nt="manual"]')?.focus();}
   if(kind==='edit'||kind==='reuse'){closeCamera();stopLookup();const row=records.find(x=>x.key===b.dataset.key);if(row)editor(row.value.food,kind==='edit'?row:null,kind==='reuse'?row.value:null);}
   if(kind==='remove'&&editKey&&!saving&&confirm('Delete this food entry?')){await deleteNutritionEntry(editKey);await refresh('Food entry deleted.');}
  }catch(err){status(err.message);}
 });
 shell('<p class="muted" role="status">Loading your food log…</p>');
 refresh().catch(()=>{if(!dead)shell('<p role="alert">Nutrition storage could not be opened. Reopen STRYVEX and try again.</p>');});
 return ()=>{dead=true;stopLookup();stopCamera();document.removeEventListener('visibilitychange',onVisibility);};
}
