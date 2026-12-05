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

const DEFAULTS = { minConfidence: 0.3, shortMax: 2, ratioShort: 0.25, ratioLong: 0.18, longFrom: 6, extraWords: [] };

// text: ce a recunoscut telefonul; confidence: 0..1 (0 = necunoscută); o: praguri din profil (vezi profile.js)
function looksGerman(text, confidence, o) {
  const g = { ...DEFAULTS, ...(o || {}) };
  if (/[ăâîșțşţ]/i.test(text)) return false;                       // litere doar românești nu vin niciodată dintr-un recunoscător german
  const words = text.toLowerCase().replace(/[^a-zäöüß\s'-]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  const hits = words.filter((w) => DE.has(w) || g.extraWords.includes(w)).length;
  if (words.length <= g.shortMax) return hits >= 1;                 // foarte scurt: trebuie să fie un cuvânt german cunoscut
  if (confidence > 0 && confidence < g.minConfidence) return false; // Safari dă 0 când nu știe → tratat ca necunoscut
  const ratio = hits / words.length;
  return words.length >= g.longFrom ? ratio >= g.ratioLong : ratio >= g.ratioShort;
}

  const api = { looksGerman };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (window.PT = window.PT || {}).looksGerman = looksGerman;
})();
