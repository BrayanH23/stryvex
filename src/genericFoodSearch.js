import {food} from './nutritionModel.js';
import {readFoodQuantity,validPortion} from './commonFoods.js';
import {typoScore} from './nutritionTypos.js';

const source='Health Canada (Canadian Nutrient File)';
const url='https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109';
let pending;
const ignored=new Set(['a','of','de','du','des','d','au','aux','the','le','la','les','l','and','et']);
const normalized=t=>String(t).toLowerCase().replace(/œ/g,'oe').normalize('NFKD').replace(/\p{M}/gu,'')
 .replace(/[^a-z0-9%.,]+/g,' ').replace(/[.,](?!\d)/g,' ').replace(/(\d)\s+%/g,'$1%').trim();
const word=t=>t.replace(/(\d),(\d)/g,'$1.$2').replace(/ies$/,'y').replace(/(ch|sh|x|z|potato|tomato)es$/,'$1').replace(/(?<=.{3})s$/,'');
const tokens=t=>normalized(t).split(/\s+/).filter(v=>v&&!ignored.has(v)).map(word);
const cooked=['cooked','boiled','roasted','baked','grilled','steamed','broiled','fried','poached','stewed','cuit','cuite','bouilli','bouillie','roti','rotie','grille','grillee','vapeur','frit','frite','poche','pochee','braise','braisee'];
const raw=['raw','cru','crue','uncooked','unprepared','dry','sec','seche'];
const prepared=new Set([...cooked,...raw,'canned','conserve','fresh','frais','fraiche','dried','seche','freeze','frozen','surgele','surgelée','toasted','smoked','fumé']);
const equivalent=new Map([['cooked',cooked],['cuit',cooked],['cuite',cooked],['raw',['raw','cru','crue','uncooked']],['uncooked',raw],['cru',['raw','cru','crue','uncooked']],['crue',['raw','cru','crue','uncooked']],['yoghurt',['yogurt']],['yogourt',['yogurt','yogourt','yaourt']],['yaourt',['yogurt','yogourt','yaourt']]]);
const protectedToken=new Set(['without','sans','with','avec','extra','light','lite','whole','entier','plain','nature','low','unsweetened','unsalted',...prepared]);
const sizes={small:'small',petit:'small',petite:'small',medium:'medium',moyen:'medium',moyenne:'medium',large:'large',gros:'large',grosse:'large',grand:'large',grande:'large',jumbo:'jumbo'};
const sizeOf=text=>{const ws=tokens(text);const pos=ws.findIndex(w=>sizes[w]);return pos<0?null:(pos>0&&ws[pos-1]==='extra'?'extra ':'')+sizes[ws[pos]];};
const countWords=new Set(['fruit','egg','oeuf','piece','clove','gousse','berry','apple','banana','orange','pear','peach','plum','apricot','grape','cherry','lemon','lime','kiwi','avocado','tomato','potato','carrot','onion','pepper','radish','cucumber','mushroom','strawberry','raspberry','blackberry','blueberry','broccoli','celery','beet','date','fig','bean','nut','seed','kernel','tortilla','cracker','cookie','muffin','pancake','waffle','bagel','bun','roll','patty','sausage','breast','thigh','drumstick','fillet','shrimp','olive','rib','hamburger','burger','biscuit','sandwich','chop','taco','spear','slice','stalk','sprig','leaf','stick','bar','scoop','can','bottle']);
const aliases={slice:['slice','tranche'],clove:['clove','gousse'],piece:['piece','morceau'],scoop:['scoop','dip','mesurette'],serving:['serving','portion'],can:['can','cannette'],bottle:['bottle','bouteille'],bar:['bar','barre'],stick:['stick','batonnet'],fillet:['fillet','filet'],leaf:['leaf','feuille'],stalk:['stalk','tige'],sprig:['sprig','brin'],handful:['handful','poignee']};
const vol={tsp:5,tbsp:15,cup:250};
function parse(input){
 const p=readFoodQuantity(input);
 if(!p)return null;
 const metric=p.unit==='ml'||p.unit==='grams';
 if(p.amount!==null&&(!Number.isFinite(p.amount)||p.amount<(metric?0.1:0.01)||p.amount>3000))return null;
 let words=tokens(p.query), size=null;
 if(p.unit==='count'||aliases[p.unit]){
  // Keep sizes in food names unless this actually requests a counted measure.
  size=sizeOf(p.query);
  if(size)words=words.filter((w,i)=>!sizes[w]&&!(size.startsWith('extra ')&&w==='extra'&&sizes[words[i+1]]));
 }
 if(!words.length)return null;
 return {...p,words,size};
}
export const searchQuantity=input=>parse(input);

