import { food } from './nutritionModel.js';
import { restaurantMenus } from './restaurantMenus.js';
import { typoScore } from './nutritionTypos.js';

export const restaurantGuides={
 tims:{name:'Tim Hortons',aliases:['tim hortons','tim horton','timhortons','timmies','tims'],guide:'https://cdn.sanity.io/files/czqk28jt/prod_th_ca/147e592c99c865b50aca61832fa8ce3975cb0da5.pdf',edition:'July 2026'},
 subway:{name:'Subway',aliases:['subway'],guide:'https://media.subway.com/dam/urn:aaid:aem:261b4b3a-2da3-43c5-a5f6-77b529ebf134/original/as/CAN_Nutrition_ENG_9-16-26.pdf',edition:'October 2026'},
 harveys:{name:'Harvey’s',aliases:['harveys','harvey'],guide:'https://www.harveys.ca/en/nutrition.html'},
 sthub:{name:'St-Hubert',aliases:['st hubert','saint hubert','sthubert','st hub'],guide:'https://www.st-hubert.com/fr/informations-nutritionnelles.html'},
 starbucks:{name:'Starbucks',aliases:['starbucks'],guide:'https://www.starbucks.ca/menu'},
 mcd:{name:'McDonald’s',aliases:['mcdonalds','mcdonald','mcd','mcdo'],guide:'https://www.mcdonalds.com/ca/en-ca/about-our-food/nutrition-calculator.html'},
 aw:{name:'A&W',aliases:['a and w','a w','aw'],guide:'https://web.aw.ca/en/our-menu'},
 wendys:{name:'Wendy’s',aliases:['wendys','wendy'],guide:'https://order.wendys.com/ca/en/national/menu'},
 thai:{name:'Thai Express',aliases:['thai express','thaiexpress'],guide:'https://thaiexpress.ca/nutrition/'},
};
const norm=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’'®™]/g,'').replace(/(\d)\s*"/g,'$1 inch').replace(/[^a-z0-9., /]/g,' ').replace(/\s+/g,' ').trim();
const cleanName=v=>norm(v).replace(/\b(?:medium|moyen(?:ne)?)\b/g,'medium').replace(/\bpetit(?:e)?\b/g,'small').replace(/\s+/g,' ').trim();
const panels={
 'protein bagel':['bagel proteine','bagel aux proteines','protein bagels'],
 'plain bagel':['bagel nature','plain bagels'],
 'everything bagel':['bagel tout garni','everything bagels'],
 'double double coffee medium':['medium double double','medium double double coffee','double double medium','cafe deux deux moyen'],
 'double double coffee small':['small double double','small double double coffee','double double small','petit cafe deux deux'],
 'double double coffee large':['large double double','large double double coffee','double double large','grand cafe deux deux'],
 'world famous fries small':['small fries','petites frites'],
 'world famous fries medium':['medium fries','frites moyennes'],
 '6 chicken mcnuggets':['6 mcnuggets','6 piece mcnuggets','6 croquettes mcpoulet'],
 '10 chicken mcnuggets':['10 mcnuggets','10 piece mcnuggets'],
 'grande iced protein matcha':['iced protein matcha grande','matcha glace proteine grande','grande matcha glace proteine'],
 'butter':['beurre'],
 'plain cream cheese':['cream cheese','fromage a la creme nature','fromage a la creme'],
};
const extraWords={butter:'Butter',beurre:'Butter','plain cream cheese':'Plain Cream Cheese','cream cheese':'Plain Cream Cheese','fromage a la creme':'Plain Cream Cheese','fromage a la creme nature':'Plain Cream Cheese'};
const connectors=/\b(?:from|at|chez|de chez|de)\s*$/;
const orderWords=/^(?:(?:from|at|chez|de chez|de)\s+)|\s+(?:canada|ca)$/g;
const unsafeMatch=/\b(?:with|without|extra|light|combo|meal|avec|sans|double portion|plus)\b/;
const aliasSet=row=>{
 const normal=cleanName(row[0]);
 const aliases=[normal,...(row[6]||[]),...(panels[normal]||[])].map(cleanName);
 const bySize=/^(.*?) (small|medium|large|x large)$/.exec(normal);
 if(bySize)aliases.push(bySize[2]+' '+bySize[1]);
 return aliases;
};
function candidates(query){
 let text=cleanName(query);
 const list=[];
 const push=(line,qty=1)=>{if(line&&Number.isFinite(qty)&&qty>=.01&&qty<=100)list.push({line,qty});};
 push(text);
 const lead=/^(\d+(?:[.,]\d+)?|\d+\/\d+|a|an|un|une|one)\s*(?:x\s+|\s+)(.+)$/.exec(text);
 if(lead){
  const p=lead[1];
  const qty=/^(a|an|un|une|one)$/.test(p)?1:p.includes('/')?Number(p.split('/')[0])/Number(p.split('/')[1]):Number(p.replace(',','.'));
  push(lead[2],qty);
 }
 return list;
}
function serving(hit,chain,qty,addon=null){
 const [name,kcal,protein,carbs,fat,page]=hit, info=restaurantGuides[chain];
 const item=food({name:`${info.name} · ${name}${addon?' + '+addon[0]:''}`.slice(0,100),unit:'serving',basis:1,kcal:kcal+(addon?.[1]??0),protein:protein+(addon?.[2]??0),carbs:carbs+(addon?.[3]??0),fat:fat+(addon?.[4]??0)});
 const fixed=chain==='sthub'&&/poulet roti|brochette/.test(norm(name))?' Listed chicken portion only; sides and sauces are not included unless named.':'';
 return {item,servings:qty,url:page||info.guide,source:`${info.name} Canada${info.edition?' · '+info.edition:''}`,
  note:addon?`${name}: ${kcal} kcal + one standard ${addon[0].toLowerCase()} portion: ${addon[1]} kcal per bagel.`:`Standard menu serving.${fixed} Confirm changes or sides separately.`};
}
export function restaurantLookup(input){
 const q=norm(String(input??'').slice(0,120));
 if(!q)return null;
 let chain,query;
 for(const [key,guide] of Object.entries(restaurantGuides))for(const brand of guide.aliases){
  const endings=[brand,brand+' canada'];
  const end=endings.find(x=>q===x||q.endsWith(' '+x));
  const start=[...endings].reverse().find(x=>q===x||q.startsWith(x+' '));
  if(!chain&&end){chain=key;query=q.slice(0,-end.length).trim().replace(connectors,'').trim();}
  else if(!chain&&start){chain=key;query=q.slice(start.length).trim().replace(orderWords,'').trim();}
 }
 if(!chain){
  // Explicit restaurant syntax must never fall back to a similarly named grocery item.
  if(/\b(?:from|chez|at)\s+[a-z]/.test(q))return {guide:null,match:null,suggestions:[]};
  return null;
 }
 const info=restaurantGuides[chain],menu=restaurantMenus[chain]||[];
 const options=candidates(query);
 for(const {line,qty} of options){
  const exact=menu.filter(r=>aliasSet(r).includes(cleanName(line)));
  if(exact.length===1)return {guide:info,match:serving(exact[0],chain,qty),suggestions:[]};
  if(chain==='tims'){
   const noButter=/^(.+)\s+(?:no butter|without butter|sans beurre)$/.exec(line);
   if(noButter){
    const base=menu.find(r=>aliasSet(r).includes(cleanName(noButter[1]))&&/ Bagel$/.test(r[0]));
    if(base)return {guide:info,match:serving(base,chain,qty),suggestions:[]};
   }
   const split=/^(.+)\s+(?:with|avec)\s+(.+)$/.exec(line);
   if(split&&extraWords[split[2]]){
    const base=menu.find(r=>aliasSet(r).includes(cleanName(split[1]))&&/ Bagel$/.test(r[0]));
    const extra=menu.find(r=>r[0]===extraWords[split[2]]);
    if(base&&extra)return {guide:info,match:serving(base,chain,qty,extra),suggestions:[]};
   }
  }
 }
 const line=options.at(-1)?.line||'';
 const qty=options.at(-1)?.qty||1;
 const words=line.split(' ').filter(w=>w.length>1&&w!=='sub');
 const suggestions=(!line||!words.length||unsafeMatch.test(line))?[]:menu.filter(row=>aliasSet(row).some(a=>words.every(w=>a.split(' ').includes(w)))).slice(0,6).map(row=>serving(row,chain,qty));
 if(suggestions.length)return {guide:info,match:null,suggestions};
 // Preserve the restaurant and exact modifier; do not guess a size, sides, or recipe.
 const add=chain==='tims'?/^(.+) (?:with|avec) (.+)$/.exec(line):null;
 const extra=add&&extraWords[add[2]]?menu.find(row=>row[0]===extraWords[add[2]]):null;
 const base=extra?add[1]:line;
 if(!base||unsafeMatch.test(base))return {guide:info,match:null,suggestions:[]};
 const ranked=menu.filter(row=>!extra||/ Bagel$/.test(row[0])).map(row=>({
  row,score:Math.min(...aliasSet(row).map(alias=>typoScore(base,alias)))
 })).filter(x=>Number.isFinite(x.score)).sort((a,b)=>a.score-b.score);
 return {guide:info,match:null,typo:ranked.length>0,suggestions:ranked.filter(x=>x.score===ranked[0]?.score).slice(0,4).map(({row})=>serving(row,chain,qty,extra))};
}

