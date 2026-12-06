import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { decodeSharedChallenge, encodeSharedChallenge } from '../challenge-sharing.js';

test('shared challenges round-trip with their daily plan', () => {
  const challenge = {name:'Défi de l’été', duration:3, items:[{id:'squat', repetitions:[10, 12, 14]}]};
  assert.deepEqual(decodeSharedChallenge(encodeSharedChallenge(challenge)), challenge);
});

test('shared challenge decoder rejects malformed or unsafe plans', () => {
  assert.equal(decodeSharedChallenge('not-a-link'), null);
  const invalid = btoa(JSON.stringify({version:1, name:'Défi', duration:2,
    items:[{id:'squat', repetitions:[10]}]})).replace(/=/g, '');
  assert.equal(decodeSharedChallenge(invalid), null);
});
