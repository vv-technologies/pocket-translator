/* voice.js — vocea românească (sintetizator iOS). Nu știe nimic despre restul aplicației: primește „hooks”. */
(() => {
  'use strict';
  const PT = (window.PT = window.PT || {});

  function voices() { return (window.speechSynthesis && speechSynthesis.getVoices()) || []; }
  function hasRomanian() { return voices().some((v) => /^ro([-_]|$)/i.test(v.lang)); }
  function pick() {
    const ro = voices().filter((v) => /^ro([-_]|$)/i.test(v.lang));
    return ro.find((v) => /premium|enhanced/i.test(v.name)) || ro[0] || null;
  }

  // iOS permite vorbirea doar după un gest al utilizatorului
  function unlock() {
    try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch {}
  }

  // hooks: { rate, onStart(), onEnd() }. Returnează o promisiune care se încheie după onEnd.
  function speak(text, hooks = {}) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) return resolve();
      hooks.onStart && hooks.onStart();
      let done = false, guard;
      const finish = () => {
        if (done) return; done = true; clearTimeout(guard);
        setTimeout(() => { hooks.onEnd && hooks.onEnd(); resolve(); }, 350);
      };
      guard = setTimeout(finish, 12000 + text.length * 120);   // iOS uneori nu declanșează onend
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ro-RO'; u.rate = hooks.rate || 1;
        const v = pick();
        if (v) { try { u.voice = v; } catch {} }
        u.onend = finish; u.onerror = finish;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
      } catch { finish(); }
    });
  }

  PT.voice = { voices, hasRomanian, pick, unlock, speak };
})();
