import assert from 'node:assert/strict';
import test from 'node:test';
import {foodSearchUrl,searchMatches,packagedSearchPortion} from '../src/nutritionSearch.js';
import {portion} from '../src/nutritionModel.js';

const sample={
 code:'0670524080606',product_name:'Greek yogurt 2%',brands:['xx:Example'],
 nutrition_data_per:'100g',nutriments:{'energy-kcal_100g':80,proteins_100g:10,fat_100g:2,carbohydrates_100g:5}
};
test('food search sends only a normalized English or French food query and fixed search parameters',()=>{
 const url=foodSearchUrl('  Yogourt   grÉc 2%  ');
 assert.equal(url.origin,'https://search.openfoodfacts.org');
 assert.equal(url.searchParams.get('q'),'yogourt grec 2%');
 assert.equal(url.searchParams.get('langs'),'fr,en');
 const untrusted=foodSearchUrl('brand:tes*t&grams=150');
 assert.deepEqual([...untrusted.searchParams.keys()],['q','langs','fields','page_size']);
 assert.throws(()=>foodSearchUrl('   % '));
});

test('search suggestions favour matching Canadian products and scale the selected food to grams',()=>{
 const alt={...sample,code:'4335619061347',product_name:'Yogourt grec 2%',countries:['en:canada']};
 const wrong={...sample,code:'3017620422003',product_name:'Yogourt grec 0%',countries:['en:canada']};
 const result=searchMatches({hits:[wrong,sample,alt,alt]},'grec yogourt 2%');
 assert.equal(result.length,3);
 assert.equal(result[0].item.code,alt.code);
 assert.equal(result[1].name,sample.product_name);
 assert.equal(result[0].brand,'Example');
 assert.deepEqual(portion(result[0].item,150),{kcal:120,protein:15,fat:3,carbs:7.5});
});

test('search rejects missing macros, volume-based, obsolete and invalid items without inventing values',()=>{
 const missing={...sample,nutriments:{...sample.nutriments,proteins_100g:null}};
 const zero={...sample,nutriments:{...sample.nutriments,fat_100g:0}};
 const hits=[null,missing,{...sample,serving_size:'100mL'},{...sample,quantity:'1 L'},{...sample,nutrition_data_per:'100ml'},{...sample,obsolete:true},{...sample,code:''},zero];
 const matches=searchMatches({hits},'yogurt');
 assert.equal(matches.length,1);
 assert.equal(matches[0].item.fat,0);
 assert.throws(()=>searchMatches({error:'unavailable'},'yogurt'));
});

test('branded portions use only the stated serving or an explicitly equivalent unit',()=>{
 const [result]=searchMatches({hits:[{...sample,product_name:'Example snack',serving_size:'2 bars (42 g)'}]},'example snack');
 assert.deepEqual(result.servingMeasure,{unit:'bar',amount:2});
 assert.deepEqual(packagedSearchPortion(result,{unit:'bar',amount:3}),{grams:63,servings:1.5});
 assert.deepEqual(packagedSearchPortion(result,{unit:'serving',amount:1/3}),{grams:14});
 assert.deepEqual(packagedSearchPortion(result,{unit:'grams',amount:37.125}),{grams:37.13});
 assert.equal(packagedSearchPortion(result,{unit:'cup',amount:1}),null);
 assert.equal(packagedSearchPortion(result,{unit:'count',amount:1}),null);
 assert.equal(packagedSearchPortion(result,{unit:'serving',amount:999}),null);
 const [unknown]=searchMatches({hits:[{...sample,serving_size:'42 g'}]},'example snack');
 assert.equal(packagedSearchPortion(unknown,{unit:'bar',amount:1}),null);
 assert.deepEqual(packagedSearchPortion(unknown,{unit:'serving',amount:2}),{grams:84,servings:2});
});
