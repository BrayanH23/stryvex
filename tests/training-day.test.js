import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyFuel, fuelMarkup, repTargets, targetStrip } from '../src/trainingDay.js';
import { exercises } from '../src/program.js';

test('home shows the local day, scales portions, and ignores planned foods for tomorrow', () => {
  const food = { basis: 100, kcal: 100, protein: 12, fat: 4, carbs: 4 };
  const goals = { kcal: 2000, protein: 150, carbs: 220, fat: 60 };
  const total = dailyFuel([
    {key:'nutrition:goals', value:goals},
    {key:'nutrition:entry:a', value:{date:'2026-12-31', grams:150, food}},
    {key:'nutrition:entry:b', value:{date:'2027-01-01', grams:200, food}},
    {key:'nutrition:barcode:c', value:food},
  ],new Date(2026,11,31,23,59));
  assert.deepEqual(total,{logged:1,goals,total:{kcal:150,protein:18,fat:6,carbs:6}});
  assert.match(fuelMarkup(total),/width:12%/);
  assert.doesNotMatch(fuelMarkup(dailyFuel([])),/NaN|undefined/);
});

const exercise = {...exercises.flatPress,logs:[{completed:true,reps:9,weight:25},{},{},{}]};
const advice = {type:'reps', plan:[10,10,9,8], weight:25};

test('logged results replace their target, with the prescription kept separate from the entry', () => {
  const targets = repTargets(exercise,advice);
  assert.deepEqual(targets,advice.plan);
  const markup = targetStrip(exercise,1,advice,targets);
  assert.match(markup,/Set 1, logged 9 reps/);
  assert.match(markup,/Set 2, target 10 reps/);
  assert.deepEqual(exercise.logs[1],{});
});

test('one-tap targets respect recovery, equipment, rep limits and existing set weights', () => {
  for (const check of [{sleep:5},{stress:5},{energy:1},{quality:2},{soreness:['Chest']}]) {
    assert.equal(repTargets(exercise,advice,check),null);
  }
  for (const change of [{weight:30},{type:'increase'},{type:'limit'},{plan:[10,8]},{plan:[10,10,9,7]}]) {
    assert.equal(repTargets(exercise,{...advice,...change}),null);
  }
});
