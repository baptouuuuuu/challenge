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

export function repetitions(initial, percentage, day) {
  return Math.round(initial * (1 + percentage / 100) ** day);
}

export function validateChallenge({name, duration, min, max, percentage, exercises}) {
  if (!name.trim()) return 'Donne un nom à ton défi.';
  if (!Number.isInteger(duration) || duration < 1 || duration > 365) return 'Choisis une durée entre 1 et 365 jours.';
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 1000 || min > max) return 'Choisis une fourchette valide entre 1 et 1 000 répétitions.';
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 20) return 'Choisis une progression entre 0 et 20 %.';
  if (!Array.isArray(exercises) || exercises.length < 1 || exercises.length > 4 || new Set(exercises).size !== exercises.length) return 'Choisis entre 1 et 4 exercices différents.';
  if (repetitions(max, percentage, duration - 1) > 10000) return 'La progression dépasse 10 000 répétitions. Réduis la durée, la fourchette ou le pourcentage.';
  return '';
}
