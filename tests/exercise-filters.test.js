import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { exercises } from '../exercises.js';
import { isPopular, matchesExercise, sortExercises } from '../exercise-filters.js';

const byId = id => exercises.find(exercise => exercise.id === `repdb:${id}`);

test('popular exercises are real, unweighted and ranked first', () => {
  const ordered = sortExercises(exercises);
  assert.deepEqual(ordered.slice(0, 3).map(e => e.id), ['repdb:bodyweight-squat', 'repdb:push-up', 'repdb:lunge']);
  assert.ok(ordered.slice(0, 13).every(e => isPopular(e) && e.equipmentGroups.includes('none')));
  assert.notEqual(sortExercises(exercises, 'name')[0].id, ordered[0].id);
});

test('search and filters match Fitness Maker equipment and body semantics', () => {
  const pushup = byId('push-up'), squat = byId('bodyweight-squat'), crunch = byId('crunches'), dumbbell = byId('db-squat');
  assert.ok(matchesExercise(pushup, {search:'pompes', bodyParts:['chest'], types:['strength']}));
  assert.ok(matchesExercise(squat, {search:'fLexion jambes', bodyParts:['thighs']}));
  assert.ok(matchesExercise(crunch, {search:'abdos', bodyParts:['abs'], equipmentGroups:[]}));
  assert.equal(matchesExercise(dumbbell, {equipmentGroups:[]}), false);
  assert.ok(matchesExercise(dumbbell, {equipmentGroups:['dumbbell']}));
  assert.equal(matchesExercise(pushup, {types:['mobility']}), false);
  assert.equal(matchesExercise(pushup, {bodyParts:['calves']}), false);
});
