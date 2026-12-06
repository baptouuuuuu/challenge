export function localDate(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(year, month - 1, day + days, 12);
  return localDate(value);
}

export function dayIndex(start, date) {
  const toUTC = value => {
    const [y, m, d] = value.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUTC(date) - toUTC(start)) / 86400000);
}

export function challengeToday(challenge, today = localDate()) {
  const end = addDays(challenge.start, challenge.duration - 1);
  if (today < challenge.start) return 'upcoming';
  if (today > end) return 'ended';
  return challenge.statuses[today] === 'done' ? 'done' : challenge.statuses[today] === 'missed' ? 'missed' : 'todo';
}

export function currentStreak(challenge, today = localDate()) {
  const end = addDays(challenge.start, challenge.duration - 1);
  if (today < challenge.start) return 0;
  let date = today > end ? end : today;
  if (date === today && !challenge.statuses[date]) date = addDays(date, -1);
  let streak = 0;
  while (date >= challenge.start && challenge.statuses[date] === 'done') {
    streak++;
    date = addDays(date, -1);
  }
  return streak;
}

export function repetitions(initial, percentage, day) {
  return Math.round(initial * (1 + percentage / 100) ** day);
}

const MAX_REPETITIONS = 10000;
const MAX_REPS_PER_DAY = 100;

export function progressionOf({progression, percentage = 0}) {
  return progression ?? {type:'percent', value:percentage};
}

// Progression is compounded in percent mode and linear in repetitions mode.
export function progress(base, {type, value}, offset) {
  return Math.round(type === 'reps' ? base + value * offset : base * (1 + value / 100) ** offset);
}

function progressionError({type, value}) {
  if (type === 'percent') return Number.isFinite(value) && value >= 0 && value <= 20 ? '' : 'Choisis une progression entre 0 et 20 %.';
  if (type === 'reps') return Number.isFinite(value) && value >= 0 && value <= MAX_REPS_PER_DAY ? '' : `Choisis une progression entre 0 et ${MAX_REPS_PER_DAY} répétitions par jour.`;
  return 'Choisis un type de progression valide.';
}

export function plannedRepetitions(challenge, item, day) {
  return item.repetitions ? item.repetitions[day] : repetitions(item.initial, challenge.percentage, day);
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value;
}

export function setDailyRepetitions(challenge, date, values) {
  const day = dayIndex(challenge.start, date);
  if (!validDate(date) || day < 0 || day >= challenge.duration ||
      !Array.isArray(values) || values.length !== challenge.items.length ||
      values.some(value => !Number.isInteger(value) || value < 1 || value > MAX_REPETITIONS)) {
    return {error:'Choisis un nombre entier de répétitions entre 1 et 10 000 pour chaque exercice.'};
  }
  const changed = challenge.items.some((item, index) => plannedRepetitions(challenge, item, day) !== values[index]);
  return {challenge:{...challenge, total:changed ? null : challenge.total,
    items:challenge.items.map((item, index) => {
      const repetitions = Array.from({length:challenge.duration}, (_, i) => plannedRepetitions(challenge, item, i));
      repetitions[day] = values[index];
      return {...item, repetitions};
    })}};
}

export function prependChallengeDays(challenge, start) {
  if (!validDate(start) || start >= challenge.start) return {error:'Choisis une date antérieure au début du défi.'};
  const extra = dayIndex(start, challenge.start);
  if (challenge.duration + extra > 365) return {error:'Le défi ne peut pas dépasser 365 jours, jours ajoutés compris.'};
  return {challenge:{...challenge, start, duration:challenge.duration + extra, total:null,
    range:challenge.range ? {...challenge.range, from:challenge.range.from + extra} : challenge.range,
    items:challenge.items.map(item => ({...item, repetitions:[
      ...Array(extra).fill(plannedRepetitions(challenge, item, 0)),
      ...Array.from({length:challenge.duration}, (_, day) => plannedRepetitions(challenge, item, day))
    ]}))}};
}

function planBounds({duration, min, max, progression, exercises}) {
  let minimum = 0, maximum = 0;
  for (let day = 0; day < duration; day++) {
    minimum += progress(min, progression, day) * exercises.length;
    maximum += progress(max, progression, day) * exercises.length;
  }
  return {minimum, maximum};
}

export function validateChallenge({name, duration, min, max, percentage, progression, exercises, total}) {
  if (!name.trim()) return 'Donne un nom à ton défi.';
  if (!Number.isInteger(duration) || duration < 1 || duration > 365) return 'Choisis une durée entre 1 et 365 jours.';
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 1000 || min > max) return 'Choisis une fourchette valide entre 1 et 1 000 répétitions.';
  const growth = progressionOf({progression, percentage});
  const problem = progressionError(growth);
  if (problem) return problem;
  if (!Array.isArray(exercises) || exercises.length < 1 || exercises.length > 4 || new Set(exercises).size !== exercises.length) return 'Choisis entre 1 et 4 exercices différents.';
  if (progress(max, growth, duration - 1) > MAX_REPETITIONS) return 'La progression dépasse 10 000 répétitions. Réduis la durée, la fourchette ou la progression.';
  if (total != null) {
    if (!Number.isSafeInteger(total) || total < 1) return 'Choisis un nombre total entier de répétitions supérieur à zéro.';
    const {minimum, maximum} = planBounds({duration, min, max, progression:growth, exercises});
    if (total < minimum || total > maximum) return `Le total doit être compris entre ${minimum} et ${maximum} répétitions pour ces paramètres.`;
  }
  return '';
}

