import { goal, GOAL_KEY, localDate, totals, validDate, validateNutritionSetting } from './nutritionModel.js';

const DAY=86400000;
const shift=(day,delta)=>new Date(Date.parse(day)+delta*DAY).toISOString().slice(0,10);
export function defaultCoachingRange(today=localDate()){
 return {from:shift(today,-14),to:shift(today,-1),today};
}

export function coachingRange(from,to,today=localDate()){
 if(!validDate(from)||!validDate(to)||from>to)throw Error('Choose a valid start and end date.');
 if(to>today)throw Error('The report can’t include future days.');
 const count=(Date.parse(to)-Date.parse(from))/DAY+1;
 if(count>31)throw Error('Choose 31 days or fewer.');
 return {from,to,count};
}

const cleanNumber=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max?v:null;
const posInt=v=>Number.isInteger(v)&&v>0?v:null;
const label=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim().slice(0,100):fallback;
const weightModes=new Set(['bodyweight','single-dumbbell','per-dumbbell','per-side']);
const macroShape=s=>({caloriesKcal:Math.round(s.kcal),proteinG:Math.round(s.protein*10)/10,carbsG:Math.round(s.carbs*10)/10,fatG:Math.round(s.fat*10)/10});

function workoutExercise(e){
 if(!e||!Array.isArray(e.logs))return null;
 const unit=e.unit==='seconds'?'seconds':'reps';
 const weightMode=weightModes.has(e.weightMode)?e.weightMode:null;
 const completedSets=e.logs.flatMap((s,i)=>{
  if(s?.completed!==true||!posInt(s.reps))return [];
  return [{set:i+1,[unit]:s.reps,loadLb:weightMode==='bodyweight'?null:cleanNumber(s.weight,0,1000),
   ...(unit==='reps'&&Number.isInteger(s.rir)&&s.rir>=0&&s.rir<=5?{repsInReserve:s.rir}:{})}];
 });
 if(!completedSets.length)return null;
 return {name:label(e.name,'Exercise'),unit,weightMode,
  targetMin:posInt(e.minReps),targetMax:posInt(e.maxReps),completedSets};
}

export function buildCoachingReport({from,to,today=localDate(),settings=[],sessions=[]}){
 const range=coachingRange(from,to,today);
 const inRange=date=>validDate(date)&&date>=from&&date<=to;
 const days=new Map(),weighIns=new Map();
 let currentTargets=null;
 for(const row of settings){
  if(!row||typeof row.key!=='string')continue;
  const {key,value}=row;
  if(key===GOAL_KEY){
   try{currentTargets=macroShape(goal(value));}catch{/* Invalid targets are not shared. */}
  }else if(key.startsWith('nutrition:entry:')&&inRange(value?.date)){
   let entry;
   try{entry=validateNutritionSetting(key,value);}catch{continue;}
   if(!days.has(entry.date))days.set(entry.date,[]);
   days.get(entry.date).push(entry);
  }else if(key.startsWith('physique:')&&inRange(value?.date)&&key==='physique:'+value.date){
   const weightLb=cleanNumber(value.weight,0.1,1500);
   if(weightLb!==null)weighIns.set(value.date,{date:value.date,weightLb});
  }
 }
 const workouts=sessions.flatMap(session=>{
  if(session?.status!=='completed'||typeof session.completedAt!=='string'||!Number.isFinite(Date.parse(session.completedAt))||!Array.isArray(session.exercises))return [];
  const date=localDate(new Date(session.completedAt));
  if(!inRange(date))return [];
  const exercises=session.exercises.map(workoutExercise).filter(Boolean);
  return exercises.length?[{date,name:label(session.name,'Workout'),exercises}]:[];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const nutritionDays=Array.from({length:range.count},(_,i)=>{
  const date=shift(from,i),entries=days.get(date);
  return {date,itemCount:entries?.length??0,totals:entries?macroShape(totals(entries)):null};
 });
 return {
  app:'STRYVEX',type:'coaching-report',version:1,
  dateRange:{from,to},nutrition:{currentTargets,days:nutritionDays},weighIns:[...weighIns.values()].sort((a,b)=>a.date.localeCompare(b.date)),workouts,
  notes:[
   'Daily nutrition totals are logged values, not proof of complete intake. A null total means no food was logged, not zero intake.',
   'Prelogged meals may still reflect a plan. Confirm changes before treating totals as food eaten.',
   'Workouts use local completion dates and only include logged completed sets. The weight mode says whether a load is per dumbbell, per side, or a single dumbbell; bodyweight loads are blank.'
  ]
 };
}

export function downloadCoachingReport(report){
 const filename=`STRYVEX-coaching-${report.dateRange.from}_to_${report.dateRange.to}.json`;
 const blob=new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=filename;
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
 return filename;
}
