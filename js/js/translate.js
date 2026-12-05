/* translate.js — germană → română. Fără cache: fiecare frază face o cerere nouă. */
(() => {
  'use strict';
  const PT = (window.PT = window.PT || {});

function decodeEntities(s) { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; }

async function fetchJson(url, opts = {}, timeoutMs = 7000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(timer); }
}

PT.translate = async function translate(de) {
  if (!navigator.onLine) throw new Error('Fără internet — nu pot traduce.');
  if (PT.cfg.backendUrl) {
    try {
      const j = await fetchJson(PT.cfg.backendUrl.replace(/\/+$/, '') + '/translate', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-App-Token': PT.cfg.token }, body: JSON.stringify({ text: de }),
      });
      if (!j.translation) throw new Error('răspuns gol');
      return j.translation;
    } catch (e) {
      if (e.status === 401) throw new Error('Backend: token respins.');
      throw new Error('Backend indisponibil.');
    }
  }
  try {
    const j = await fetchJson('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(de) + '&langpair=de|ro');
    const raw = j && j.responseData && j.responseData.translatedText;
    if (!raw || /MYMEMORY WARNING/i.test(raw)) throw Object.assign(new Error('quota'), { quota: true });
    return decodeEntities(raw);
  } catch (e) {
    if (e.quota || e.status === 429) throw new Error('Limita zilnică a traducerii gratuite a fost atinsă.');
    throw new Error('Traducerea a eșuat.');
  }
}
})();
