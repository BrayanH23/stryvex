import { GOAL_KEY, localDate, totals } from './nutritionModel.js';

// Use the same portion and local-day rules as the nutrition log.
export function dailyFuel(records, now = new Date()) {
  const today = localDate(now);
  const entries = records.filter(r => r.key.startsWith('nutrition:entry:') && r.value.date === today);
  return {
    logged: entries.length,
    total: totals(entries.map(r => r.value)),
    goals: records.find(r => r.key === GOAL_KEY)?.value,
  };
}

export function fuelMarkup({ logged, total, goals }) {
  if (!logged && !goals) return '<p class="studio-empty muted">Log a meal or set your daily targets to track them here.</p>';
  const metrics = [['kcal', 'Calories'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']];
  return metrics.map(([key, label]) => {
    const goal = goals?.[key];
    const percent = goal > 0 ? Math.min(100, 100 * total[key] / goal) : 0;
    const value = Math.round(total[key]).toLocaleString();
    const unit = key === 'kcal' ? 'kcal' : 'g';
    return `<div class="fuel-stat ${key}">
      <span>${label}</span>
      <strong>${value} <small>${goal != null ? '/ ' + Number(goal).toLocaleString() + ' ' : ''}${unit}</small></strong>
      ${goal > 0 ? `<div class="fuel-track"><i style="width:${percent}%"></i></div>` : ''}
    </div>`;
  }).join('');
}

// Only offer one-tap targets when there is a complete, comparable prescription.
// Changes in load, equipment limits and recovery concerns need the full coaching note.
export function repTargets(exercise, advice, check) {
  if (check && (check.sleep < 6 || check.quality <= 2 || check.energy <= 2 ||
      check.stress >= 4 || check.soreness?.length)) return null;
  if (!['reps', 'maintain'].includes(advice.type) ||
      advice.plan?.length !== exercise.logs.length ||
      !advice.plan.every(n => Number.isInteger(n) && n >= exercise.minReps && n <= exercise.maxReps)) return null;
  if (exercise.weightMode !== 'bodyweight' &&
      (!Number.isFinite(advice.weight) || exercise.logs.some(s => s.completed && s.weight !== advice.weight))) return null;
  return advice.plan;
}

export function targetStrip(exercise, index, advice, targets) {
  if (!targets) return '';
  const timed = exercise.unit === 'seconds';
  const load = advice.weight == null ? '' : ' · ' + advice.weight + ' lb' +
    (exercise.weightMode === 'per-dumbbell' ? ' each' : exercise.weightMode === 'per-side' ? ' per side' : '');
  const bars = exercise.logs.map((set, i) => {
    const value = set.completed ? set.reps : targets[i];
    const height = Math.min(100, 100 * value / exercise.maxReps);
    return `<span class="${set.completed ? 'done' : i === index ? 'current' : ''}"
      aria-label="Set ${i+1}, ${set.completed ? 'logged' : 'target'} ${value} ${timed?'seconds':'reps'}">
      <i style="height:${height}%"></i><b>${set.completed ? '✓ ' : ''}${value}</b></span>`;
  }).join('');
  return `<div class="target-strip">
    <div><strong>${timed ? 'Hold targets' : 'Rep targets'}${load}</strong><small>Based on your last session</small></div>
    <div class="rep-bars">${bars}</div>
  </div>`;
}
