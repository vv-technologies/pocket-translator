/* app.js — INTERFAȚA: leagă motorul (engine.js) de ecran. Butonul START/STOP, textele, ecranul negru, consimțământul.
   Aici nu e logică de traducere: dacă schimbi ceva în aspect, motorul rămâne neatins. */
(() => {
  'use strict';
  const PT = window.PT, $ = PT.$, SR = PT.SR, cfg = PT.cfg, save = PT.save, dlog = PT.log;

  let engine = null, wakeLock = null, sawHidden = false, idleTimer = null, holdTimer = null;
  const isRunning = () => !!(engine && engine.running);

  /* ---------- ecran ---------- */
  const HINTS = { idle: 'Pregătit', starting: 'Pornesc…', listening: 'Ascult', translating: 'Traduc…', speaking: 'Vorbesc…', restarting: 'Reiau…' };
  function setNotice(msg) { const n = $('#notice'); n.textContent = msg || ''; n.classList.toggle('show', !!msg); }
  function showState({ phase, mic }) { $('#micDot').classList.toggle('on', mic); $('#micText').textContent = HINTS[phase] || ''; }
  function render() {
    const t = $('#toggle');
    t.textContent = isRunning() ? 'STOP' : 'START';
    t.classList.toggle('on', isRunning());
  }

  /* ---------- motorul ---------- */
  function buildEngine() {
    const profile = { ...PT.profile, rate: Number(cfg.rate) || 1 };   // viteza vocii vine din Setări
    const e = new PT.Engine({
      profile,
      deps: {
        createRecognizer: () => new SR(),
        translate: PT.translate,
        speak: PT.voice.speak,
        cancelSpeech: () => { try { window.speechSynthesis && speechSynthesis.cancel(); } catch {} },
        looksGerman: PT.looksGerman,
        log: dlog,
      },
    });
    e.on('state', showState)
      .on('german-interim', (t) => { $('#de').textContent = t; })
      .on('german', (t) => { $('#de').textContent = t; })
      .on('romanian', (t) => { $('#ro').textContent = t; if (t) bumpIdle(); })
      .on('notice', setNotice)
      .on('stopped', () => {
        clearTimeout(idleTimer); releaseWakeLock(); exitPocket();
        $('#de').textContent = ''; $('#ro').textContent = '';   // nimic din conversație nu rămâne pe ecran
        render();
      });
    return e;
  }

  /* ---------- ecran treaz, revenire din fundal ---------- */
  async function acquireWakeLock() {
    try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch {}
  }
  function releaseWakeLock() { try { wakeLock && wakeLock.release(); } catch {} wakeLock = null; }

  document.addEventListener('visibilitychange', () => {
    if (!isRunning()) return;
    if (document.visibilityState === 'hidden') { sawHidden = true; dlog('page-hidden'); return; }
    acquireWakeLock();
    if (sawHidden) setNotice('Pagina a fost în fundal (ecran blocat sau altă aplicație); ascultarea a fost reluată.');
    sawHidden = false; dlog('page-visible'); engine.resume();
  });

  /* ---------- START / STOP ---------- */
  async function start() {
    if (isRunning()) return;
    if (!SR) { setNotice('Acest browser nu suportă recunoașterea vocală. Folosește Safari sau Chrome.'); return; }
    if (!cfg.consent) { $('#consent').showModal(); return; }
    setNotice('');
    engine = buildEngine();
    PT.voice.unlock();                                   // iOS permite vocea doar după un gest
    await acquireWakeLock();
    if (PT.voice.voices().length && !PT.voice.pick()) setNotice('Nu văd voce românească. Setări → Accesibilitate → Conținut vorbit → Voci → Română.');
    engine.start();
    render(); bumpIdle();
  }
  function stop() { if (engine) engine.stop('user'); }

  $('#toggle').addEventListener('click', () => (isRunning() ? stop() : start()));

  /* ---------- ecran negru automat (buzunar) ---------- */
  function bumpIdle() {
    clearTimeout(idleTimer);
    if (!isRunning()) return;
    const ms = window.__PT_IDLE_MS != null ? window.__PT_IDLE_MS : Number(cfg.idleMs);
    if (ms) idleTimer = setTimeout(enterPocket, ms);
  }
  document.addEventListener('pointerdown', bumpIdle);
  function enterPocket() { if (isRunning()) $('#pocket').classList.add('show'); }
  function exitPocket() { $('#pocket').classList.remove('show'); bumpIdle(); }
  const pocket = $('#pocket');
  pocket.addEventListener('pointerdown', () => { clearTimeout(holdTimer); holdTimer = setTimeout(exitPocket, 1000); });   // apăsare lungă = ieșire
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => pocket.addEventListener(ev, () => clearTimeout(holdTimer)));
  pocket.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- consimțământ ---------- */
  $('#agree').addEventListener('change', (e) => { $('#consentOk').disabled = !e.target.checked; });
  $('#consentOk').addEventListener('click', () => { cfg.consent = true; save(); $('#consent').close(); start(); });

  if (!SR) setNotice('Acest browser nu suportă recunoașterea vocală. Folosește Safari sau Chrome.');
  render(); showState({ phase: 'idle', mic: false });

  // Ce văd celelalte fișiere (settings.js) și testele automate
  PT.app = {
    isRunning, bumpIdle, setNotice,
    speak: (text) => PT.voice.speak(text, { rate: Number(cfg.rate) || 1 }),   // proba de sunet din Setări
    metrics: () => (engine ? engine.metrics() : null),
  };
  window.__pt = { looksGerman: PT.looksGerman };
})();
