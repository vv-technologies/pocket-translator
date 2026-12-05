/* profile.js — TUNING. Aici schimbi comportamentul motorului fără să atingi codul lui.
   Fiecare profil e un set de praguri, timpi și fraze fixe. Poți adăuga alte profiluri (alte limbi, alte meserii). */
(() => {
  'use strict';

  const curier = {
    id: 'curier-de-ro',
    lang: 'de-DE',          // limba ascultată
    rate: 1,                // viteza vocii (suprascrisă din Setări)

    // Filtrul „doar germană” (vezi gate.js)
    gate: { minConfidence: 0.3, shortMax: 2, ratioShort: 0.25, ratioLong: 0.18, longFrom: 6, extraWords: [] },

    // Timpi (milisecunde)
    silenceMs: 1400,        // cât așteptăm după ultimul cuvânt înainte să considerăm fraza gata
    restartMs: 250,         // pauză înainte să repornim ascultarea
    afterSpeakMs: 150,      // pauză după ce termină vocea românească
    dedupeMs: 4000,         // aceeași frază în acest interval nu se traduce de două ori
    watchdogMs: 4000,       // cât de des verifică paznicul dacă nu s-a blocat ceva
    idleRestartMs: 3000,    // dacă nu ascultă de atâta timp, paznicul repornește
    stuckSpeakMs: 25000,    // dacă „vorbește” atât, îl deblocăm
    stuckSessionMs: 90000,  // sesiune de ascultare fără niciun semn de viață → o repornim
    stormLimit: 8,          // mai multe porniri decât atât în fereastra de mai jos = ceva e greșit
    stormWindowMs: 10000,
    maxQueue: 3,            // câte fraze așteaptă la coadă; peste, le sărim pe cele vechi

    // Fraze fixe (instant, fără internet, fără greșeli). Cheia: germană, cu litere mici, fără punctuație.
    phrasebook: {
      'hallo': 'Salut.',
      'guten tag': 'Bună ziua.',
      'guten morgen': 'Bună dimineața.',
      'guten abend': 'Bună seara.',
      'tschüss': 'La revedere.',
      'auf wiedersehen': 'La revedere.',
      'danke': 'Mulțumesc.',
      'danke schön': 'Mulțumesc frumos.',
      'bitte': 'Vă rog.',
      'ja': 'Da.',
      'nein': 'Nu.',
      'wie bitte': 'Poftim?',
      'kein problem': 'Nicio problemă.',
      'alles klar': 'În regulă.',
      'einen moment bitte': 'Un moment, vă rog.',
      'ich habe ein paket für sie': 'Am un colet pentru dumneavoastră.',
      'bitte unterschreiben sie hier': 'Vă rog să semnați aici.',
      'können sie bitte unterschreiben': 'Puteți semna, vă rog?',
      'wo kann ich das paket abgeben': 'Unde pot lăsa coletul?',
      'bitte stellen sie das paket vor die tür': 'Vă rog, lăsați coletul în fața ușii.',
      'geben sie es bei den nachbarn ab': 'Lăsați-l la vecini.',
      'klingeln sie bitte': 'Sunați la sonerie, vă rog.',
      'in welchem stock': 'La ce etaj?',
      'das ist nicht für mich': 'Nu e pentru mine.',
      'das ist für meinen nachbarn': 'E pentru vecinul meu.',
    },
  };

  const profiles = { curier };
  if (typeof module !== 'undefined' && module.exports) module.exports = profiles;
  else { const PT = (window.PT = window.PT || {}); PT.profiles = profiles; PT.profile = curier; }
})();
