import { food } from './nutritionModel.js';
import { typoScore } from './nutritionTypos.js';

const canada='https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/nutrient-data/table-6-dairy-foods-other-related-products-nutrient-value-some-common-foods-2008.html';
const usda=id=>`https://fdc.nal.usda.gov/food-details/${id}/nutrients`;
const milk=(name,aliases,kcal,protein,fat,carbs)=>({name,aliases,basis:258,kcal,protein,fat,carbs,cup:258,ml:258/250,url:canada,source:'Health Canada',note:'One Canadian metric cup is 250 mL.'});
const basic=(name,aliases,id,kcal,protein,fat,carbs,extra={})=>({name,aliases,basis:100,kcal,protein,fat,carbs,url:usda(id),source:'USDA FoodData Central',...extra});
const grainSource='https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/nutrient-data/table-2-breads-cereals-other-grain-products-nutrient-value-some-common-foods-2008.html';
const cookedRice=(name,aliases)=>({name,aliases,basis:83,kcal:109,protein:2,fat:0,carbs:24,cup:166,url:grainSource,source:'Health Canada',note:'Plain cooked rice. Estimated from the cooked white long-grain reference; use cooked weight. No oil or butter included.'});
const catalog=[
 cookedRice('Cooked basmati rice (estimate)',['cooked basmati rice','basmati rice cooked','plain cooked basmati rice','riz basmati cuit','basmati cuit']),
 cookedRice('Cooked white rice',['cooked white rice','white rice cooked','plain cooked white rice','cooked long grain white rice','riz blanc cuit','riz blanc a grains longs cuit']),
 basic('Whole egg (plain)',['egg','eggs','whole egg','whole eggs','raw egg','raw eggs','chicken egg','chicken eggs','oeuf','oeufs','oeuf entier','oeufs entiers'],171287,143,12.56,9.51,0.72,{sizes:{small:38,medium:44,large:50,'extra large':56,jumbo:63},defaultSize:'large',note:'Whole egg without the shell, using the raw reference. Log any cooking oil separately.'}),
 basic('Olive oil',['olive oil','extra virgin olive oil','virgin olive oil','evoo','huile d olive','huile d olive extra vierge','huile d olive vierge'],171413,884,0,100,0,{tsp:4.5,tbsp:13.5,note:'One teaspoon is approximately 4.5 g; one tablespoon is approximately 13.5 g.'}),
 basic('Hard-boiled egg',['hard boiled egg','hard boiled eggs','boiled egg','boiled eggs','oeuf dur','oeufs durs'],173424,155,12.58,10.61,1.12,{sizes:{large:50},defaultSize:'large'}),
 basic('Egg white',['egg white','egg whites','raw egg white','raw egg whites','blanc d oeuf','blancs d oeufs'],172183,52,10.9,0.17,0.73,{sizes:{large:33},defaultSize:'large',cup:243}),
 milk('2% milk',['2% milk','milk 2%','2 percent milk','2 per cent milk','lait 2%','lait a 2%','2% lait'],129,9,5,12),
 milk('1% milk',['1% milk','milk 1%','1 percent milk','lait 1%','lait a 1%'],108,9,3,13),
 basic('Clementine',['clementine','clementines','peeled clementine','clementine pelee'],168195,47,0.85,0.15,12.02,{sizes:{standard:74},defaultSize:'standard',note:'One standard fruit is estimated at 74 g without the peel. Use the peeled weight if you weigh it.'}),
 basic('Banana',['banana','bananas','banane','bananes'],173944,89,1.09,0.33,22.84,{sizes:{'extra small':81,small:101,medium:118,large:136,'extra large':152},defaultSize:'medium',note:'Edible weight, without the peel.'}),
 basic('Apple (with skin)',['apple','apples','pomme','pommes','apple with skin'],171688,52,0.26,0.17,13.81,{sizes:{'extra small':101,small:149,medium:182,large:223},defaultSize:'medium'}),
 basic('Blueberries',['blueberry','blueberries','bleuet','bleuets'],171711,57,0.74,0.33,14.49,{cup:148,note:'Cup weight is for whole berries.'}),
 basic('Plain Greek yogurt, approximately 2%',['2% greek yogurt','greek yogurt 2%','greek yoghurt 2%','2% greek yoghurt','yogourt grec 2%','grec yogourt 2%','yaourt grec 2%','greek yogourt 2%','plain greek yogurt 2%','2% plain greek yogurt','yogourt grec nature 2%'],170903,73,9.95,1.92,3.94,{note:'Plain low-fat Greek yogurt. Flavoured versions can differ.'}),
];
const SIZE={small:'small',petit:'small',petite:'small',petits:'small',petites:'small',medium:'medium',moyen:'medium',moyenne:'medium',moyens:'medium',moyennes:'medium',large:'large',gros:'large',grosse:'large',grosses:'large',grand:'large',grande:'large','extra large':'extra large','extra small':'extra small',jumbo:'jumbo'};
const sizePattern=new RegExp(`(?:^| )(extra large|extra small|${Object.keys(SIZE).filter(k=>!k.startsWith('extra ')).join('|')})(?= |$)`,'g');
const AMOUNT='(?:\\d+ +\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?|[.,]\\d+|a|an|une|un|one)';
const extraUnits='|kg|kilograms?|mg|milligrams?|oz|ounces?|lb|lbs|pounds?|l|liters?|litres?|slices?|tranches?|cloves?|gousses?|pieces?|morceaux|scoops?|mesurettes?|servings?|portions?|cans?|bottles?|bars?|sticks?|fillets?|filets?|leaves|leaf|feuilles?|stalks?|sprigs?|handfuls?|poignees?';
const UNIT='(?:g|grams?|grammes?|ml|millilitres?|milliliters?|cups?|tasses?|tsps?\\.?|teaspoons?|tbsps?\\.?|tablespoons?'+extraUnits+')';
const withUnit=new RegExp(`^(${AMOUNT}) *(${UNIT}) +(?:(?:of|de|du|des|d) +)?(.+)$`);
const trailingUnit=new RegExp(`^(.+?) +(${AMOUNT}) *(${UNIT})$`);
const withCount=new RegExp(`^(${AMOUNT}) +(.+)$`);
function clean(input){
 return String(input??'').slice(0,100).toLowerCase().replace(/œ/g,'oe')
  .replace(/[½¼¾⅓⅔⅛]/g,c=>' '+({'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8'})[c])
  .normalize('NFKD').replace(/\p{M}/gu,'')
  .replace(/\b(?:c\.?|cuillerees?|cuilleres?)\s+a\s+the\b/g,'tsp')
  .replace(/\b(?:c\.?|cuillerees?|cuilleres?)\s+a\s+soupe\b/g,'tbsp')
  .replace(/[’'\-]/g,' ').replace(/\s+/g,' ').replace(/(\d) +%/g,'$1%').trim();
}
function number(s){
 if(/^(?:a|an|un|une|one)$/.test(s))return 1;
 const pieces=s.split(' ');
 const read=x=>{const [a,b]=x.split('/');return b!==undefined?Number(a)/Number(b):Number(a.replace(',','.'));};
 return pieces.reduce((n,p)=>n+read(p),0);
}
function measure(value){
 if(/^(g|gram)/.test(value)&&!value.startsWith('gousse'))return ['grams',1];
 if(/^(ml|millilit)/.test(value))return ['ml',1];
 if(/^(kg|kilogram)/.test(value))return ['grams',1000];
 if(/^(mg|milligram)/.test(value))return ['grams',0.001];
 if(/^(oz|ounce)/.test(value))return ['grams',28.349523125];
 if(/^(lb|pound)/.test(value))return ['grams',453.59237];
 if(/^(?:l|liters?|litres?)$/.test(value))return ['ml',1000];
 if(/^(tsp|teaspoon)/.test(value))return ['tsp',1];
 if(/^(tbsp|tablespoon)/.test(value))return ['tbsp',1];
 if(/^(cup|tasse)/.test(value))return ['cup',1];
 const aliases={tranche:'slice',tranches:'slice',gousse:'clove',gousses:'clove',morceaux:'piece',
  mesurette:'scoop',mesurettes:'scoop',portion:'serving',portions:'serving',filet:'fillet',filets:'fillet',
  feuilles:'leaf',feuille:'leaf',leaves:'leaf',poignee:'handful',poignees:'handful'};
 return [aliases[value]??value.replace(/s$/,''),1];
}
export const invalidSign=input=>/(?:^|\s)[−-]\s*(?:\d|[.,]\d|[½¼¾⅓⅔⅛])/.test(String(input??''));
export function splitFoodPortion(input){
 const q=clean(input), leading=withUnit.exec(q), trailing=trailingUnit.exec(q);
 if(leading||trailing){
  const [amt,u,query]=leading?leading.slice(1):[trailing[2],trailing[3],trailing[1]];
  const [unit,multiplier]=measure(u);
  return {query,amount:number(amt)*multiplier,unit};
 }
 return {query:q,amount:null,unit:null};
}
// Preserve the search terms (including sizes) separately from the quantity.
export function readFoodQuantity(input){
 if(invalidSign(input))return null;
 const p=splitFoodPortion(input);
 if(!p.unit){
  const count=withCount.exec(p.query);
  if(count)return {query:count[2],amount:number(count[1]),unit:'count'};
 }
 return p;
}
export const validPortion=amount=>Number.isFinite(amount)&&amount>=0.1&&amount<=3000;
function readPortion(input){
 if(invalidSign(input))return null;
 const parsed=splitFoodPortion(input);
 let {query,amount,unit}=parsed, size=null;
 if(!unit){
  const count=withCount.exec(query);
  if(count){amount=number(count[1]);query=count[2];}
 }
 const sizes=[...query.matchAll(sizePattern)];
 if(sizes.length>1)return null;
 if(sizes.length){size=SIZE[sizes[0][1]];query=query.replace(sizePattern,' ').replace(/\s+/g,' ').trim();}
 return {query,amount,unit,size};
}
function estimate(hit,{amount,unit,size}){
 if(!hit||size&&!hit.sizes?.[size])return null;
 const byCount=hit.sizes?.[size||hit.defaultSize], standard=hit.cup??byCount;
 let grams;
 if(unit)grams=amount*(unit==='grams'?1:hit[unit]);
 else if(amount!==null)grams=amount*byCount;
 else grams=standard;
 // Foods without a documented serving weight still get their nutrients filled; the user supplies grams.
 if(!validPortion(grams)&&!(amount===null&&grams===undefined))return null;
 return {
  item:food(hit),grams:grams===undefined?'':Math.round(grams*100)/100,
  url:hit.url,source:hit.source,note:hit.note||'',approximate:unit!=='grams'&&grams!==undefined
 };
}

export function commonFood(input){
 const parsed=readPortion(input);
 return parsed?estimate(catalog.find(item=>item.aliases.includes(parsed.query)),parsed):null;
}
export function commonFoodSuggestions(input){
 const parsed=readPortion(input);
 if(!parsed||!parsed.query||catalog.some(item=>item.aliases.includes(parsed.query)))return [];
 const ranked=catalog.map(item=>({
  result:estimate(item,parsed),
  score:Math.min(...item.aliases.map(alias=>typoScore(parsed.query,alias)))
 })).filter(x=>x.result&&Number.isFinite(x.score)).sort((a,b)=>a.score-b.score);
 return ranked.filter(x=>x.score===ranked[0]?.score).slice(0,3).map(x=>x.result);
}
