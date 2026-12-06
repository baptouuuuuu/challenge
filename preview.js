import { generatePlan, rescheduleChallenge, validateChallenge, validDate } from './core.js';

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function previewPlan(values, today, seed, challenge = null) {
  const random = seededRandom(seed);
  if (challenge) return rescheduleChallenge(challenge, values, today, random);
  const start = values.start ?? today;
  if (!validDate(start) || start > today) return {error:'Choisis une date de début valide, aujourd’hui ou avant.'};
  const error = validateChallenge(values);
  if (error) return {error};
  const plan = generatePlan(values, random);
  return {challenge:{name:values.name.trim(), start, duration:values.duration, total:values.total,
    progression:values.progression, percentage:values.progression.type === 'percent' ? values.progression.value : 0,
    range:{min:values.min, max:values.max, from:0},
    items:values.exercises.map((id, index) => ({id, repetitions:plan[index]})), statuses:{}}};
}