export function generatePlan({duration, min, max, percentage, progression, exercises, total}, random = Math.random) {
  const growth = progressionOf({progression, percentage});
  const cells = exercises.flatMap((id, exercise) => Array.from({length:duration}, (_, day) => {
    const lower = progress(min, growth, day), upper = progress(max, growth, day);
    const initial = min + Math.floor(random() * (max - min + 1));
    return {exercise, day, lower, upper, value:progress(initial, growth, day)};
  }));
  if (total != null) {
    // Shift the random draws proportionally to progression, clipping them to each day's bounds.
    const scale = day => growth.type === 'percent' ? (1 + growth.value / 100) ** day : 1;
    const adjusted = (cell, shift) => Math.min(cell.upper, Math.max(cell.lower, cell.value + shift * scale(cell.day)));
    let low = -10000, high = 10000;
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (cells.reduce((sum, cell) => sum + adjusted(cell, middle), 0) < total) low = middle;
      else high = middle;
    }
    let remaining = total;
    for (const cell of cells) {
      cell.value = Math.floor(adjusted(cell, high));
      remaining -= cell.value;
    }
    // Distribute rounding remainders without favouring an exercise or a day.
    const candidates = cells.filter(cell => cell.value < cell.upper);
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const cell of candidates) {
      if (remaining <= 0) break;
      cell.value++;
      remaining--;
    }
  }
  const plan = exercises.map(() => Array(duration));
  for (const cell of cells) plan[cell.exercise][cell.day] = cell.value;
  return plan;
}

// First day (0-based) whose repetitions can still change: today, unless it is already done.
export function editableFrom(challenge, today = localDate()) {
  const index = dayIndex(challenge.start, today);
  if (index < 0) return 0;
  return Math.min(challenge.duration, index + (challenge.statuses[today] === 'done' ? 1 : 0));
}

export function currentSettings(challenge, today = localDate()) {
  const from = editableFrom(challenge, today);
  const progression = progressionOf(challenge);
  let range = challenge.range, estimated = false;
  if (!range) {
    // Older challenges did not store their range: infer it from the planned repetitions.
    const bases = challenge.items.flatMap(item => Array.from({length:challenge.duration}, (_, day) => {
      const value = plannedRepetitions(challenge, item, day);
      return progression.type === 'reps' ? value - progression.value * day : value / (1 + progression.value / 100) ** day;
    }));
    range = {min:Math.round(Math.min(...bases)), max:Math.round(Math.max(...bases)), from:0};
    estimated = true;
  }
  const clamp = value => Math.min(1000, Math.max(1, value));
  const rangePending = from < range.from;
  const shift = Math.max(0, from - range.from);
  return {from, estimated, rangePending, name:challenge.name, duration:challenge.duration, progression, total:challenge.total ?? null,
    min:clamp(progress(range.min, progression, shift)), max:clamp(progress(range.max, progression, shift))};
}

// Past days (and today once done) keep their repetitions; the other days are generated again.
export function rescheduleChallenge(challenge, {name, duration, min, max, progression, total}, today = localDate(), random = Math.random) {
  if (challengeToday(challenge, today) === 'ended') return {error:'Ce défi est terminé : il ne peut plus être modifié.'};
  const from = editableFrom(challenge, today), remaining = duration - from;
  const ids = challenge.items.map(item => item.id);
  if (!name.trim()) return {error:'Donne un nom à ton défi.'};
  if (!Number.isInteger(duration) || duration > 365) return {error:'Choisis une durée entre 1 et 365 jours.'};
  if (duration < Math.max(1, from)) return {error:`Le défi doit durer au moins ${Math.max(1, from)} jour${from > 1 ? 's' : ''} : les séances passées sont conservées.`};
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 1000 || min > max) return {error:'Choisis une fourchette valide entre 1 et 1 000 répétitions.'};
  const problem = progressionError(progression);
  if (problem) return {error:problem};
  if (remaining > 0 && progress(max, progression, remaining - 1) > MAX_REPETITIONS) return {error:'La progression dépasse 10 000 répétitions. Réduis la durée, la fourchette ou la progression.'};
  const frozen = challenge.items.map(item => Array.from({length:from}, (_, day) => plannedRepetitions(challenge, item, day)));
  const frozenTotal = frozen.flat().reduce((sum, value) => sum + value, 0);
  let remainingTotal = null;
  if (total != null) {
    if (!Number.isSafeInteger(total) || total < 1) return {error:'Choisis un nombre total entier de répétitions supérieur à zéro.'};
    const {minimum, maximum} = planBounds({duration:remaining, min, max, progression, exercises:ids});
    if (total < frozenTotal + minimum || total > frozenTotal + maximum) {
      return {error:`Le total du défi doit être compris entre ${frozenTotal + minimum} et ${frozenTotal + maximum} répétitions (dont ${frozenTotal} déjà prévues les jours conservés).`};
    }
    remainingTotal = total - frozenTotal;
  }
  const plan = remaining > 0 ? generatePlan({duration:remaining, min, max, progression, exercises:ids, total:remainingTotal}, random) : ids.map(() => []);
  const end = addDays(challenge.start, duration - 1);
  return {challenge:{...challenge, name:name.trim(), duration, total:total ?? null, progression, range:{min, max, from},
    percentage:progression.type === 'percent' ? progression.value : 0,
    items:challenge.items.map((item, index) => ({id:item.id, repetitions:[...frozen[index], ...plan[index]]})),
    statuses:Object.fromEntries(Object.entries(challenge.statuses).filter(([date]) => date <= end))}};
}
