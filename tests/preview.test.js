import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { previewPlan } from '../preview.js';

test('preview produces the same randomized plan when settings are saved', () => {
  const values = {name:'Défi', duration:10, min:5, max:12, progression:{type:'reps', value:1},
    exercises:['a', 'b'], total:250};
  const first = previewPlan(values, '2026-12-01', 12345).challenge;
  const saved = previewPlan(values, '2026-12-01', 12345).challenge;
  assert.deepEqual(saved.items, first.items);
  assert.equal(first.items.flatMap(item => item.repetitions).reduce((a, b) => a + b), 250);
  assert.notDeepEqual(previewPlan({...values, progression:{type:'reps', value:2}, total:null}, '2026-12-01', 12345).challenge.items, first.items);
  assert.ok(previewPlan({...values, total:1}, '2026-12-01', 12345).error);
  assert.ok(previewPlan({...values, exercises:[]}, '2026-12-01', 12345).error);
});

test('editing preview preserves past and completed days and matches the saved plan', () => {
  const challenge = {name:'Défi', start:'2026-12-01', duration:5, percentage:0,
    items:[{id:'a', repetitions:[2, 3, 4, 5, 6]}], statuses:{'2026-12-03':'done'}};
  const values = {name:'Défi', duration:7, min:10, max:15, progression:{type:'reps', value:1}, total:null};
  const preview = previewPlan(values, '2026-12-03', 12345, challenge).challenge;
  const saved = previewPlan(values, '2026-12-03', 12345, challenge).challenge;
  assert.deepEqual(preview.items[0].repetitions.slice(0, 3), [2, 3, 4]);
  assert.deepEqual(saved, preview);
  assert.ok(previewPlan({...values, total:1}, '2026-12-03', 12345, challenge).error);
});

test('new challenges may start in the past but reject invalid or future dates', () => {
  const values = {name:'Défi', start:'2026-11-29', duration:5, min:5, max:10,
    progression:{type:'percent', value:0}, exercises:['a'], total:null};
  assert.equal(previewPlan(values, '2026-12-01', 1).challenge.start, values.start);
  assert.ok(previewPlan({...values, start:'2026-12-02'}, '2026-12-01', 1).error);
  assert.ok(previewPlan({...values, start:'2026-02-30'}, '2026-12-01', 1).error);
});
