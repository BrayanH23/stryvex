export const NUTRI = ['kcal','protein','fat','carbs'];
export const LABEL = {kcal:'Calories',protein:'Protein',fat:'Fat',carbs:'Carbs'};
export const MEALS = ['Breakfast','Lunch','Dinner','Snack'];
export const GOAL_KEY = 'nutrition:goals';
const digits = /^\d+(?:[.,]\d{1,2})?$/;
function num(value,min,max){
 const text=String(value??'').trim();
 if(!digits.test(text))throw Error('Enter a valid number (up to two decimals).');
 const n=Number(text.replace(',','.'));
 if(!Number.isFinite(n)||n<min||n>max)throw Error(`Use a value between ${min} and ${max}.`);
 return n;
}
export function barcode(value){
 let s=String(value??'').trim();
 if(!/^(?:\d{8}|\d{12,14})$/.test(s)) throw Error('Enter all 8, 12, 13 or 14 barcode digits.');
 let sum=0;
 for(let i=s.length-2,f=3;i>=0;i--,f=4-f)sum+=Number(s[i])*f;
 if((10-sum%10)%10!==Number(s.at(-1)))throw Error('The barcode check digit does not match. Try scanning again.');
 if(s.length===13&&s[0]==='0')s=s.slice(1);
 return s;
}
export function localDate(date=new Date()){
 const pad=n=>String(n).padStart(2,'0');
 return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}
