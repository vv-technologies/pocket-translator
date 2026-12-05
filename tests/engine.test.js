// Rulează cu:  node tests/engine.test.js   — testează motorul fără browser, cu „piese” false.
const assert = require('node:assert/strict');
const { Engine } = require('../engine.js');
const { looksGerman } = require('../gate.js');
const profiles = require('../profile.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// profil cu timpi mici ca testele să fie rapide
const fast = () => ({
  ...profiles.curier, silenceMs: 40, restartMs: 5, afterSpeakMs: 5, dedupeMs: 30, watchdogMs: 30,
  idleRestartMs: 60, stuckSpeakMs: 200, stuckSessionMs: 5000, stormLimit: 5, stormWindowMs: 1000, maxQueue: 3,
});

function make({ translate, silentStart = false, endsImmediately = false, speakMs = 10 } = {}) {
  const t = { recs: [], translateCalls: [], spoken: [], cancels: 0 };
  class Rec {
    constructor() { t.recs.push(this); this.aborted = false; this.stopped = false; }
    start() {
      if (silentStart) return;
      setTimeout(() => { this.onstart && this.onstart(); if (endsImmediately) setTimeout(() => this.onend && this.onend(), 1); }, 1);
    }
    abort() { this.aborted = true; setTimeout(() => this.onend && this.onend(), 1); }
    stop() { this.stopped = true; setTimeout(() => this.onend && this.onend(), 1); }
    say(text, isFinal = true, confidence = 0.9) { const r = [{ transcript: text, confidence }]; r.isFinal = isFinal; this.onresult({ resultIndex: 0, results: [r] }); }
  }
  const deps = {
    createRecognizer: () => new Rec(),
    translate: translate || (async (x) => { t.translateCalls.push(x); return 'RO:' + x; }),
    speak: (text, h) => new Promise((res) => { t.spoken.push(text); h.onStart(); setTimeout(() => { h.onEnd(); res(); }, speakMs); }),
    cancelSpeech: () => { t.cancels++; },
    looksGerman,
    log: () => {},
  };
  const events = { notice: [], romanian: [], german: [], states: [], stopped: [] };
  const eng = new Engine({ profile: fast(), deps });
  eng.on('notice', (m) => events.notice.push(m)).on('romanian', (m) => events.romanian.push(m)).on('german', (m) => events.german.push(m))
    .on('state', (s) => events.states.push(s.phase)).on('stopped', (s) => events.stopped.push(s.reason));
  const rec = () => t.recs[t.recs.length - 1];
  return { eng, t, events, rec };
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('START pornește ascultarea și ajunge în „listening”', async () => {
  const { eng, events, rec, t } = make();
  eng.start(); await sleep(30);
  assert.equal(t.recs.length, 1); assert.equal(rec().lang, 'de-DE');
  assert.equal(eng.phase, 'listening'); assert.ok(events.states.includes('starting'));
  eng.stop();
});

test('germană → tradusă → rostită; ascultarea se oprește în timpul vocii și revine', async () => {
  const { eng, t, events, rec } = make();
  eng.start(); await sleep(20);
  const first = rec();
  first.say('Wo kann ich das Paket abholen bitte'); await sleep(80);
  assert.deepEqual(t.translateCalls, ['Wo kann ich das Paket abholen bitte']);
  assert.deepEqual(t.spoken, ['RO:Wo kann ich das Paket abholen bitte']);
  assert.ok(first.aborted, 'ascultarea oprită cât vorbește');
  assert.ok(t.recs.length >= 2 && eng.phase === 'listening', 'a revenit la ascultare');
  assert.ok(events.states.includes('speaking'));
  eng.stop();
});

test('româna e ignorată: fără traducere, fără voce', async () => {
  const { eng, t, rec } = make();
  eng.start(); await sleep(20);
  rec().say('Bună ziua, am un colet pentru dumneavoastră');
  rec().say('Buna ziua am un colet pentru dumneavoastra');
  await sleep(50);
  assert.equal(t.translateCalls.length, 0); assert.equal(t.spoken.length, 0);
  assert.equal(eng.metrics().ignored, 2);
  eng.stop();
});

test('frază fixă (phrasebook): instant, fără rețea, chiar și cu încredere mică', async () => {
  const { eng, t, rec } = make();
  eng.start(); await sleep(20);
  rec().say('Bitte unterschreiben Sie hier.', true, 0.05); await sleep(50);
  assert.equal(t.translateCalls.length, 0);
  assert.deepEqual(t.spoken, ['Vă rog să semnați aici.']);
  assert.equal(eng.metrics().phrasebook, 1);
  eng.stop();
});

test('fără cache: aceeași frază (în afara intervalului) cere traducere de două ori', async () => {
  const { eng, t, rec } = make();
  eng.start(); await sleep(20);
  rec().say('Ich habe heute leider keine Zeit mehr'); await sleep(70);
  rec().say('Ich habe heute leider keine Zeit mehr'); await sleep(70);
  assert.equal(t.translateCalls.length, 2);
  eng.stop();
});

test('aceeași frază de două ori imediat (interim promovat + final) se traduce o singură dată', async () => {
  const { eng, t, rec } = make();
  eng.start(); await sleep(20);
  rec().say('Ich habe heute leider keine Zeit mehr'); rec().say('Ich habe heute leider keine Zeit mehr'); await sleep(70);
  assert.equal(t.translateCalls.length, 1);
  eng.stop();
});

test('fără semnal „final”: după tăcere, fraza interim e acceptată', async () => {
  const { eng, t, rec } = make();
  eng.start(); await sleep(20);
  const r = rec();
  r.say('Ich habe heute leider keine Zeit mehr', false); await sleep(100);
  assert.equal(t.translateCalls.length, 1); assert.ok(r.stopped, 'sesiunea oprită ca să se reia');
  eng.stop();
});

test('eroare de traducere: mesaj, dar motorul merge mai departe', async () => {
  let n = 0; const calls = [];
  const { eng, events, t, rec } = make({ translate: async (x) => { calls.push(x); if (++n === 1) throw new Error('Traducerea a eșuat.'); return 'RO:' + x; } });
  eng.start(); await sleep(20);
  rec().say('Ich habe heute leider keine Zeit mehr'); await sleep(60);
  assert.ok(events.notice.includes('Traducerea a eșuat.')); assert.ok(eng.running);
  rec().say('Wo kann ich das Paket abholen bitte'); await sleep(80);
  assert.deepEqual(t.spoken, ['RO:Wo kann ich das Paket abholen bitte']);
  assert.equal(eng.metrics().errors, 1);
  eng.stop();
});

test('paznicul repornește o ascultare care nu a pornit niciodată', async () => {
  const { eng, t } = make({ silentStart: true });
  eng.start(); await sleep(250);
  assert.ok(t.recs.length >= 2, 'paznicul a repornit: ' + t.recs.length);
  assert.ok(eng.metrics().watchdog >= 1);
  eng.stop();
});

test('furtună de reporniri: avertisment și frână', async () => {
  const { eng, t, events } = make({ endsImmediately: true });
  eng.start(); await sleep(300);
  assert.ok(events.notice.some((m) => /prea des/.test(m)));
  assert.ok(t.recs.length <= 8, 'frâna a ținut: ' + t.recs.length);
  eng.stop();
});

test('permisiune refuzată: mesaj + oprire', async () => {
  const { eng, events, rec } = make();
  eng.start(); await sleep(20);
  rec().onerror({ error: 'not-allowed' });
  assert.equal(eng.running, false); assert.deepEqual(events.stopped, ['denied']);
  assert.ok(events.notice.some((m) => /refuzate/.test(m)));
});

test('STOP: golește coada; o traducere întârziată nu mai apare după STOP', async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const { eng, events, t, rec } = make({ translate: async (x) => { await gate; return 'RO:' + x; } });
  eng.start(); await sleep(20);
  rec().say('Ich habe heute leider keine Zeit mehr'); await sleep(20);
  eng.stop(); release(); await sleep(50);
  assert.equal(t.spoken.length, 0); assert.ok(!events.romanian.some((x) => x.startsWith('RO:')));
  assert.equal(eng.phase, 'idle'); assert.ok(t.cancels >= 1);
});

test('STOP apoi START imediat: sesiunea veche nu se amestecă cu cea nouă', async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const { eng, events, t, rec } = make({ translate: async (x) => { await gate; return 'RO:' + x; } });
  eng.start(); await sleep(20);
  rec().say('Ich habe heute leider keine Zeit mehr'); await sleep(20);
  eng.stop(); eng.start(); release(); await sleep(60);
  assert.equal(t.spoken.length, 0, 'nimic din sesiunea veche'); assert.equal(eng.phase, 'listening');
  eng.stop();
});

test('coadă prea lungă: sare frazele vechi și avertizează', async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const { eng, events, rec } = make({ translate: async (x) => { await gate; return 'RO:' + x; } });
  eng.start(); await sleep(20);
  for (let i = 1; i <= 6; i++) { rec().say('Ich habe heute leider keine Zeit mehr nummer ' + 'eins zwei drei vier fünf sechs'.split(' ')[i - 1]); await sleep(35); }
  release(); await sleep(150);
  assert.ok(events.notice.some((m) => /sărit/.test(m)));
  eng.stop();
});

test('metricile nu conțin text', async () => {
  const { eng, rec } = make();
  eng.start(); await sleep(20);
  rec().say('Wo kann ich das Paket abholen bitte'); await sleep(80);
  const m = eng.metrics();
  assert.ok(Object.values(m).every((v) => typeof v === 'number'));
  assert.equal(m.translated, 1); assert.ok(m.latencyLastMs >= 0);
  eng.stop();
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('  ok  ' + name); } catch (e) { failed++; console.log('  EȘEC ' + name + '\n       ' + e.message); }
  }
  console.log(failed ? `\n${failed} teste au eșuat` : `\nmotor: toate cele ${tests.length} teste au trecut`);
  process.exit(failed ? 1 : 0);
})();
