import assert from 'node:assert/strict';
import test from 'node:test';
import { barcodePortionGrams, entry, fromProduct, portion, totals, validateNutritionSetting } from '../src/nutritionModel.js';
const code='068200478340';
const product={product_name:'Marble Snack',serving_size:'1 unité (21 g)',serving_quantity:21,serving_quantity_unit:'g',
 nutriments:{'energy-kcal_100g':428.571428571429,proteins_100g:23.8095238095238,fat_100g:33.3333333333333,carbohydrates_100g:0}};
const from=(overrides={})=>fromProduct({status:1,product:{...product,...overrides}},code);
test('marble snack uses 21 g for one serving and retains zero carbs',()=>{
 const f=from(), grams=barcodePortionGrams(f.servingGrams,1), n=portion(f,grams);
 assert.equal(grams,21);
 assert.equal(Math.round(n.kcal),90);
 assert.equal(Math.round(n.protein),5);
 assert.equal(Math.round(n.fat),7);
 assert.equal(n.carbs,0);
 assert.equal(barcodePortionGrams(f.servingGrams,'0,5'),10.5);
 assert.equal(barcodePortionGrams(f.servingGrams,2),42);
 assert.throws(()=>barcodePortionGrams(0,1));
 assert.throws(()=>barcodePortionGrams(21,0));
 assert.throws(()=>barcodePortionGrams(42,100));
});
test('the package count or weight is never inferred as a serving',()=>{
 for(const serving_size of ['20 x 21g','20 servings','20 pack (420 g)','21 g / 30 g']){
  assert.equal(from({serving_size,serving_quantity:undefined}).servingGrams,undefined);
 }
 assert.equal(from({serving_quantity:22}).servingGrams,undefined);
 assert.equal(from({serving_size:'20 servings',serving_quantity:undefined,serving_quantity_unit:undefined,quantity:'420 g'}).servingGrams,undefined);
 assert.equal(from({serving_quantity:undefined}).servingGrams,21);
 assert.equal(from({serving_size:'',serving_quantity:21}).servingGrams,21);
 assert.equal(from({serving_size:'1 cup (250 mL)'}),null);
});
test('saved serving count and legacy gram-only entries keep exact totals through backup',()=>{
 const f=from(), common={date:'2026-12-14',meal:'Snack',food:f};
 const saved=entry({...common,grams:21,barcodeServings:1});
 const gramOnly=entry({...common,grams:21});
 const key='nutrition:entry:f0000000-0000-4000-8000-000000000000';
 assert.deepEqual(validateNutritionSetting(key,saved),saved);
 assert.deepEqual(validateNutritionSetting('nutrition:barcode:'+code,f),f);
 assert.deepEqual(totals([saved]),totals([gramOnly]));
 assert.equal(gramOnly.barcodeServings,undefined);
 assert.throws(()=>entry({...common,grams:42,barcodeServings:1}));
});
