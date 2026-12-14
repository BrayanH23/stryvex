import { fromProduct } from './nutritionModel.js';

const fields=['code','obsolete','product_name','product_name_fr','product_name_en','brands','countries','quantity','nutriments','nutrition_data_per','product_quantity_unit','serving_size','serving_quantity_unit'];
const normalized=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}%., ]/gu,' ').replace(/\s+/g,' ').trim();

export function foodSearchUrl(value){
 const query=normalized(String(value??'').slice(0,100));
 if(!/[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(query))throw Error('Enter at least two letters or numbers.');
 const url=new URL('https://search.openfoodfacts.org/search');
 url.search=new URLSearchParams({q:query,langs:'fr,en',fields:fields.join(','),page_size:'24'});
 return url;
}

const asText=(value,max)=>typeof value==='string'?value.replace(/\s+/g,' ').trim().slice(0,max):'';
const brands=value=>(Array.isArray(value)?value:[value]).map(v=>asText(v,60).replace(/^[a-z]{2}:/i,'')).filter(Boolean).slice(0,2).join(', ');
const variant=value=>[...normalized(value).matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(([,n])=>Number(n.replace(',','.')));

export function searchMatches(payload,query){
 if(!Array.isArray(payload?.hits))throw Error('Unexpected food search response.');
 const desired=variant(query);
 const seen=new Set(), results=[];
 for(const [order,p] of payload.hits.slice(0,40).entries()){
  if(!p||typeof p!=='object'||p.obsolete===true||typeof p.code!=='string')continue;
  const name=[p.product_name,p.product_name_fr,p.product_name_en].map(v=>asText(v,100)).find(Boolean);
  if(!name)continue;
  const brand=brands(p.brands), label=brand&&!normalized(name).includes(normalized(brand))?`${name} · ${brand}`:name;
  const item=fromProduct({status:1,product:{...p,product_name:label}},p.code);
  if(!item?.code||seen.has(item.code))continue;
  seen.add(item.code);
  const canada=Array.isArray(p.countries)&&p.countries.includes('en:canada');
  const advertised=variant([name,p.product_name_en,p.product_name_fr].filter(x=>typeof x==='string').join(' '));
  // A country match should not promote an explicitly different fat percentage.
  const score=(desired.length?(desired.some(x=>advertised.includes(x))?2:advertised.length?-2:0):0)+(canada?1:0);
  results.push({item,name,brand,canada,score,order});
 }
 return results.sort((a,b)=>b.score-a.score||a.order-b.order).slice(0,6).map(({item,name,brand,canada})=>({item,name,brand,canada}));
}
