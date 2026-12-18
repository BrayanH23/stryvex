import { dayKey } from './recovery.js';
import { weekId } from './trainingWeek.js';
import { MEASUREMENTS, ANGLES } from './physique.js';
import { totals, GOAL_KEY } from './nutritionModel.js';

export const defaults = Object.freeze({name:'', low:160, high:165, rest:120, color:'lime'});
export const colors = {lime:'#bbf74b', aqua:'#60e6cd', sky:'#80c6ff', peach:'#ffa876'};
export function preferences(data) {
  const {name, low, high, rest, color} = data ?? {};
  if (typeof name !== 'string' || name.length > 32 || !Object.hasOwn(colors,color) ||
      ![low, high].every(n => Number.isFinite(n) && n > 0 && n <= 1500) || low > high ||
      ![30,45,60,75,90,120,150,180,240,300].includes(rest)) {
    throw Error('Check your name, weight range and rest time.');
  }
  return {name:name.trim(), low, high, rest, color};
}

const fmt = n => n.toLocaleString('en-CA',{maximumFractionDigits:1});
const dateLabel = date => new Date(date+'T12:00:00').toLocaleDateString('en-CA',{month:'short',day:'numeric'});
const shift = (now, n) => {
  const d = new Date(now);
  d.setDate(d.getDate()+n);
  return d;
};

export function weeks(history, sessionStats, now=new Date()) {
  const result = Array.from({length:8}, (_,i) => ({
    monday:weekId(shift(now, (i-7)*7)), sets:0, volume:0, sessions:0
  }));
  for (const s of history) {
    const date = new Date(s.completedAt);
    if (s.status!=='completed' || !(date<=now)) continue;
    const row = result.find(w=>w.monday===weekId(date));
    if (!row) continue;
    const stats = sessionStats(s);
    row.sessions++;
    row.volume += stats.volume;
    row.sets += stats.sets;
  }
  return result;
}

export function weekChart(rows, metric='sessions', selected=7) {
  const labels = {sessions:'Workouts',sets:'Sets',volume:'Volume'};
  const max = Math.max(1,...rows.map(row=>row[metric]));
  const row = rows[selected];
  return `<div class="panel-head"><h2>Training history</h2><small>8 weeks</small></div>
    <div class="switcher">${Object.entries(labels).map(([key,label])=>`<button data-chart="${key}" aria-pressed="${key===metric}">${label}</button>`).join('')}</div>
    <div class="chart-readout" aria-live="polite"><strong>${fmt(row[metric])} <small>${metric==='volume'?'lb':labels[metric].toLowerCase()}</small></strong>
    <span>${selected===7?'This week':'Week of '+dateLabel(row.monday)}</span></div>
    <div class="week-bars">${rows.map((r,i)=>`<button data-chart-week="${i}" aria-pressed="${i===selected}" aria-label="Week of ${dateLabel(r.monday)}, ${fmt(r[metric])} ${metric==='volume'?'pounds':labels[metric]}">
      <span><i style="height:${100*r[metric]/max}%"></i></span><small>${dateLabel(r.monday).replace(' ','<br>')}</small>
    </button>`).join('')}</div>
    <p class="fine">${rows.some(r=>r.sessions) ? fmt(row.sessions)+' workouts · '+fmt(row.sets)+' sets · '+fmt(row.volume)+' lb lifted' : 'Finish a workout to start building your training history.'}</p>`;
}

export function bodyTrend(rows, key, range, now=new Date()) {
  const since = range ? dayKey(shift(now,1-range)) : '';
  const list=rows.filter(row=>row.date>=since && row.date<=dayKey(now) && Number.isFinite(row[key])).sort((a,b)=>a.date.localeCompare(b.date));
  const start = Date.parse(list[0]?.date), finish = Date.parse(list.at(-1)?.date);
  const min = Math.min(...list.map(r=>r[key])), max = Math.max(...list.map(r=>r[key]));
  const points = list.map(r=>[10+320*(Date.parse(r.date)-start)/Math.max(1,finish-start),max===min?62:109-94*(r[key]-min)/(max-min)]);
  return {list, points, latest:list.at(-1)?.[key], delta:list.length>=2?list.at(-1)[key]-list[0][key]:null};
}

