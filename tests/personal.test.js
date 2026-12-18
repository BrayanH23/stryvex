import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyTrend, defaults, nutritionReview, photoPair, preferences, sessionBests, weeks } from '../src/insights.js';
import { previousMeals, entry } from '../src/nutritionModel.js';
import { buildCoach, coachHighlights } from '../src/coach.js';
import { setDefaultRest, startRest } from '../src/restTimer.js';

const now = new Date(2026, 0, 2, 12);
const foods = ['2026-01-01','2026-01-01','2026-01-02','2026-01-03'].map((date,i)=>({
  key:'nutrition:entry:'+i,
  value:entry({date, meal:'Lunch', grams:50, food:{name:'Yogurt',basis:100, kcal:70,protein:10,carbs:4,fat:1}})
}));

test('meal copying groups items and excludes the destination and later dates',()=>{
  const meals=previousMeals(foods,'2026-01-02');
  assert.equal(meals.length,1);
  assert.equal(meals[0].items.length,2);
  assert.equal(meals[0].items[0].grams,50);
  assert.equal(previousMeals(foods,'2026-01-03')[0].date,'2026-01-02');
});

test('nutrition review counts logged days, not meals, and excludes plans',()=>{
  assert.match(nutritionReview(foods, now), /2 of 7 days logged · 53 kcal and 8 g protein/);
});

test('trends use elapsed dates, ignore missing measurements and respect the cutoff',()=>{
  const rows=[{date:'2026-01-03',waist:27},{date:'2026-01-02',waist:30},{date:'2026-01-01',waist:null},
    {date:'2025-12-30',waist:31},{date:'2025-12-04',waist:33},{date:'2025-12-03',waist:34}];
  const chart=bodyTrend(rows,'waist',30,now);
  assert.equal(chart.delta,-3);
  assert.equal(chart.latest,30);
  assert.ok(chart.points[1][0]>260);
  assert.equal(bodyTrend(rows,'waist',0,now).delta,-4);
  assert.equal(bodyTrend(rows,'weight',0,now).latest,undefined);
});

test('progress photos require matching angles and use earliest and latest by default',()=>{
  const photos=[{date:'2025-12-03',angle:'side',image:'B'},{date:'2025-12-02',angle:'front',image:'A'}];
  assert.doesNotMatch(photoPair(photos),/<img/);
  photos.unshift({date:'2026-01-01',angle:'front',image:'C'});
  assert.match(photoPair(photos),/src="A"[\s\S]*src="C"/);
  assert.doesNotMatch(photoPair(photos),/src="B"/);
});

function workout(id,date,weight,reps=8){
  return {id,completedAt:date+'T10:00:00',status:'completed',exercises:[
    {id:'press',name:'Press',weightMode:'per-dumbbell',unit:'reps',logs:[{completed:true,weight,reps}]}
  ]};
}
test('weekly totals use local Mondays including over New Year',()=>{
  const chart=weeks([workout('a','2025-12-28',10),workout('b','2025-12-29',10),workout('c','2026-01-03',10)],
    ()=>({sets:1,volume:160}),now);
  assert.equal(chart.length,8);
  assert.deepEqual(chart[7],{monday:'2025-12-29',sessions:1,sets:1,volume:160});
  assert.equal(chart[6].sessions,1);
});

test('record credit needs previous logged history and identical equipment',()=>{
  const session=workout('b','2026-01-01',20,11);
  const prior=workout('a','2025-12-30',20,10);
  assert.deepEqual(sessionBests(session,[session]),[]);
  assert.match(sessionBests(session,[prior,session])[0].detail,/11 reps at 20 lb each/);
  assert.match(sessionBests(workout('c','2026-01-02',25),[prior])[0].detail,/heaviest set/);
  prior.exercises[0].weightMode='single-dumbbell';
  assert.deepEqual(sessionBests(session,[prior]),[]);
});

test('recovery concerns take priority over progression and personal ranges reach coach',()=>{
  const advice=buildCoach({now,profile:{low:147,high:152},physique:[{date:'2026-01-02',weight:150}],
    recovery:[{date:'2026-01-02',sleep:5,energy:1,quality:1,stress:2,soreness:['Legs']}]});
  advice.exercises=[{type:'increase',advice:'increase'}];
  const text=coachHighlights(advice).join(' ');
  assert.match(text,/5 hours of sleep/);
  assert.match(text,/legs/);
  assert.doesNotMatch(text,/increase/);
  assert.match(advice.weekly.weight,/Within your target/);
});

test('preferences validate ranges and do not change a running rest clock',()=>{
  assert.throws(()=>preferences({...defaults,low:190}));
  assert.throws(()=>preferences({...defaults,color:'unknown'}));
  const clock=startRest(0);
  setDefaultRest(75);
  assert.equal(startRest(0).endsAt,75000);
  assert.equal(clock.endsAt,120000);
  setDefaultRest(120);
});
