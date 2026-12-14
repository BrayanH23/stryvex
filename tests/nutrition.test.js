import assert from 'node:assert/strict';
import test from 'node:test';
import { barcode, entry, food, fromProduct, goal, localTomorrow, planFragment, portion, totals, validDate, validateNutritionSetting } from '../src/nutritionModel.js';
const yogurt={name:'Example yoghurt',basis:175,kcal:140,protein:16,fat:3,carbs:12};
const serves=(grams)=>entry({date:'2028-02-29',meal:'Lunch',grams,food:yogurt});
test('gram portions use the label reference weight and sum before rounding',()=>{
 assert.equal(portion(food(yogurt),125).kcal,100);
 assert.equal(Math.round(portion(food(yogurt),125).protein*10)/10,11.4);
 assert.equal(totals([serves(125),serves(50)]).protein,16);
 assert.equal(totals([]).kcal,0);
 assert.throws(()=>serves('1e2'));
 assert.throws(()=>serves(''));
 assert.equal(serves('125,5').grams,125.5);
});
test('validate GTIN lengths and checksums and normalize UPC from EAN-13',()=>{
 assert.equal(barcode(' 036000291452 '),'036000291452');
 assert.equal(barcode('0036000291452'),'036000291452');
 assert.equal(barcode('3017620422003'),'3017620422003');
 assert.throws(()=>barcode('036000291453'));
 assert.throws(()=>barcode('foo/036000291452'));
});
test('only use reliable gram-based Open Food Facts nutrition including genuine zeros',()=>{
 const p={product_name:'Test food',nutriments:{'energy-kcal_100g':75,proteins_100g:0,fat_100g:3,carbohydrates_100g:12}};
 const response={status:1,product:p};
 assert.equal(fromProduct(response,'3017620422003').protein,0);
 assert.equal(fromProduct({...response,product:{...p,serving_size:'250 ml'}},'3017620422003'),null);
 assert.equal(fromProduct({status:1,product:{...p,nutriments:{fat_100g:2}}},'3017620422003'),null);
 assert.equal(fromProduct({status:0},'3017620422003'),null);
});
test('nutrition goals and backup records are bounded and valid',()=>{
 const g={kcal:2400,protein:150,fat:60,carbs:315};
 assert.deepEqual(planFragment('#nutrition?targets=2400,150,60,315'),g);
 assert.equal(planFragment('#nutrition?targets=2400,150,x,315'),null);
 assert.deepEqual(validateNutritionSetting('nutrition:goals',g),goal(g));
 assert.equal(validDate('2026-02-29'),false);
 assert.throws(()=>validateNutritionSetting('nutrition:entry:invalid',serves(125)));
 assert.throws(()=>validateNutritionSetting('nutrition:barcode:036000291452',{...yogurt,code:'3017620422003'}));
 assert.throws(()=>food({...yogurt,kcal:99999}));
});

test('tomorrow follows the local calendar at midnight and across month and year boundaries',()=>{
 const start=new Date(2026,11,31,23,58);
 assert.equal(localTomorrow(start),'2027-01-01');
 assert.equal(start.getDate(),31);
 assert.equal(localTomorrow(new Date(2028,1,28,23,58)),'2028-02-29');
 assert.equal(localTomorrow(new Date(2026,2,7,23,58)),'2026-03-08');
});

test('a prelogged lunch stays on its chosen date when validated for backup',()=>{
 const future=serves(150);
 const result=validateNutritionSetting('nutrition:entry:f0000000-0000-4000-8000-000000000000',future);
 assert.deepEqual(result,future);
 assert.equal(result.date,'2028-02-29');
 assert.equal(result.meal,'Lunch');
});