export function localTomorrow(date=new Date()){
 const next=new Date(date);
 next.setDate(next.getDate()+1);
 return localDate(next);
}
export function validDate(s){
 return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
}
export function goal(value){
 if(!value||typeof value!=='object')throw Error('Invalid targets.');
 return Object.fromEntries(NUTRI.map(k=>[k,num(value[k],k==='kcal'?1:0,k==='kcal'?12000:1500)]));
}
export function planFragment(hash){
 const m=/^#nutrition\?targets=(\d{1,5}),(\d{1,4}),(\d{1,4}),(\d{1,4})$/.exec(hash);
 if(!m)return null;
 try{return goal(Object.fromEntries(NUTRI.map((k,i)=>[k,m[i+1]])));}catch{return null;}
}
export function food(v){
 const name=typeof v?.name==='string'?v.name.trim():'';
 if(!name||name.length>100)throw Error('Enter a food name (up to 100 characters).');
 if(v.unit!==undefined&&v.unit!=='grams'&&v.unit!=='serving')throw Error('Choose grams or servings.');
 const serving=v.unit==='serving';
 const basis=serving?num(v.basis,1,1):num(v.basis,0.1,3000);
 const nutrients=Object.fromEntries(NUTRI.map(k=>[k,num(v[k],0,k==='kcal'?(serving?12000:27000):3000)]));
 if(serving&&(v.code||v.source==='off'))throw Error('Barcode foods use grams.');
 if(!serving&&(nutrients.kcal>basis*9.5+2||NUTRI.slice(1).some(k=>nutrients[k]>basis+1)))throw Error('These values don’t fit the reference weight. Check the label and serving size.');
 const code=v.code?barcode(v.code):null;
 const servingGrams=code&&v.servingGrams!==undefined&&String(v.servingGrams).trim()!==''?num(v.servingGrams,0.1,3000):null;
 return {name,basis,...nutrients,code,source:v.source==='off'?'off':'manual',...(serving?{unit:'serving'}:{}),...(servingGrams?{servingGrams}:{})};
}
export function barcodePortionGrams(servingGrams,servings){
 const weight=num(servingGrams,0.1,3000), count=num(servings,0.01,100);
 return num(Math.round(weight*count*100)/100,0.1,3000);
}
function servingWeight(p){
 const label=String(p.serving_size??'').trim().toLowerCase();
 if(label&&/\d\s*[×x*]\s*\d|[×x]\s*\d|\b(?:pack|package|container|emballage|paquet)\b|\d\s*(?:-|–|\/)[ ]*\d|\bper 100\b/.test(label))return null;
 const hits=[...label.matchAll(/(?:^|[ (])(\d+(?:[.,]\d{1,2})?)\s*(?:g|grams?|grammes?)(?=[ ).,;]|$)/g)];
 const structured=String(p.serving_quantity_unit??'').trim().toLowerCase();
 if(hits.length>1||structured&&!/^(?:g|grams?|grammes?)$/.test(structured))return null;
 try{
  const parsed=hits.length?num(hits[0][1],0.1,3000):null;
  const reported=structured&&p.serving_quantity!=null?num(p.serving_quantity,0.1,3000):null;
  return parsed&&reported&&parsed!==reported?null:parsed??reported;
 }catch{return null;}
}
export function fromProduct(response,code){
 if(response?.status!==1||!response.product)return null;
 const p=response.product,n=p.nutriments;
 if(!n||typeof p.product_name!=='string'||!p.product_name.trim())return null;
 const isVolume=v=>typeof v==='string'&&/(?:^|[\d\s(])(?:[mcd]?l|millilit(?:er|re)s?|lit(?:er|re)s?|fl\.?\s*oz)\b/i.test(v.trim());
 if([p.product_quantity_unit,p.serving_quantity_unit,p.nutrition_data_per,p.serving_size,p.quantity].some(isVolume))return null;
 const keys=['energy-kcal_100g','proteins_100g','fat_100g','carbohydrates_100g'];
 if(keys.some(k=>typeof n[k]!=='number'||!Number.isFinite(n[k])))return null;
 try{return food({name:p.product_name.trim().slice(0,100),basis:100,code,source:'off',servingGrams:servingWeight(p)??undefined,...Object.fromEntries(NUTRI.map((k,i)=>[k,Math.round(n[keys[i]]*100)/100]))});}catch{return null;}
}
export function entry(v){
 if(!validDate(v?.date)||!MEALS.includes(v.meal))throw Error('Choose a valid date and meal.');
 const item=food(v.food), serving=item.unit==='serving';
 if((serving&&v.grams!==undefined)||(!serving&&v.servings!==undefined))throw Error('Use the portion unit that matches this food.');
 const amount=serving?{servings:num(v.servings,0.01,100)}:{grams:num(v.grams,0.1,3000)};
 let barcodeServings;
 if(v.barcodeServings!==undefined){
  if(!item.servingGrams||serving)throw Error('Enter the weight of one serving.');
  barcodeServings=num(v.barcodeServings,0.01,100);
  if(barcodePortionGrams(item.servingGrams,barcodeServings)!==amount.grams)throw Error('The serving count and grams don’t match.');
 }
 return {date:v.date,meal:v.meal,...amount,food:item,...(barcodeServings===undefined?{}:{barcodeServings})};
}
export const entryAmount=value=>value.food.unit==='serving'?value.servings:value.grams;
export function portion(f,amount){
 const serving=f.unit==='serving';
 const scale=num(amount,serving?0.01:0.1,serving?100:3000)/f.basis;
 return Object.fromEntries(NUTRI.map(k=>[k,f[k]*scale]));
}
export function totals(entries){
 const sum={kcal:0,protein:0,fat:0,carbs:0};
 for(const e of entries){const p=portion(e.food,entryAmount(e));for(const k of NUTRI)sum[k]+=p[k];}
 return sum;
}
export function validateNutritionSetting(key,value){
 if(key===GOAL_KEY)return goal(value);
 if(/^nutrition:entry:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key))return entry(value);
 if(/^nutrition:barcode:\d{8,14}$/.test(key)){
  const f=food(value);if(key!=='nutrition:barcode:'+f.code)throw Error('Invalid cached food barcode.');return f;
 }
 throw Error('Invalid nutrition record.');
}

export function previousMeals(records, destination) {
  const groups=new Map();
  for(const {key,value} of records){
    if(!key.startsWith('nutrition:entry:')||value.date>=destination)continue;
    const id=value.date+':'+value.meal;
    if(!groups.has(id))groups.set(id,{date:value.date,meal:value.meal,items:[]});
    groups.get(id).items.push(value);
  }
  return [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||MEALS.indexOf(a.meal)-MEALS.indexOf(b.meal)).slice(0,40);
}
