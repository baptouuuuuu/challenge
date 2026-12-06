import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { addDays, challengeToday, currentStreak, dayIndex, generatePlan, repetitions, validateChallenge, rescheduleChallenge, prependChallengeDays, setDailyRepetitions } from '../core.js';

test('calendar arithmetic handles month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dayIndex('2026-12-31', '2027-01-01'), 1);
  assert.equal(dayIndex('2026-03-28', '2026-03-30'), 2);
});

test('progression compounds from the original unrounded value', () => {
  assert.equal(repetitions(10, 10, 0), 10);
  assert.equal(repetitions(10, 10, 2), 12);
  assert.equal(repetitions(11, 0, 100), 11);
});

test('validates selection, range and excessive progression', () => {
  const valid = {name:'Défi', duration:30, min:5, max:10, percentage:1, exercises:['a']};
  assert.equal(validateChallenge(valid), '');
  assert.ok(validateChallenge({...valid, exercises:[]}));
  assert.ok(validateChallenge({...valid, exercises:['a','a']}));
  assert.ok(validateChallenge({...valid, min:11}));
  assert.ok(validateChallenge({...valid, duration:365, percentage:20}));
});

test('draws and retains a separate value for each exercise and day', () => {
  const draws = [0, 0.99, 0.5, 0.99, 0, 0.5];
  const plan = generatePlan({duration:3, min:10, max:20, percentage:10, exercises:['a', 'b']}, () => draws.shift());
  assert.deepEqual(plan, [[10, 22, 18], [20, 11, 18]]);
});

test('fits an exact total across exercises while respecting progressive daily bounds', () => {
  const settings = {name:'Défi', duration:7, min:5, max:12, percentage:5, exercises:['a', 'b']};
  const minimum = Array.from({length:settings.duration}, (_, day) => repetitions(settings.min, settings.percentage, day) * 2).reduce((a, b) => a + b);
  const maximum = Array.from({length:settings.duration}, (_, day) => repetitions(settings.max, settings.percentage, day) * 2).reduce((a, b) => a + b);
  for (const total of [minimum, minimum + 1, 120, maximum - 1, maximum]) {
    assert.equal(validateChallenge({...settings, total}), '');
    const plan = generatePlan({...settings, total});
    assert.equal(plan.flat().reduce((a, b) => a + b), total);
    for (const days of plan) days.forEach((value, day) => {
      assert.ok(Number.isInteger(value));
      assert.ok(value >= repetitions(settings.min, settings.percentage, day));
      assert.ok(value <= repetitions(settings.max, settings.percentage, day));
    });
  }
  assert.ok(validateChallenge({...settings, total:minimum - 1}));
  assert.ok(validateChallenge({...settings, total:maximum + 1}));
  assert.ok(validateChallenge({...settings, total:1.5}));
});

test('handles a fixed range and a one-day total', () => {
  const settings = {name:'Défi', duration:1, min:10, max:10, percentage:0, exercises:['a', 'b'], total:20};
  assert.equal(validateChallenge(settings), '');
  assert.deepEqual(generatePlan(settings), [[10], [10]]);
  assert.ok(validateChallenge({...settings, total:19}));
});

test('daily status and streak respect missing days, corrections and challenge boundaries', () => {
  const c = {start:'2026-12-30', duration:4, statuses:{'2026-12-30':'done', '2026-12-31':'done'}};
  assert.equal(challengeToday(c, '2026-12-29'), 'upcoming');
  assert.equal(currentStreak(c, '2026-12-29'), 0);
  assert.equal(challengeToday(c, '2026-12-31'), 'done');
  assert.equal(currentStreak(c, '2026-12-31'), 2);
  assert.equal(challengeToday(c, '2027-01-01'), 'todo');
  assert.equal(currentStreak(c, '2027-01-01'), 2);
  assert.equal(currentStreak(c, '2027-01-02'), 0);
  c.statuses['2027-01-01'] = 'done';
  assert.equal(currentStreak(c, '2027-01-02'), 3);
  c.statuses['2027-01-02'] = 'missed';
  assert.equal(challengeToday(c, '2027-01-02'), 'missed');
  assert.equal(currentStreak(c, '2027-01-02'), 0);
  c.statuses['2027-01-02'] = 'done';
  assert.equal(currentStreak(c, '2027-01-10'), 4);
  assert.equal(challengeToday(c, '2027-01-10'), 'ended');
  delete c.statuses['2026-12-31'];
  assert.equal(currentStreak(c, '2027-01-10'), 2);
});

test('rescheduling keeps past and done days and applies reps progression', () => {
  const today = '2024-03-04', start = '2024-03-01';
  const plan = generatePlan({duration:6, min:5, max:8, progression:{type:'reps', value:1}, exercises:['a']});
  const c = {id:'1', name:'x', start, duration:6, percentage:0, total:null, items:[{id:'a', repetitions:plan[0]}], statuses:{'2024-03-04':'done'}};
  const r = rescheduleChallenge(c, {name:'y', duration:10, min:10, max:10, progression:{type:'reps', value:2}, total:null}, today);
  assert.equal(r.error, undefined);
  const reps = r.challenge.items[0].repetitions;
  assert.deepEqual(reps.slice(0, 4), plan[0].slice(0, 4));
  assert.deepEqual(reps.slice(4), [10, 12, 14, 16, 18, 20]);
  assert.equal(rescheduleChallenge({...c, statuses:{}}, {name:'y', duration:10, min:10, max:10, progression:{type:'reps', value:0}, total:null}, today).challenge.items[0].repetitions[3], 10);
  assert.ok(rescheduleChallenge(c, {name:'y', duration:3, min:10, max:10, progression:{type:'reps', value:0}, total:null}, today).error);
  assert.ok(rescheduleChallenge(c, {name:'y', duration:6, min:10, max:10, progression:{type:'reps', value:0}, total:null}, '2024-03-10').error);
});

test('individual repetitions can be changed without moving other days or statuses', () => {
  const c = {start:'2026-12-01', duration:3, total:30, percentage:0,
    items:[{id:'a', initial:10}], statuses:{'2026-12-01':'done'}};
  const result = setDailyRepetitions(c, '2026-12-01', [25]).challenge;
  assert.deepEqual(result.items[0].repetitions, [25, 10, 10]);
  assert.deepEqual(result.statuses, c.statuses);
  assert.equal(result.total, null);
  assert.equal(setDailyRepetitions(c, '2026-12-01', [10]).challenge.total, 30);
  assert.ok(setDailyRepetitions(c, '2026-11-30', [10]).error);
  assert.ok(setDailyRepetitions(c, '2026-12-01', [10001]).error);
});

test('adding earlier days keeps the original dates, plans and statuses', () => {
  const c = {start:'2026-12-01', duration:3, total:36, range:{min:10, max:12, from:1},
    items:[{id:'a', repetitions:[10, 12, 14]}], statuses:{'2026-12-01':'done'}};
  const result = prependChallengeDays(c, '2026-11-29').challenge;
  assert.equal(result.start, '2026-11-29');
  assert.equal(result.duration, 5);
  assert.deepEqual(result.items[0].repetitions, [10, 10, 10, 12, 14]);
  assert.deepEqual(result.statuses, c.statuses);
  assert.equal(result.range.from, 3);
  assert.equal(result.total, null);
  assert.ok(prependChallengeDays(c, '2026-12-01').error);
  assert.ok(prependChallengeDays(c, '2025-01-01').error);
  assert.ok(prependChallengeDays(c, '2026-02-30').error);
});