function buildIndex({foods,measures}){
 const lookup=new Map(Object.entries(measures).map(([id,[en,fr]])=>{
  const volume=/^(\d+(?:\.\d+)?)\s*ml$/i.exec(en)?.[1];
  const count=/^(1\/2|[1-9]\d*)\s+(.+)$/.exec(en);
  const base=count?count[2].split('(')[0].trim():'';
  const words=tokens(base);
  return [+id,{en,fr,volume:volume?+volume:null,count:count?(count[1]==='1/2'?0.5:+count[1]):null,words,size:sizeOf(base),bare:count&&words.length===1&&!!sizes[words[0]]}];
 }));
 return foods.map(([id,group,en,fr,macros,weights])=>{
  const names=[en,fr].map(name=>({name,ws:tokens(name),head:tokens(name.split(',')[0])}));
  return {id,group,names,macros,weights:weights.map(([mid,g])=>[lookup.get(mid),g])};
 });
}
function gramsFor(row,p){
 if(p.unit==='grams')return {g:p.amount};
 if(p.amount===null)return {};
 const ml=p.unit==='ml'?p.amount:(vol[p.unit]??0)*p.amount;
 if(ml){
  const ranked=row.weights.filter(([m])=>m.volume).sort(([a],[b])=>Math.abs(Math.log(a.volume/ml))-Math.abs(Math.log(b.volume/ml)));
  if(ranked.length){const [[m,g]]=ranked;return {g:g*ml/m.volume,measure:m};}
  return {};
 }
 const named=aliases[p.unit];
 const options=row.weights.filter(([m])=>m.count&&m.words.length&&(p.size?m.size===p.size:(!m.size||p.unit==='count'&&m.size==='medium'))&&
  (named?m.words.some(w=>named.includes(w)):m.bare||m.words.some(w=>countWords.has(w))));
 // Prefer a documented medium fruit/vegetable over an unspecified size.
 const medium=!p.size&&!named&&[9,11].includes(row.group)?options.filter(([m])=>m.size==='medium'):[];
 const pool=medium.length?medium:options;
 // Two distinct definitions (e.g. thin vs thick slice) need a user-supplied weight.
 if(!pool.length)return {};
 const [[m,g]]=pool;
 const per=g/m.count;
 if(pool.some(([pm,pg])=>Math.abs(pg/pm.count-per)>Math.max(1,per*0.04)))return {};
 return {g:per*p.amount,measure:m};
}
function rankName({name,ws,head},p,fuzzy){
 const list=p.words;
 // An ingredient listed only as absent is not a match for that ingredient.
 if(!list.some(w=>['without','sans','no'].includes(w))&&
    name.split(/[,;]/).some(part=>/\b(?:without|sans|no)\b/.test(normalized(part))&&
      tokens(part.split(/\b(?:without|sans|no)\b/i).at(-1)).some(w=>list.includes(w))))return -Infinity;
 let corrections=0;
 for(const x of list){
  if(ws.includes(x)||(equivalent.get(x)||[]).some(t=>ws.includes(t))||
   x==='rolled'&&ws.includes('large')&&ws.includes('flake')||
   x==='salted'&&ws.includes('salt')&&ws.includes('added')&&!/no salt|without salt/i.test(name))continue;
  if(!fuzzy||corrections||x.length<5||protectedToken.has(x)||!ws.some(w=>w.length>=5&&!protectedToken.has(w)&&Number.isFinite(typoScore(x,w))))return -Infinity;
  corrections++;
 }
 if(fuzzy&&!corrections)return -Infinity;
 if(list.some(x=>cooked.includes(x))&&!list.some(x=>raw.includes(x))&&ws.some(x=>raw.includes(x)))return -Infinity;
 if(list.some(x=>raw.includes(x))&&!list.some(x=>cooked.includes(x))&&ws.some(x=>cooked.includes(x)))return -Infinity;
 const exact=ws.join(' ')===list.join(' '), heads=list.filter(x=>head.includes(x)).length;
 const requested=token=>list.includes(token);
 const variants=['fried','breaded','battered','tender','nugget','seasoned','marinated','mcdonald','sandwich','with','avec','flavored','flavoured','fruit','vegetable','garniture','saveur'];
 const variation=variants.filter(w=>ws.includes(w)&&!requested(w)).length;
 return (exact?18:0)+heads*3-Math.max(0,ws.length-list.length)*0.8-variation*5-corrections*10;
}
function results(index,p,fuzzy){
 const ranked=[];
 for(const row of index){
  const scores=row.names.map(x=>rankName(x,p,fuzzy));
  const i=scores[1]>scores[0]?1:0, score=scores[i];
  if(!Number.isFinite(score))continue;
  const {g,measure}=gramsFor(row,p);
  const grams=validPortion(g)?Math.round(g*100)/100:'';
  ranked.push({row,i,score:score+(grams?2:0),grams,measure});
 }
 ranked.sort((a,b)=>b.score-a.score||a.row.id-b.row.id);
 const used=new Set();
 const hits=[];
 for(const {row,i,grams,measure} of ranked){
  const title=row.names[i].name;
  if(used.has(title))continue;
  used.add(title);
  const [kcal,protein,fat,carbs]=row.macros;
  try{
   const item=food({name:title.slice(0,100),basis:100,kcal,protein,fat,carbs});
   const approximate=p.unit!=='grams'&&Boolean(grams);
   const note=grams?(measure?`Based on the reference for “${i?measure.fr:measure.en}.”`:''):
    p.amount!==null?'No reliable weight for that measure. Enter grams to see your portion.':'Enter the amount you ate in grams.';
   hits.push({item,grams,url,source,approximate,note,portionLabel:grams&&p.amount!==null?`${p.amount} ${p.unit==='count'?'×':p.unit==='grams'?'g':p.unit}`:null});
   if(hits.length===6)break;
  }catch{/* Skip rows that do not fit the application's data bounds. */}
 }
 return hits;
}
export async function genericFoodSearch(input,{fuzzy=true}={}){
 const p=parse(input);
 if(!p||p.words.map(w=>w.length).reduce((a,b)=>a+b,0)<3)return {items:[],typo:false};
 pending??=import('./cnfData.js').then(buildIndex).catch(error=>{pending=null;throw error;});
 const index=await pending;
 const exact=results(index,p,false);
 if(exact.length||!fuzzy)return {items:exact,typo:false};
 const items=results(index,p,true);
 return {items,typo:items.length>0};
}