export function bodyChart(rows, key, range, profile) {
  const {list,points,latest,delta} = bodyTrend(rows,key,range);
  const unit = key==='weight'?'lb':'in';
  const d = points.map(p=>p.join(',')).join(' ');
  const end = points.at(-1);
  return `<div class="panel-head"><h2>Body trends</h2>
    <select aria-label="Measurement" data-metric>${['weight',...MEASUREMENTS].map(m=>`<option value="${m}" ${key===m?'selected':''}>${m[0].toUpperCase()+m.slice(1)}</option>`).join('')}</select></div>
    <div class="chart-readout"><strong>${latest ?? '—'} <small>${unit}</small></strong>
      <span>${delta==null?'':(delta>0?'+':'')+delta.toFixed(1)+' '+unit+' change'}</span></div>
    <div class="body-plot">
      <svg viewBox="0 0 340 124" role="img" aria-label="${list.length} ${key} measurements over time">
        <defs><linearGradient id="body-fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
        ${[15,62,109].map(y=>`<line x1="0" x2="340" y1="${y}" y2="${y}" stroke="#ffffff21" stroke-dasharray="3 4"/>`).join('')}
        ${points.length<2?'':`<polygon fill="url(#body-fill)" points="10,124 ${d} 330,124"/><polyline points="${d}" pathLength="1" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" fill="none"/>
        <circle cx="${end[0]}" cy="${end[1]}" r="5" fill="currentColor" stroke="#101112" stroke-width="2"/>`}
      </svg>
      ${points.length<2?'<p>Log two measurements in this period to see a trend.</p>':''}
    </div>
    <div class="range-dates">${list.length?`<span>${dateLabel(list[0].date)}</span><span>${list.length} ${list.length===1?'entry':'entries'}</span><span>${dateLabel(list.at(-1).date)}</span>`:''}</div>
    <div class="switcher">${[30,90,0].map(n=>`<button data-range="${n}" aria-pressed="${range===n}">${n?n+' days':'All time'}</button>`).join('')}</div>
    ${key==='weight'?`<p class="fine">Personal target · ${profile.low}–${profile.high} lb</p>`:''}`;
}

export function photoPair(photos, angle, first, last) {
  const choices=ANGLES.filter(a=>photos.filter(x=>x.angle===a).length>1);
  if(!choices.length)return '<p class="fine">Add photos from two dates at the same angle to compare them here.</p>';
  const current=choices.includes(angle)?angle:choices[0];
  const options=photos.filter(x=>x.angle===current).slice().reverse();
  const at=date=>options.find(x=>x.date===date);
  const a=at(first)??options[0], b=at(last)??options.at(-1);
  return `<div class="switcher">${choices.map(c=>`<button data-angle-choice="${c}" aria-pressed="${current===c}">${c}</button>`).join('')}</div>
    <div class="photo-pair">${[a,b].map((p,i)=>`<label><select aria-label="${i?'Right':'Left'} photo date" data-side="${i}">${options.map(o=>`<option ${o===p?'selected':''}>${o.date}</option>`).join('')}</select>
      <img src="${p.image}" alt="${p.angle} on ${p.date}"></label>`).join('')}</div>`;
}

// Report averages only for days with entries. Missing logs are not zero intake.
export function nutritionReview(records, now=new Date()) {
  const groups=new Map();
  const first=dayKey(shift(now,-6)), today=dayKey(now);
  for(const {key,value} of records) {
    if(!key.startsWith('nutrition:entry:')||value.date<first||value.date>today)continue;
    if(!groups.has(value.date))groups.set(value.date,[]);
    groups.get(value.date).push(value);
  }
  const days=groups.size;
  if (!days)return 'Log a meal to start your seven-day nutrition review.';
  const sum=totals([...groups.values()].flat());
  const target=records.find(r=>r.key===GOAL_KEY)?.value;
  const average=Math.round(sum.protein/days);
  return `${days} of 7 days logged · ${fmt(Math.round(sum.kcal/days))} kcal and ${average} g protein per logged day.${target?.protein?' Your daily protein target is '+Number(target.protein)+' g.':''} Partial logs count.`;
}

// Count a best only when there is a prior comparable result, never on a first lift.
export function sessionBests(session, history) {
  const earlier=history.filter(s=>s.id!==session.id && s.status==='completed' &&
    Date.parse(s.completedAt)<Date.parse(session.completedAt));
  return session.exercises.flatMap(exercise=>{
    const weighted=exercise.weightMode!=='bodyweight'&&exercise.unit!=='seconds';
    const valid=s=>s.completed && s.reps>0 && (!weighted||Number.isFinite(s.weight));
    const logs=exercise.logs.filter(valid);
    const past=earlier.flatMap(s=>s.exercises.filter(e=>e.id===exercise.id &&
      e.unit===exercise.unit && e.weightMode===exercise.weightMode).flatMap(e=>e.logs.filter(valid)));
    if(!past.length||!logs.length)return [];
    const best=(sets,k)=>sets.reduce((n,s)=>Math.max(n,s[k]),0);
    const load=weighted?best(logs,'weight'):0;
    const unit=exercise.weightMode==='per-dumbbell'?' lb each':exercise.weightMode==='per-side'?' lb per side':' lb';
    if(weighted&&load>best(past,'weight'))return [{name:exercise.name,detail:load+unit+' · heaviest set'}];
    const same=s=>!weighted||s.weight===load;
    const atLoad=past.filter(same);
    const reps=best(logs.filter(same),'reps');
    if(!atLoad.length||reps<=best(atLoad,'reps'))return [];
    return [{name:exercise.name,detail:reps+(exercise.unit==='seconds'?' sec':' reps')+(weighted?' at '+load+unit:'')}];
  });
}
