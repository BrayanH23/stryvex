import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCoachingReport,coachingRange,defaultCoachingRange} from '../src/coachingReport.js';
import {validateBackup} from '../src/backup.js';
const fixtureFrom='2027-03-07',fixtureTo='2027-03-09';
const gramItem={name:'PRIVATE FOOD TEXT',basis:100,kcal:110,protein:10,carbs:20,fat:2};
const servingItem={...gramItem,kcal:400,basis:1,unit:'serving'};
const settings=[
 {key:'nutrition:goals',value:{kcal:2200,protein:140,carbs:275,fat:60}},
 {key:'nutrition:entry:b0000000-0000-4000-8000-000000000000',value:{date:'2027-03-07',meal:'Lunch',grams:50,food:gramItem}},
 {key:'nutrition:entry:c0000000-0000-4000-8000-000000000000',value:{date:'2027-03-07',meal:'Breakfast',servings:.5,food:servingItem}},
 {key:'nutrition:entry:d0000000-0000-4000-8000-000000000000',value:{date:'2027-03-10',meal:'Snack',grams:300,food:gramItem}},
 {key:'physique:2027-03-08',value:{date:'2027-03-08',weight:170,waist:32,chest:38}},
 {key:'physique:2027-03-09',value:{date:'2027-03-09',weight:null,waist:32}},
 {key:'physique:2027-03-10',value:{date:'2027-03-10',weight:168}},
 {key:'photo:2027-03-08:front',value:{image:'data:image/jpeg;base64,PRIVATE-PHOTO'}},
 {key:'notes',value:'PRIVATE NOTES'},
];
const set={completed:true,reps:10,weight:35,rir:2,completedAt:'2027-03-08T15:00:00Z'};
const session={
 id:'PRIVATE-ID',name:'Upper',completedAt:'2027-03-08T15:00:00Z',status:'completed',notes:'PRIVATE WORKOUT NOTE',
 exercises:[
  {name:'Dumbbell Bench Press',notes:'PRIVATE EXERCISE NOTE',unit:'reps',weightMode:'per-dumbbell',minReps:8,maxReps:12,logs:[{...set,completed:false},set]},
  {name:'Plank',unit:'seconds',weightMode:'bodyweight',minReps:30,maxReps:60,logs:[{...set,reps:47,weight:0}]},
  {name:'Incomplete',logs:[{...set,completed:false}]}
 ],
};
test('the default is 14 completed calendar days; custom ranges validate local inclusive labels',()=>{
 assert.deepEqual(defaultCoachingRange('2028-03-01'),{from:'2028-02-16',to:'2028-02-29',today:'2028-03-01'});
 assert.equal(coachingRange(fixtureFrom,fixtureTo,fixtureTo).count,3);
 assert.throws(()=>coachingRange('2027-02-30',fixtureTo,fixtureTo));
 assert.throws(()=>coachingRange(fixtureTo,fixtureFrom,fixtureTo));
 assert.throws(()=>coachingRange('2027-01-01',fixtureTo,fixtureTo));
 assert.throws(()=>coachingRange(fixtureFrom,'2027-03-10',fixtureTo));
});
test('share file excludes photos, notes, food labels, private keys and incomplete or out-of-range records',()=>{
 const report=buildCoachingReport({from:fixtureFrom,to:fixtureTo,today:fixtureTo,settings,sessions:[
  session,{...session,status:'active'},{...session,completedAt:'2027-03-10T15:00:00Z'},
 ]});
 assert.equal(report.type,'coaching-report');
 assert.deepEqual(report.nutrition.days,[{date:'2027-03-07',itemCount:2,totals:{caloriesKcal:255,proteinG:10,carbsG:20,fatG:2}},
  {date:'2027-03-08',itemCount:0,totals:null},{date:'2027-03-09',itemCount:0,totals:null}]);
 assert.deepEqual(report.weighIns,[{date:'2027-03-08',weightLb:170}]);
 assert.equal(report.workouts.length,1);
 assert.deepEqual(report.workouts[0].exercises[0].completedSets,[{set:2,reps:10,loadLb:35,repsInReserve:2}]);
 assert.deepEqual(report.workouts[0].exercises[1].completedSets,[{set:1,seconds:47,loadLb:null}]);
 assert.equal(report.workouts[0].exercises.length,2);
 const json=JSON.stringify(report);
 assert.doesNotMatch(json,/PRIVATE|waist|chest|base64|completedAt|"food"|settings|"id"/);
 assert.throws(()=>validateBackup(report),/not a compatible/);
});
