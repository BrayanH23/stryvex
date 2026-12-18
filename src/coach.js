import { getRecommendation } from './progression.js';
import { dayKey, guidance, recoveryCaution } from './recovery.js';
import { cardioWeek, CARDIO_GOAL } from './cardio.js';
import { physiqueStats } from './physique.js';
export function buildCoach({profile={low:160,high:165},history=[],recovery=[],cardio=[],physique=[],workout=null,now=new Date()}={}){
 const today=dayKey(now),check=recovery.find(x=>x.date===today);
 const start=new Date(now);start.setDate(start.getDate()-(start.getDay()+6)%7);start.setHours(0,0,0,0);
 const weekly=history.filter(x=>x.status==='completed'&&Date.parse(x.completedAt)>=+start&&Date.parse(x.completedAt)<=+now);
 const cw=cardioWeek(cardio,now),ps=physiqueStats(physique.filter(x=>x.date<=today));
 const cautious=recoveryCaution(check);
 const title=cautious?'Consider a lighter day':workout?'Ready for '+workout.name+(workout.id?.startsWith('full-body-')?'':' Day'):'Recovery day';
 const daily=check?guidance(check):'No recovery check-in today. Use how you feel to decide your training intensity.';
 const priorities=[];
 if(workout)priorities.push(cautious?'Consider fewer sets or a rest day; do not force progression.':'Use your exercise progression recommendations and controlled form.');
 else priorities.push('Rest or choose comfortable light activity if you feel well.');
 if(check?.soreness.length)priorities.push('Reported soreness: '+check.soreness.join(', ')+'. Adjust affected movements; avoid painful exercises.');
 priorities.push(cw.count>=CARDIO_GOAL?'Weekly cardio session goal reached.':'Cardio: '+cw.count+' of '+CARDIO_GOAL+' sessions this week. Schedule remaining sessions as appropriate.');
 const weight=ps.average===null?'Not enough weigh-ins to assess weight.':ps.average.toFixed(1)+' lb average over the seven days ending at your latest weigh-in. '+(ps.average>=profile.low&&ps.average<=profile.high?'Within your target range.':'Compare longer-term trends with your target of '+profile.low+'–'+profile.high+' lb.');
 return {title,daily,priorities,check,exercises:exerciseCoaching(workout,history.filter(s=>Date.parse(s.completedAt)<=+now),cautious),weekly:{strength:weekly.length,cardio:cw.count,minutes:cw.minutes,recovery:recovery.filter(x=>x.date>=dayKey(start)&&x.date<=today).length,weight},hasCheck:!!check};
}

 // Compare only full sessions with matching exercise, routine, set count and load.
export function exerciseTrend(exercise,history,workoutId){
 const rows=history.filter(s=>s.status==='completed'&&s.workoutId===workoutId).slice().sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt)).flatMap(s=>{
 const e=s.exercises?.find(x=>x.id===exercise.id&&x.unit===exercise.unit&&x.weightMode===exercise.weightMode);
 if(!e||e.logs.length!==exercise.sets||e.minReps!==exercise.minReps||e.maxReps!==exercise.maxReps||!e.logs.every(x=>x.completed&&Number.isFinite(x.reps)&&x.reps>0))return [null];
 const body=e.weightMode==='bodyweight',weight=body?null:e.logs[0].weight;
 if(!body&&(!Number.isFinite(weight)||!e.logs.every(x=>x.weight===weight)))return [null];
 return [{weight,reps:e.logs.reduce((n,x)=>n+x.reps,0)}];
 }).slice(0,3);
 if(rows.length<2||!rows[0]||!rows[1])return 'insufficient';
 const [a,b,c]=rows;
 if(a.weight!==b.weight)return 'changed-load';
 if(a.reps>b.reps)return 'improved';
 if(a.reps<b.reps)return 'lower';
 if(c&&c.weight===a.weight&&c.reps===a.reps)return 'flat';
 return 'steady';
}
export function exerciseCoaching(workout,history,cautious=false){
 if(!workout)return [];
 return workout.exercises.map(e=>{
 const advice=getRecommendation(e,history,workout.id),trend=exerciseTrend(e,history,workout.id);
 const notes={improved:'More total reps or seconds at the same load than last comparable session.',lower:'Fewer total reps or seconds at the same load; review rest and technique.',flat:'Three comparable sessions with unchanged total reps or seconds. Review rest, technique and targets before changing the plan.',steady:'Stable performance across two comparable sessions.', 'changed-load':'Load changed; repetition totals are not directly comparable.',insufficient:'Not enough comparable completed sessions for a trend.'};
 return {name:e.name,trend,type:advice.type,weight:advice.weight,note:notes[trend],advice:cautious?'Recovery check-in suggests caution; avoid forcing progression today.':advice.message};
 });
}

export function coachHighlights(advice){
 const lines=[];
 const c=advice.check;
 if(c){
   const reasons=[c.sleep<6&&c.sleep+' hours of sleep',c.energy<=2&&'low energy',c.quality<=2&&'poor sleep quality',c.stress>=4&&'high stress'].filter(Boolean);
   if(reasons.length) lines.push(`Your check-in shows ${reasons.join(', ')}. Consider a lighter session or rest today.`);
   if(c.soreness.length)lines.push(`You reported soreness in ${c.soreness.join(', ').toLowerCase()}. Warm up gently and skip painful movements.`);
 }
 if(!lines.length){
   const lift=['reduce','reassess','increase','reps','limit'].map(type=>advice.exercises.find(e=>e.type===type)).find(Boolean);
   if(lift)lines.push(lift.name+' · '+lift.advice);
   const flat=advice.exercises.find(e=>e.trend==='flat');
   if(flat)lines.push(flat.name+' has held steady for three sessions. Review rest time and technique before adding weight.');
 }
 if(!lines.length)lines.push(advice.title==='Recovery day'?'Keep it light today. A short walk or a rest day is fine.':advice.daily);
 return lines.slice(0,3);
}
