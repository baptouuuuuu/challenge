import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { addDays, dayIndex, repetitions, validateChallenge } from '../core.js';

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
