import assert from 'node:assert/strict';
import test from 'node:test';
import {entry,entryAmount,portion,totals} from '../src/nutritionModel.js';
import {validateBackup} from '../src/backup.js';

const meal={date:'2027-01-15',meal:'Breakfast'};
const recipe={unit:'serving',name:'Fictional one-serving recipe',basis:1,kcal:500,protein:30,fat:20,carbs:50};
const weighed={name:'Fictional weighed food',basis:100,kcal:100,protein:10,fat:1,carbs:10};

test('a homemade serving needs no weight and supports fractions beside existing gram entries',()=>{
 const whole=entry({...meal,food:recipe,servings:1});
 const half=entry({...meal,food:recipe,servings:'0,5'});
 const grams=entry({...meal,food:weighed,grams:150});
 assert.equal('grams' in whole,false);
 assert.equal('servings' in grams,false);
 assert.deepEqual(portion(whole.food,entryAmount(whole)),{kcal:500,protein:30,fat:20,carbs:50});
 assert.deepEqual(portion(half.food,entryAmount(half)),{kcal:250,protein:15,fat:10,carbs:25});
 assert.deepEqual(totals([half,grams]),{kcal:400,protein:30,fat:11.5,carbs:40});
});

test('backup validation accepts old weights and new servings; rejects mixed, missing and invalid units',()=>{
 const old=entry({...meal,food:weighed,grams:110});
 const v=entry({...meal,food:recipe,servings:0.25});
 const data={app:'FORGE',version:1,sessions:[],settings:[
  {key:'nutrition:entry:11111111-1111-1111-1111-111111111111',value:old},
  {key:'nutrition:entry:22222222-2222-2222-2222-222222222222',value:v}
 ]};
 assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(data))),data);
 assert.throws(()=>entry({...meal,food:recipe,servings:1,grams:100}));
 assert.throws(()=>entry({...meal,food:recipe,grams:100}));
 assert.throws(()=>entry({...meal,food:weighed,servings:1}));
 assert.throws(()=>entry({...meal,food:recipe,servings:0}));
 assert.throws(()=>entry({...meal,food:{...recipe,basis:100},servings:1}));
 assert.throws(()=>entry({...meal,food:{...recipe,unit:'cups'},servings:1}));
});
