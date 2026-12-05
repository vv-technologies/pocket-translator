/* config.js — setări + jurnal tehnic. Conversațiile NU se salvează niciodată; doar setările de mai jos. */
(() => {
  'use strict';
  const PT = (window.PT = window.PT || {});
  const STORE = 'pt.cfg.v2';
  const defaults = { consent: false, backendUrl: '', token: '', textSize: 'm', showDe: '1', idleMs: '20000', rate: 1 };

  PT.STORE = STORE;
  PT.SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  PT.$ = (s) => document.querySelector(s);

  function load() { try { return { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || '{}') }; } catch { return { ...defaults }; } }
  PT.cfg = load();
  PT.save = () => { try { localStorage.setItem(STORE, JSON.stringify(PT.cfg)); } catch {} };

  // Traducere mai bună (opțional): deschide pagina o dată ca  …/?b=https://backend-ul-tau&t=token  (parametrii dispar din adresă)
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('b')) { PT.cfg.backendUrl = q.get('b'); PT.cfg.token = q.get('t') || ''; PT.save(); history.replaceState(null, '', location.pathname); }
  } catch {}

  // Jurnal tehnic: doar stări și coduri, niciodată text vorbit sau tradus.
  const lines = [];
  PT.logLines = lines;
  PT.log = (m) => { lines.push(new Date().toTimeString().slice(0, 8) + ' ' + m); if (lines.length > 80) lines.shift(); };
})();
