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

function planBounds({duration, min, max, percentage, exercises}) {
  let minimum = 0, maximum = 0;
  for (let day = 0; day < duration; day++) {
    minimum += repetitions(min, percentage, day) * exercises.length;
    maximum += repetitions(max, percentage, day) * exercises.length;
  }
  return {minimum, maximum};
}

export function validateChallenge({name, duration, min, max, percentage, exercises, total}) {
  if (!name.trim()) return 'Donne un nom à ton défi.';
  if (!Number.isInteger(duration) || duration < 1 || duration > 365) return 'Choisis une durée entre 1 et 365 jours.';
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 1000 || min > max) return 'Choisis une fourchette valide entre 1 et 1 000 répétitions.';
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 20) return 'Choisis une progression entre 0 et 20 %.';
  if (!Array.isArray(exercises) || exercises.length < 1 || exercises.length > 4 || new Set(exercises).size !== exercises.length) return 'Choisis entre 1 et 4 exercices différents.';
  if (repetitions(max, percentage, duration - 1) > 10000) return 'La progression dépasse 10 000 répétitions. Réduis la durée, la fourchette ou le pourcentage.';
  if (total != null) {
    if (!Number.isSafeInteger(total) || total < 1) return 'Choisis un nombre total entier de répétitions supérieur à zéro.';
    const {minimum, maximum} = planBounds({duration, min, max, percentage, exercises});
    if (total < minimum || total > maximum) return `Le total doit être compris entre ${minimum} et ${maximum} répétitions pour ces paramètres.`;
  }
  return '';
}

export function generatePlan({duration, min, max, percentage, exercises, total}, random = Math.random) {
  const cells = exercises.flatMap((id, exercise) => Array.from({length:duration}, (_, day) => {
    const lower = repetitions(min, percentage, day), upper = repetitions(max, percentage, day);
    const initial = min + Math.floor(random() * (max - min + 1));
    return {exercise, day, lower, upper, value:repetitions(initial, percentage, day)};
  }));
  if (total != null) {
    // Shift the random draws proportionally to progression, clipping them to each day's bounds.
    const adjusted = (cell, shift) => Math.min(cell.upper, Math.max(cell.lower, cell.value + shift * (1 + percentage / 100) ** cell.day));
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
