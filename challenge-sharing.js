import { dayIndex, plannedRepetitions, progressionOf, validDate } from './core.js';

const SHARE_VERSION = 2;

export function encodeSharedChallenge(challenge, {reminderDate} = {}) {
  const payload = {
    version:SHARE_VERSION,
    name:challenge.name,
    duration:challenge.duration,
    progression:progressionOf(challenge),
    range:challenge.range ?? null,
    total:challenge.total ?? null,
    items:challenge.items.map(item => ({id:item.id, repetitions:Array.from({length:challenge.duration}, (_, day) => plannedRepetitions(challenge, item, day))}))
  };
  const shareId = challenge.shareId ?? challenge.id;
  if (shareId != null) payload.shareId = shareId;
  if (reminderDate != null) payload.reminder = {start:challenge.start, date:reminderDate};
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharedChallenge(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 100000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
    if (![1, SHARE_VERSION].includes(payload.version) || typeof payload.name !== 'string' ||
        !payload.name.trim() || payload.name.length > 100 ||
        !Number.isInteger(payload.duration) || payload.duration < 1 || payload.duration > 365 ||
        !Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 4) return null;
    const ids = new Set();
    for (const item of payload.items) {
      if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 120 || ids.has(item.id) ||
          !Array.isArray(item.repetitions) || item.repetitions.length !== payload.duration ||
          !item.repetitions.every(value => Number.isInteger(value) && value >= 1 && value <= 10000)) return null;
      ids.add(item.id);
    }
    if (payload.version === 1) return {name:payload.name, duration:payload.duration, items:payload.items};
    if (payload.shareId !== undefined && (typeof payload.shareId !== 'string' || !payload.shareId || payload.shareId.length > 120)) return null;
    if (payload.reminder !== undefined && (!payload.reminder || !validDate(payload.reminder.start) ||
        !validDate(payload.reminder.date) || dayIndex(payload.reminder.start, payload.reminder.date) < 0 ||
        dayIndex(payload.reminder.start, payload.reminder.date) >= payload.duration)) return null;
    const progression = payload.progression;
    if (!progression || !['percent', 'reps'].includes(progression.type) || !Number.isFinite(progression.value) ||
        progression.value < 0 || progression.value > (progression.type === 'percent' ? 20 : 100)) return null;
    const range = payload.range;
    if (range !== null && (!range || !Number.isInteger(range.min) || !Number.isInteger(range.max) ||
        range.min < 1 || range.max > 1000 || range.min > range.max ||
        !Number.isInteger(range.from) || range.from < 0 || range.from > payload.duration)) return null;
    const sum = payload.items.reduce((total, item) => total + item.repetitions.reduce((a, b) => a + b, 0), 0);
    if (payload.total !== null && (!Number.isSafeInteger(payload.total) || payload.total < 1 || payload.total !== sum)) return null;
    return {name:payload.name, duration:payload.duration, items:payload.items,
      progression:{type:progression.type, value:progression.value},
      percentage:progression.type === 'percent' ? progression.value : 0,
      range:range === null ? null : {min:range.min, max:range.max, from:range.from}, total:payload.total,
      ...(payload.shareId === undefined ? {} : {shareId:payload.shareId}),
      ...(payload.reminder === undefined ? {} : {reminder:{start:payload.reminder.start, date:payload.reminder.date}})};
  } catch {
    return null;
  }
}

export function findSharedChallenge(challenges, shared) {
  if (shared.shareId) {
    const matches = challenges.filter(challenge => (challenge.shareId ?? challenge.id) === shared.shareId);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return null;
  }
  const matches = challenges.filter(challenge => !challenge.shareId && challenge.name === shared.name &&
    challenge.duration === shared.duration && challenge.items.length === shared.items.length &&
    challenge.items.every((item, index) => item.id === shared.items[index].id &&
      shared.items[index].repetitions.every((value, day) => plannedRepetitions(challenge, item, day) === value)));
  return matches.length === 1 ? matches[0] : null;
}