export function parseRestaurantFacts(input,name){
 let s=String(input??'').slice(0,4000).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
 if(/(?:per|pour|par)\s+100\s*(?:g|ml)\b/.test(s))throw Error('Paste values for one menu serving, not per 100 g or 100 mL.');
 s=s.replace(/\b(?:saturated fat|trans fat|gras satures?|gras trans|calories from fat)\b/g,'___');
 const labels={kcal:'(?:calories?|energy|energie)',protein:'(?:proteins?|proteines?)',carbs:'(?:(?:total\\s+)?carbohydrates?|carbs?|glucides)',fat:'(?:(?:total\\s+)?(?:fat|lipides?)|gras\\s+total)'};
 const number='(\\d+(?:[.,]\\d+)?)';
 const out={};
 for(const [key,label] of Object.entries(labels)){
  const suffix=key==='kcal'?'(?:\\s*(?:kcal|cals?|calories?))?(?![\\d.,])':'\\s*g\\b';
  const after=[...s.matchAll(new RegExp(`\\b${label}\\b[\\s:()]*${number}${suffix}`,'g'))];
  const before=after.length?[]:[...s.matchAll(new RegExp(`\\b${number}${key==='kcal'?'':'\\s*g'}\\s+${label}\\b`,'g'))];
  const values=[...new Set([...after,...before].map(m=>Number(key==='kcal'&&/^[1-9]\d?,\d{3}$/.test(m[1])?m[1].replace(',',''):m[1].replace(',','.'))))];
  if(values.length!==1)throw Error('Paste one serving with clearly labelled calories, protein, total carbs, and fat.');
  out[key]=values[0];
 }
 if(/\bkj\b/.test(s))throw Error('Paste the calories (kcal) line, without the kilojoules value.');
 return food({name,unit:'serving',basis:1,...out});
}
