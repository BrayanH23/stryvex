import { GOAL_KEY, NUTRI, localDate, totals } from './nutritionModel.js';

// Only today’s rounded totals and targets are copied. No food names, barcodes or records.
export function nutritionWidgetCopyText(records, now = new Date()) {
 const day=localDate(now);
 const rows=records.filter(r=>r.key.startsWith('nutrition:entry:')&&r.value.date===day);
 const target=records.find(r=>r.key===GOAL_KEY)?.value;
 const rounded=value=>NUTRI.map(k=>Math.round(value[k]));
 const payload=[1,day,now.getTime(),rounded(totals(rows.map(r=>r.value))),target?rounded(target):null];
 return 'STRYVEX-NUTRITION:'+JSON.stringify(payload);
}
