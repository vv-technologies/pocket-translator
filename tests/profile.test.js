// Rulează cu:  node tests/profile.test.js — verifică profilul (frazele fixe) ca să nu apară greșeli la editare.
const assert = require('node:assert/strict');
const { normalize } = require('../engine.js');
const { looksGerman } = require('../gate.js');
const { curier } = require('../profile.js');

const seen = new Map();
for (const [k, v] of Object.entries(curier.phrasebook)) {
  const n = normalize(k);
  assert.equal(k, n, `cheia trebuie scrisă normalizat (litere mici, fără punctuație): "${k}" → "${n}"`);
  assert.ok(!seen.has(n), 'cheie duplicată: ' + k); seen.set(n, v);
  assert.ok(typeof v === 'string' && v.trim().length > 0, 'traducere goală pentru: ' + k);
  assert.ok(!looksGerman(v, 0.9), 'traducerea nu trebuie să pară germană: ' + v);
}
for (const f of ['lang', 'silenceMs', 'watchdogMs', 'maxQueue', 'gate']) assert.ok(curier[f] !== undefined, 'lipsește câmpul: ' + f);
console.log(`profil: ${seen.size} fraze fixe, toate valide`);
