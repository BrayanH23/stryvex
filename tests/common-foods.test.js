import assert from 'node:assert/strict';
import test from 'node:test';
import {commonFood,splitFoodPortion} from '../src/commonFoods.js';
import {portion} from '../src/nutritionModel.js';
const macros=(text)=>{const {item,grams}=commonFood(text);return portion(item,grams);};

test('one medium egg uses the edible 44g reference and fills all four nutrition fields',()=>{
 assert.equal(commonFood('1 medium egg').grams,44);
 assert.equal(commonFood('un œuf moyen').grams,44);
 assert.equal(commonFood('2 small eggs').grams,76);
 assert.equal(commonFood('1/2 hard-boiled egg').grams,25);
 const v=macros('1 medium egg');
 assert.deepEqual(Object.values(v).map(x=>Number(x.toFixed(1))),[62.9,5.5,4.2,0.3]);
});
test('milk accepts metric cups, mL, French and fraction portions without confusing 2% for a quantity',()=>{
 assert.deepEqual(macros('1 cup 2% milk'),{kcal:129,protein:9,fat:5,carbs:12});
 assert.deepEqual(macros('250ml 2% milk'),macros('1 tasse de lait 2 %'));
 assert.equal(macros('½ cup 2% milk').kcal,64.5);
 assert.equal(macros('1 1/2 cups 2% milk').kcal,193.5);
 assert.equal(commonFood('2% milk').grams,258);
});
test('generic estimates only match supported foods, and grams are separable from branded search words',()=>{
 assert.equal(commonFood('grec yogourt 2%').grams,'');
 assert.equal(commonFood('150 g grec yogourt 2%').grams,150);
 assert.equal(commonFood('grec yogourt 2% 150 g').grams,150);
 assert.equal(commonFood('1 medium egg with butter'),null);
 assert.equal(commonFood('1/0 cup 2% milk'),null);
 assert.equal(commonFood('150g liberty greek yogurt 2%'),null);
 assert.deepEqual(splitFoodPortion('150g liberté yogurt 2%'),{query:'liberte yogurt 2%',amount:150,unit:'grams'});
 assert.deepEqual(splitFoodPortion('2% milk'),{query:'2% milk',amount:null,unit:null});
});
