/* settings.js — rotița: căști, aspect, verificări, avansat; plus jurnalul tehnic ascuns (apăsare lungă pe titlu). */
(() => {
  'use strict';
  const PT = window.PT, $ = PT.$, SR = PT.SR, cfg = PT.cfg, save = PT.save;

/* ---------- settings ---------- */
let micPerm = 'unknown';
try { navigator.permissions.query({ name: 'microphone' }).then((p) => { micPerm = p.state; p.onchange = () => { micPerm = p.state; renderChecks(); }; renderChecks(); }).catch(() => {}); } catch {}

function applyLook() {
  document.body.dataset.size = cfg.textSize;
  document.body.classList.toggle('nogerman', String(cfg.showDe) === '0');
  document.querySelectorAll('#settings .seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(cfg[g.dataset.key]) === b.dataset.v)));
  $('#rate').value = cfg.rate; $('#beUrl').value = cfg.backendUrl; $('#beTok').value = cfg.token;
}
function renderChecks() {
  const voices = PT.voice.voices();
  const hasRo = PT.voice.hasRomanian();
  const rows = [
    ['Microfon', micPerm === 'granted' ? ['ok', 'Permis'] : micPerm === 'denied' ? ['bad', 'Blocat'] : ['warn', 'Se cere la START'],
      micPerm === 'denied' ? 'Setări → Safari → Microfon = Permite.' : ''],
    ['Recunoaștere vocală', SR ? ['ok', 'Disponibilă'] : ['bad', 'Indisponibilă'],
      SR ? '' : 'Folosește Safari sau Chrome. Pe iPhone: Setări → General → Tastatură → Activează dictarea.'],
    ['Voce românească', hasRo ? ['ok', 'Găsită'] : voices.length ? ['bad', 'Lipsește'] : ['warn', 'Se încarcă…'],
      hasRo || !voices.length ? '' : 'Setări → Accesibilitate → Conținut vorbit → Voci → Română.'],
    ['Internet', navigator.onLine ? ['ok', 'Conectat'] : ['bad', 'Fără internet'], ''],
    ['Ecran treaz în timpul sesiunii', 'wakeLock' in navigator ? ['ok', 'Suportat'] : ['warn', 'Nesuportat'],
      'wakeLock' in navigator ? '' : 'Ține ecranul pornit manual (Setări → Ecran și luminozitate → Blocare automată).'],
  ];
  $('#checks').innerHTML = rows.map(([label, [st, val], help]) =>
    '<div class="row" data-s="' + st + '"><span>' + label + (help ? '<small>' + help + '</small>' : '') + '</span><span class="val">' + val + '<i></i></span></div>').join('');
}
let checksTimer = null;
function openSettings() { applyLook(); renderChecks(); $('#settings').showModal(); clearInterval(checksTimer); checksTimer = setInterval(renderChecks, 1500); }
$('#gear').addEventListener('click', openSettings);
$('#settings').addEventListener('close', () => clearInterval(checksTimer));
$('#settingsOk').addEventListener('click', () => $('#settings').close());
document.querySelectorAll('#settings .seg').forEach((g) => g.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  cfg[g.dataset.key] = b.dataset.v; save(); applyLook(); if (g.dataset.key === 'idleMs') PT.app.bumpIdle();
}));
$('#rate').addEventListener('input', (e) => { cfg.rate = Number(e.target.value); save(); });
$('#beUrl').addEventListener('change', (e) => { cfg.backendUrl = e.target.value.trim(); save(); });
$('#beTok').addEventListener('change', (e) => { cfg.token = e.target.value.trim(); save(); });
$('#testSound').addEventListener('click', () => {
  if (PT.app.isRunning()) { $('#testSound').textContent = 'Oprește mai întâi traducerea'; setTimeout(() => { $('#testSound').textContent = 'Testează sunetul'; }, 2000); return; }
  PT.voice.unlock(); PT.app.speak('Aceasta este o probă. Dacă mă auzi în căști, totul este în regulă.');
});
$('#resetAll').addEventListener('click', () => { try { localStorage.removeItem(PT.STORE); } catch {} location.reload(); });
addEventListener('online', renderChecks); addEventListener('offline', renderChecks);

/* ---------- hidden technical log: long-press the title ---------- */
let titleTimer = null;
const title = $('#title');
title.addEventListener('pointerdown', () => {
  titleTimer = setTimeout(() => {
    const ro = PT.voice.voices().filter((v) => /^ro/i.test(v.lang)).length;
    $('#diagText').textContent = ['recunoaștere: ' + (SR ? 'da' : 'NU'), 'voci românești: ' + ro, 'online: ' + navigator.onLine, 'metrici: ' + JSON.stringify(PT.app.metrics()), '—', ...PT.logLines].join('\n');
    $('#diag').showModal();
  }, 800);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => title.addEventListener(ev, () => clearTimeout(titleTimer)));
$('#diagClose').addEventListener('click', () => $('#diag').close());
$('#diagCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#diagText').textContent); $('#diagCopy').textContent = 'Copiat'; } catch {} });

  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = renderChecks;   // face iOS să încarce lista de voci
  applyLook();
})();
