import assert from 'node:assert/strict';
import test from 'node:test';
import { commonFood, commonFoodSuggestions } from '../src/commonFoods.js';
import { portion } from '../src/nutritionModel.js';
import { restaurantLookup } from '../src/restaurantNutrition.js';

test('clementines support fruit count, French and peeled grams',()=>{
 const c=commonFood('1 clementine');
 assert.equal(c.grams,74);
 assert.equal(Math.round(portion(c.item,c.grams).kcal),35);
 assert.equal(commonFood('2 clémentines').grams,148);
 assert.equal(commonFood('100 g de clémentines').grams,100);
 assert.equal(commonFood('une clémentine').grams,74);
});
test('local spelling suggestions preserve amount and do not autocorrect the exact search',()=>{
 assert.equal(commonFood('2 clemntines'),null);
 assert.equal(commonFoodSuggestions('2 clemntines')[0].grams,148);
 assert.equal(commonFoodSuggestions('125 g de clémentnie')[0].grams,125);
 assert.equal(commonFoodSuggestions('1 medium egs')[0].grams,44);
 assert.equal(commonFoodSuggestions('160 g dry basmati rice').length,0);
 assert.equal(commonFoodSuggestions('160 g cooked brown rice').length,0);
 assert.equal(commonFoodSuggestions('1% milk').length,0);
 assert.equal(commonFoodSuggestions('3% milk').length,0);
 assert.equal(commonFoodSuggestions('clementine juice').length,0);
 assert.equal(commonFoodSuggestions('0 clementne').length,0);
});
test('restaurant typo suggestions keep restaurant, quantity and supported add-on',()=>{
 const r=restaurantLookup('2 protien bagels with butter from Tim Hortons');
 assert.equal(r.match,null);
 assert.equal(r.typo,true);
 assert.equal(portion(r.suggestions[0].item,r.suggestions[0].servings).kcal,680);
 assert.equal(restaurantLookup('protein bagel with extra buter from Tim Hortons').suggestions.length,0);
 assert.equal(restaurantLookup('Big Macc from McDonald’s').suggestions[0].item.kcal,570);
});
