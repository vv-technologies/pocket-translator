/* engine.js — MOTORUL. Nu atinge ecranul, nu știe de HTML. Primește „piese” (deps) și un profil (tuning).

   Șirul de etape:   ascultare → [frază fixă | filtru „doar germană”] → traducere → voce
   Evenimente (engine.on):
     'state'          {phase, mic}   phase: idle | starting | listening | translating | speaking | restarting
     'german-interim' text           ce se aude acum (doar dacă pare germană)
     'german'         text           fraza care se traduce acum
     'romanian'       text           traducerea ('' = șterge)
     'notice'         mesaj          o problemă pe care omul trebuie s-o știe ('' = a trecut)
     'stopped'        {reason}       motorul s-a oprit (de utilizator sau din cauza unei erori fatale)
   Piese (deps): createRecognizer(), translate(text) → Promise<string>, speak(text,{rate,onStart,onEnd}) → Promise,
                 cancelSpeech(), looksGerman(text, confidence, gateOptions), log(mesaj), now()
   Jurnalul și metricile conțin doar stări, coduri și numere — niciodată text vorbit sau tradus. */
(() => {
  'use strict';

  const MSG = {
    denied: 'Microfon sau recunoaștere vocală refuzate. iPhone: Setări → Safari → Microfon = Permite; Setări → General → Tastatură → Activează dictarea.',
    network: 'Recunoașterea vocală nu are conexiune la serverele Apple.',
    language: 'Germana nu e disponibilă pentru recunoaștere pe acest dispozitiv.',
    storm: 'Recunoașterea se repornește prea des. Verifică microfonul.',
    overflow: 'Prea multe fraze — le-am sărit pe cele vechi.',
  };

  function normalize(text) {
    return String(text).toLowerCase().replace(/[^a-zäöüß\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  class Engine {
    constructor({ profile, deps }) {
      this.p = profile;
      this.d = deps;
      this.handlers = {};
      this.book = new Map(Object.entries(profile.phrasebook || {}).map(([k, v]) => [normalize(k), v]));
      this.gen = 0;                       // crește la fiecare STOP: rezultatele „vechi” se ignoră
      this.running = false;
      this._reset();
    }

    /* ---------- API public ---------- */
    on(evt, fn) { (this.handlers[evt] = this.handlers[evt] || []).push(fn); return this; }

    start() {
      if (this.running) return;
      this._reset();
      this.running = true;
      this.gen++;
      this._log('START');
      this._setPhase();
      this.watchdog = setInterval(() => this._tick(), this.p.watchdogMs);
      this._scheduleStart(0);
    }

    stop(reason = 'user') {
      if (!this.running) return;
      this.running = false;
      this.gen++;
      this.speaking = false; this.pumping = false;
      clearTimeout(this.startTimer); clearTimeout(this.silenceTimer); clearInterval(this.watchdog);
      this.queue.length = 0; this.lastInterim = '';
      try { this.rec && this.rec.abort(); } catch {}
      try { this.d.cancelSpeech && this.d.cancelSpeech(); } catch {}
      this.recActive = false;
      this._log('STOP:' + reason);
      this._setPhase();
      this._emit('stopped', { reason });
    }

    // pagina revine din fundal: repornește ascultarea
    resume() { if (this.running) this._scheduleStart(300); }

    metrics() {
      const m = { ...this.m };
      m.avgLatencyMs = m.latencyN ? Math.round(m.latencySum / m.latencyN) : 0;
      delete m.latencySum; delete m.latencyN;
      return m;
    }

    /* ---------- intern ---------- */
    _reset() {
      this.speaking = false; this.pumping = false; this.recActive = false; this.startPending = false; this.everStarted = false;
      this.rec = null; this.startTimer = null; this.silenceTimer = null; this.watchdog = null;
      this.lastInterim = ''; this.lastQueued = { text: '', at: 0 };
      this.lastRecEvent = 0; this.lastRecEnd = 0; this.speakingSince = 0;
      this.starts = []; this.queue = [];
      this.phase = ''; this.micOn = null;
      this.m = { heard: 0, accepted: 0, ignored: 0, phrasebook: 0, translated: 0, errors: 0, restarts: 0, watchdog: 0, latencyLastMs: 0, latencySum: 0, latencyN: 0 };
    }

    _now() { return this.d.now ? this.d.now() : Date.now(); }
    _log(m) { try { this.d.log && this.d.log(m); } catch {} }
    _emit(evt, ...a) { (this.handlers[evt] || []).forEach((f) => { try { f(...a); } catch { this._log('handler-error:' + evt); } }); }

    _setPhase() {
      const phase = !this.running ? 'idle' : this.speaking ? 'speaking' : this.pumping ? 'translating'
        : this.recActive ? 'listening' : this.everStarted ? 'restarting' : 'starting';
      const mic = this.running && this.recActive;
      if (phase !== this.phase || mic !== this.micOn) { this.phase = phase; this.micOn = mic; this._emit('state', { phase, mic }); }
    }

    /* ----- ascultare ----- */
    _scheduleStart(ms) { clearTimeout(this.startTimer); this.startPending = true; this.startTimer = setTimeout(() => this._startRec(), ms); }

    _startRec() {
      this.startPending = false;
      if (!this.running || this.speaking || this.recActive) return;
      const now = this._now(), p = this.p;
      while (this.starts.length && now - this.starts[0] > p.stormWindowMs) this.starts.shift();
      this.starts.push(now);
      if (this.starts.length > p.stormLimit) {
        this.starts.length = 0; this._log('restart-storm'); this._emit('notice', MSG.storm);
        return this._scheduleStart(3000);
      }
      this.m.restarts++;

      const rec = (this.rec = this.d.createRecognizer());
      rec.lang = p.lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;

      rec.onstart = () => {
        if (rec !== this.rec) return;
        this.recActive = true; this.everStarted = true; this.lastRecEvent = this._now();
        this._log('rec-start'); this._setPhase();
      };

      rec.onresult = (e) => {
        if (rec !== this.rec) return;
        this.lastRecEvent = this._now();
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          const t = ((res[0] && res[0].transcript) || '').trim();
          if (!t) continue;
          if (res.isFinal) { clearTimeout(this.silenceTimer); this.lastInterim = ''; this._accept(t, (res[0] && res[0].confidence) || 0); }
          else interim += (interim ? ' ' : '') + t;
        }
        if (interim) {
          this.lastInterim = interim;
          if (this.d.looksGerman(interim, 0, p.gate)) this._emit('german-interim', interim);
          clearTimeout(this.silenceTimer);
          this.silenceTimer = setTimeout(() => {   // Safari întârzie uneori semnalul „final”
            const t = this.lastInterim; this.lastInterim = '';
            if (t && this.running && !this.speaking) { this._accept(t, 0); try { rec.stop(); } catch {} }
          }, p.silenceMs);
        }
      };

      rec.onerror = (e) => {
        if (rec !== this.rec) return;
        const code = e.error;
        this._log('rec-error:' + code);
        if (code === 'no-speech' || code === 'aborted') return;
        if (code === 'not-allowed' || code === 'service-not-allowed') { this._emit('notice', MSG.denied); this.stop('denied'); }
        else if (code === 'language-not-supported') { this._emit('notice', MSG.language); this.stop('language'); }
        else if (code === 'network') this._emit('notice', MSG.network);
        else this._emit('notice', 'Eroare recunoaștere: ' + code);
      };

      rec.onend = () => {
        if (rec !== this.rec) return;
        this.recActive = false; this.lastRecEnd = this._now(); this._log('rec-end'); this._setPhase();
        if (this.running && !this.speaking) this._scheduleStart(p.restartMs);   // Safari încheie sesiunile singur
      };

      try { rec.start(); } catch { this._log('rec-start-exception'); this._scheduleStart(800); }
    }

    /* ----- ce facem cu o frază ----- */
    _accept(text, confidence) {
      const t = text.trim();
      if (!t) return;
      this.m.heard++;
      const now = this._now(), key = normalize(t);
      const fixed = this.book.get(key);
      if (!fixed && !this.d.looksGerman(t, confidence, this.p.gate)) { this.m.ignored++; this._log('ignorat (nu pare germană)'); return; }
      if (key === this.lastQueued.text && now - this.lastQueued.at < this.p.dedupeMs) return;   // interim promovat vs. final
      this.lastQueued = { text: key, at: now };
      this.m.accepted++;
      this._log((fixed ? 'phrasebook' : 'german-ok') + ' (' + t.split(/\s+/).length + ' cuvinte)');
      this.queue.push({ de: t, ro: fixed || null, at: now });
      this._pump();
    }

    async _pump() {
      if (this.pumping) return;
      const gen = this.gen;
      this.pumping = true; this._setPhase();
      while (this.queue.length && this.running && gen === this.gen) {
        if (this.queue.length > this.p.maxQueue) { this.queue.splice(0, this.queue.length - 2); this._emit('notice', MSG.overflow); }
        const item = this.queue.shift();
        this._emit('german', item.de); this._emit('romanian', '');
        try {
          let ro = item.ro;
          if (ro) this.m.phrasebook++;
          else ro = await this.d.translate(item.de);
          if (!this.running || gen !== this.gen) break;
          this.m.translated++;
          const lat = this._now() - item.at; this.m.latencyLastMs = lat; this.m.latencySum += lat; this.m.latencyN++;
          this._log('translate-ok');
          this._emit('romanian', ro); this._emit('notice', '');
          await this._speak(ro, gen);
        } catch (e) {
          if (gen !== this.gen) break;
          this.m.errors++; this._log('translate-error');
          this._emit('notice', (e && e.message) || 'Eroare la traducere.');
        }
      }
      if (gen === this.gen) { this.pumping = false; this._setPhase(); }
    }

    _speak(text, gen) {
      return this.d.speak(text, {
        rate: this.p.rate,
        onStart: () => {
          if (gen !== this.gen) return;
          this.speaking = true; this.speakingSince = this._now(); this._log('speak-start');
          try { this.rec && this.rec.abort(); } catch {}        // fără recunoaștere cât vorbește → fără buclă
          clearTimeout(this.silenceTimer); this._setPhase();
        },
        onEnd: () => {
          if (gen !== this.gen) return;
          this.speaking = false; this._log('speak-end');
          if (this.running) this._scheduleStart(this.p.afterSpeakMs);
          this._setPhase();
        },
      });
    }

    /* ----- paznicul: nu rămâne niciodată blocat ----- */
    _tick() {
      if (!this.running) return;
      const now = this._now(), p = this.p;
      if (this.speaking && now - this.speakingSince > p.stuckSpeakMs) { this.speaking = false; this.m.watchdog++; this._log('watchdog: speaking reset'); this._setPhase(); }
      if (!this.speaking && !this.recActive && !this.startPending && now - this.lastRecEnd > p.idleRestartMs) { this.m.watchdog++; this._log('watchdog: restart'); this._scheduleStart(0); }
      if (this.recActive && this.lastRecEvent && now - this.lastRecEvent > p.stuckSessionMs) { this.m.watchdog++; this._log('watchdog: stale session'); try { this.rec.abort(); } catch {} }
    }
  }

  Engine.normalize = normalize;
  if (typeof module !== 'undefined' && module.exports) module.exports = { Engine, normalize };
  else (window.PT = window.PT || {}).Engine = Engine;
})();
