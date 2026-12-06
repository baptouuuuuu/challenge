import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { decodeSharedChallenge, encodeSharedChallenge, findSharedChallenge } from '../challenge-sharing.js';
import { currentSettings } from '../core.js';

test('shared challenges retain settings, exact daily plans and no personal statuses', () => {
  const challenge = {name:'Défi de l’été', start:'2026-12-01', duration:3, progression:{type:'reps', value:1},
    percentage:0, range:{min:10, max:20, from:0}, total:60,
    items:[{id:'squat', repetitions:[10, 20, 30]}], statuses:{'2026-12-01':'done'}};
  const shared = decodeSharedChallenge(encodeSharedChallenge(challenge));
  assert.deepEqual(shared, {name:challenge.name, duration:3, progression:challenge.progression,
    percentage:0, range:challenge.range, total:60, items:challenge.items});
  const imported = {...shared, start:'2026-12-06', statuses:{}};
  const settings = currentSettings(imported, '2026-12-06');
  assert.equal(settings.min, 10);
  assert.equal(settings.max, 20);
  assert.deepEqual(settings.progression, challenge.progression);
  assert.equal(settings.total, 60);
});

test('shares legacy calculated repetitions and preserves range offsets and percent progression', () => {
  const challenge = {name:'Ancien', duration:3, percentage:10, range:{min:10, max:20, from:1},
    items:[{id:'squat', initial:10}], total:null};
  const shared = decodeSharedChallenge(encodeSharedChallenge(challenge));
  assert.deepEqual(shared.items[0].repetitions, [10, 11, 12]);
  assert.deepEqual(shared.progression, {type:'percent', value:10});
  assert.deepEqual(shared.range, challenge.range);
  assert.equal(shared.total, null);
});

test('importing a challenge edited for a later day does not reduce its shared range', () => {
  for (const progression of [{type:'reps', value:1}, {type:'percent', value:10}]) {
    const challenge = {name:'Defi', start:'2026-12-01', duration:3, progression,
      range:{min:10, max:20, from:1}, total:null,
      items:[{id:'squat', repetitions:[8, 10, 11]}], statuses:{'2026-12-01':'done'}};
    const shared = decodeSharedChallenge(encodeSharedChallenge(challenge));
    const imported = {...shared, start:'2026-12-06', statuses:{}};
    assert.deepEqual(shared.range, challenge.range);
    assert.deepEqual(shared.progression, progression);
    assert.deepEqual(shared.items, challenge.items);
    const firstDay = currentSettings(imported, '2026-12-06');
    assert.deepEqual([firstDay.min, firstDay.max, firstDay.rangePending], [10, 20, true]);
    const secondDay = currentSettings(imported, '2026-12-07');
    assert.deepEqual([secondDay.min, secondDay.max, secondDay.rangePending], [10, 20, false]);
    const thirdDay = currentSettings(imported, '2026-12-08');
    assert.deepEqual([thirdDay.min, thirdDay.max],
      progression.type === 'reps' ? [11, 21] : [11, 22]);
  }
});

test('old version one links remain readable', () => {
  const payload = {version:1, name:'Defi', duration:2, items:[{id:'squat', repetitions:[5, 6]}]};
  const encoded = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.deepEqual(decodeSharedChallenge(encoded), {name:'Defi', duration:2, items:payload.items});
});

test('shared challenge decoder rejects malformed or unsafe plans', () => {
  assert.equal(decodeSharedChallenge('not-a-link'), null);
  const invalid = btoa(JSON.stringify({version:1, name:'Défi', duration:2,
    items:[{id:'squat', repetitions:[10]}]})).replace(/=/g, '');
  assert.equal(decodeSharedChallenge(invalid), null);
});

test('invalid settings and totals are rejected instead of silently changing them', () => {
  const payload = {version:2, name:'Defi', duration:2, progression:{type:'reps', value:2},
    range:{min:5, max:20, from:0}, total:22, items:[{id:'squat', repetitions:[10, 12]}]};
  const encode = value => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.ok(decodeSharedChallenge(encode(payload)));
  assert.equal(decodeSharedChallenge(encode({...payload, range:{min:5, max:1001, from:0}})), null);
  assert.equal(decodeSharedChallenge(encode({...payload, progression:{type:'reps', value:101}})), null);
  assert.equal(decodeSharedChallenge(encode({...payload, total:21})), null);
  assert.equal(decodeSharedChallenge(encode({...payload, items:[{id:'squat', repetitions:[10, 10001]}]})), null);
});

test('sharing accepts the maximum configured range and maximum daily repetitions', () => {
  const challenge = {name:'Maximum', duration:1, progression:{type:'percent', value:20},
    range:{min:1, max:1000, from:0}, total:10000,
    items:[{id:'squat', repetitions:[10000]}]};
  const shared = decodeSharedChallenge(encodeSharedChallenge(challenge));
  assert.equal(shared.range.max, 1000);
  assert.equal(shared.items[0].repetitions[0], 10000);
  assert.equal(shared.total, 10000);
});

test('reminders retain the challenge identity, original dates and full plan without personal statuses', () => {
  const challenge = {id:'original', name:'Defi', start:'2026-12-01', duration:3,
    progression:{type:'reps', value:1}, range:{min:10, max:20, from:0}, total:null,
    items:[{id:'squat', repetitions:[10, 11, 12]}], statuses:{'2026-12-02':'done'}};
  const reminder = decodeSharedChallenge(encodeSharedChallenge(challenge, {reminderDate:'2026-12-02'}));
  assert.equal(reminder.shareId, 'original');
  assert.deepEqual(reminder.reminder, {start:'2026-12-01', date:'2026-12-02'});
  assert.deepEqual(reminder.items, challenge.items);
  assert.equal(reminder.statuses, undefined);
  const reshared = decodeSharedChallenge(encodeSharedChallenge({...challenge, id:'copy', shareId:'original'}, {reminderDate:'2026-12-03'}));
  assert.equal(reshared.shareId, 'original');
  assert.equal(decodeSharedChallenge(encodeSharedChallenge(challenge, {reminderDate:'2026-12-04'})), null);
  assert.equal(decodeSharedChallenge(encodeSharedChallenge(challenge, {reminderDate:'2026-02-30'})), null);
});

test('reminders find the existing challenge by identity even when its plan changed', () => {
  const shared = {shareId:'original', name:'Defi', duration:2, items:[{id:'squat', repetitions:[10, 11]}]};
  const original = {id:'original', ...shared, items:[{id:'squat', repetitions:[22, 23]}]};
  const copy = {...original, id:'copy', shareId:'original'};
  assert.equal(findSharedChallenge([original], shared), original);
  assert.equal(findSharedChallenge([copy], shared), copy);
  assert.equal(findSharedChallenge([original, copy], shared), null);
  assert.equal(findSharedChallenge([{...copy, shareId:'different'}], shared), null);
});

test('legacy imports match only a unique identical challenge', () => {
  const shared = {shareId:'original', name:'Defi', duration:2, items:[{id:'squat', repetitions:[10, 11]}]};
  const legacy = {id:'old-copy', name:'Defi', duration:2, percentage:10, items:[{id:'squat', initial:10}]};
  assert.equal(findSharedChallenge([legacy], shared), legacy);
  assert.equal(findSharedChallenge([legacy, {...legacy, id:'another'}], shared), null);
  assert.equal(findSharedChallenge([{...legacy, items:[{id:'squat', repetitions:[10, 12]}]}], shared), null);
});
