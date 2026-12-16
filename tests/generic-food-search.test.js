import test from 'node:test';
import assert from 'node:assert/strict';
import {genericFoodSearch,searchQuantity} from '../src/genericFoodSearch.js';
import {commonFood} from '../src/commonFoods.js';
import {portion} from '../src/nutritionModel.js';
import {foods} from '../src/cnfData.js';

test('the general catalogue has thousands of sourced foods, with edible amounts and macros',async()=>{
 assert.ok(foods.length>5900);
 for(const [q,name,range] of [
  ['1 tbsp peanut butter',/peanut butter/i,[14,19]],
  ['2 slices whole wheat bread',/bread.*whole wheat/i,[50,80]],
  ['1/2 cup cooked chickpeas',/chickpeas.*boiled/i,[75,100]],
  ['½ cup uncooked quinoa',/quinoa.*dry/i,[80,100]],
  ['2 cloves garlic',/^garlic, raw/i,[5,7]],
  ['3 strawberries',/^strawberry, raw/i,[30,42]],
  ['1 medium orange',/^orange.*raw/i,[110,155]],
  ['1 c. à soupe de sirop d’érable',/sirop d.érable/i,[18,23]],
  ['1/2 cup rolled oats',/oats.*large flakes.*dry/i,[45,65]],
  ['2 medium peaches',/^peach, raw/i,[260,320]],
 ]){
  const r=await genericFoodSearch(q);
  const first=r.items[0];
  assert.ok(first,q);
  assert.match(first.item.name,name,q);
  assert.ok(first.grams>=range[0]&&first.grams<=range[1],q+': '+first.grams);
  assert.match(first.source,/Health Canada/);
  assert.ok(Object.values(portion(first.item,first.grams)).every(Number.isFinite));
 }
});

test('keeps exact weights, count/size, measures and food states distinct',async()=>{
 const cooked=await genericFoodSearch('150 g cooked chicken breast');
 assert.equal(cooked.items[0].grams,150);
 assert.match(cooked.items[0].item.name,/roasted|stewed|cooked/i);
 assert.ok(cooked.items.every(r=>!/\b(?:raw|uncooked)\b/i.test(r.item.name)));
 const raw=await genericFoodSearch('4 oz raw chicken breast');
 assert.equal(raw.items[0].grams,113.4);
 assert.ok(raw.items.every(r=>!/\b(?:roasted|stewed|cooked)\b/i.test(r.item.name)));
 assert.equal(searchQuantity('0,25 kg plain chicken').amount,250);
 assert.equal(searchQuantity('150g cottage cheese 2%').query,'cottage cheese 2%');
 assert.equal(searchQuantity('3 medium oranges').size,'medium');
 assert.equal(commonFood('4 medium eggs').grams,176);
 assert.equal(commonFood('1 tsp olive oil').grams,4.5);
});

test('verifiable records and clearly marked suggestions; blank portion where data is unavailable',async()=>{
 assert.equal(searchQuantity('-2 tsp honey'),null);
 assert.equal(searchQuantity('1/0 tsp honey'),null);
 assert.deepEqual((await genericFoodSearch('2 scoops Good Protein chocolate')).items,[]);
 const r=await genericFoodSearch('2 handfuls peanuts');
 assert.ok(r.items.length);
 assert.ok(r.items.every(x=>x.grams===''&&!x.item.name.includes('without peanuts')));
 const miss=await genericFoodSearch('1 tsp cinnnamon');
 assert.equal(miss.typo,true);
 assert.match(miss.items[0].item.name,/cinnamon/i);
 assert.ok(miss.items[0].grams>0);
});
