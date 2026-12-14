import assert from 'node:assert/strict';
import test from 'node:test';
import {restaurantLookup,parseRestaurantFacts} from '../src/restaurantNutrition.js';
import {restaurantMenus} from '../src/restaurantMenus.js';
import {portion} from '../src/nutritionModel.js';
import {commonFood} from '../src/commonFoods.js';

const macros=match=>portion(match.item,match.servings);
test('official Canadian bagel and butter portions are added once, with French and quantity support',()=>{
 const single=restaurantLookup('1 protein bagel with butter from Tim Hortons').match;
 assert.deepEqual(macros(single),{kcal:340,protein:20,fat:10,carbs:45});
 assert.match(single.note,/280 kcal.*60 kcal/);
 assert.match(single.url,/cdn\.sanity\.io/);
 assert.equal(macros(restaurantLookup('2 protein bagels with butter from Tims').match).kcal,680);
 assert.equal(macros(restaurantLookup('1 bagel protéiné avec beurre chez Tim Hortons').match).kcal,340);
 assert.equal(macros(restaurantLookup('protein bagel without butter from Tim Hortons').match).kcal,280);
 assert.equal(restaurantLookup('protein bagel with extra butter from Tims').match,null);
 assert.equal(restaurantLookup('protein bagel without cheese from Tims').suggestions.length,0);
});
test('multiple chains have direct serving data and exact size or recipe remains explicit',()=>{
 assert.equal(Object.keys(restaurantMenus).length,6);
 assert.equal(macros(restaurantLookup('Big Mac from McDonald’s').match).kcal,570);
 assert.equal(macros(restaurantLookup('6-inch turkey breast from Subway').match).kcal,430);
 assert.equal(macros(restaurantLookup('footlong turkey breast from Subway').match).kcal,860);
 assert.equal(macros(restaurantLookup('Harveys Original Burger').match).kcal,380);
 assert.equal(macros(restaurantLookup('Poulet rôti poitrine chez St-Hubert').match).kcal,400);
 assert.equal(macros(restaurantLookup('Grande Iced Vanilla Protein Latte at Starbucks').match).protein,29);
 assert.equal(restaurantLookup('Venti iced vanilla protein latte at Starbucks').match,null);
 assert.ok(restaurantLookup('double double from tims').suggestions.length>=2);
 assert.equal(restaurantLookup('pizza from a local place').match,null);
 assert.equal(restaurantLookup('250 ml milk'),null);
});
test('external restaurant facts can be pasted without guessing missing or conflicting macros',()=>{
 const text='Calories: 340 kcal\nTotal Fat: 10 g\nSaturated Fat: 3 g\nTotal Carbohydrate: 45 g\nProtein: 20 g';
 assert.deepEqual(portion(parseRestaurantFacts(text,'Local dish'),1),{kcal:340,protein:20,fat:10,carbs:45});
 assert.equal(parseRestaurantFacts('Calories 1,090\nLipides 25,5 g\nGlucides 120 g\nProtéines 40 g','Menu').kcal,1090);
 assert.throws(()=>parseRestaurantFacts(text+'\nper 100 g','Local dish'));
 assert.throws(()=>parseRestaurantFacts(text+'\nProtein 40 g','Local dish'));
 assert.throws(()=>parseRestaurantFacts('Calories 400\nProtein 40 g','Local dish'));
 assert.throws(()=>parseRestaurantFacts(text+'\n1420 kJ','Local dish'));
});
test('explicit cooked rice uses a cooked reference, never a dry substitution',()=>{
 for(const query of ['160 g cooked basmati rice','160 g de riz basmati cuit']){
  const estimate=commonFood(query);
  assert.equal(estimate.grams,160);
  assert.equal(Math.round(portion(estimate.item,estimate.grams).kcal),210);
 }
 assert.equal(commonFood('160 g dry basmati rice'),null);
});
