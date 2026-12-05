/* gate.js — „doar germană”: decide dacă textul recunoscut arată a germană. Funcție pură, testabilă în Node. */
(() => {
  'use strict';
  // Română vorbită într-un recunoscător german iese ca text cu încredere mică și puține cuvinte germane uzuale.
  // Cuvinte care există și în română (da, am, ok, super, moment…) au fost scoase intenționat.
const DE = new Set(`der die das den dem des ein eine einen einem einer eines und oder aber denn weil dass ob wenn als wie was wo wer wann warum wohin woher
ich du er sie es wir ihr mich mir dich dir ihn ihm uns euch ihnen mein meine meinen dein sein seine unser
ist sind war waren bin bist habe hast hat haben hatte wird werden wurde kann kannst können könnte muss müssen soll sollen will wollen möchte möchten darf
nicht kein keine keinen nichts nein ja doch auch nur noch schon sehr gern gerne vielleicht bitte danke dankeschön hallo guten tag morgen abend nacht moin servus tschüss tschüs    genau gut  klar stimmt 
mit für von zu zum zur auf an im ins bei nach aus über unter vor hinter neben zwischen durch gegen ohne um  vom beim
hier dort  dahin jetzt heute gestern morgen später gleich immer nie oft wieder dann also
paket pakete tür tuer klingel klingeln unterschreiben unterschrift nachbar nachbarn haus wohnung stock etage treppe lieferung abholen abgeben empfangen  `.split(/\s+/));

function looksGerman(text, confidence) {
  if (/[ăâîșțşţ]/i.test(text)) return false;                       // Romanian-only letters never come from a German recognizer
  const words = text.toLowerCase().replace(/[^a-zäöüß\s'-]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  const hits = words.filter((w) => DE.has(w)).length;
  if (words.length <= 2) return hits >= 1;                          // very short: must be a known German word
  if (confidence > 0 && confidence < 0.3) return false;            // Safari reports 0 when it doesn't know → treated as unknown
  const ratio = hits / words.length;
  return words.length >= 6 ? ratio >= 0.18 : ratio >= 0.25;
}

  const api = { looksGerman };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (window.PT = window.PT || {}).looksGerman = looksGerman;
})();
