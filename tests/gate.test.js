// Rulează cu:  node tests/gate.test.js
const assert = require('node:assert/strict');
const { looksGerman } = require('../gate.js');

const yes = [
  ['Guten Tag, ich habe ein Paket für Sie.', 0.9],
  ['Können Sie bitte hier unterschreiben', 0],
  ['Danke', 0],
  ['Tür', 0],
  ['Wo kann ich das Paket abgeben bitte', 0.8],
];
const no = [
  ['Bună ziua, am un colet pentru dumneavoastră', 0.9],   // diacritice românești
  ['Buna ziua am un colet pentru dumneavoastra', 0.9],     // fără diacritice
  ['Da multumesc mult', 0],                                // „da” nu e cuvânt german aici
  ['Guten Tag ich habe ein Paket für Sie', 0.1],           // încredere prea mică
  ['', 0],
];
for (const [t, c] of yes) assert.equal(looksGerman(t, c), true, 'ar trebui germană: ' + t);
for (const [t, c] of no) assert.equal(looksGerman(t, c), false, 'nu ar trebui germană: ' + t);
console.log('gate: toate testele au trecut');
