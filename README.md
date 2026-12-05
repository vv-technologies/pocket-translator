# Pocket Translator

Traducător live germană → română, în browser (Safari/Chrome pe iPhone). Fără instalare.
Nu salvează nimic din conversații. Ascultă doar între START și STOP.

## Fișierele (toate la rădăcină, numele din GitHub = numele de mai jos)

| Fișier | Ce face | Când îl atingi |
|---|---|---|
| `index.html` | ce apare pe ecran | vrei alt text sau alt buton |
| `style.css` | aspectul: culori, mărimi, animații | vrei alt aspect |
| `profile.js` | **TUNING**: praguri, timpi, fraze fixe de livrare | vrei să reglezi comportamentul |
| `engine.js` | **MOTORUL**: ascultare → filtru → traducere → voce, paznic anti-blocare | schimbi logica de bază |
| `gate.js` | filtrul „doar germană” | filtrul lasă să treacă română sau taie germană bună |
| `translate.js` | traducerea (MyMemory, sau backend DeepL) | schimbi serviciul de traducere |
| `voice.js` | vocea românească | schimbi vocea |
| `config.js` | setări salvate + jurnal tehnic | rar |
| `app.js` | interfața: START/STOP, texte, ecran negru, consimțământ | schimbi cum se comportă ecranul |
| `settings.js` | rotița de setări + jurnalul ascuns | schimbi setările |
| `tests/` | teste automate (pe un calculator cu Node) | nu e nevoie pe telefon |

Trei straturi independente: **interfață** (`index.html`, `style.css`, `app.js`, `settings.js`), **motor** (`engine.js`) și **tuning** (`profile.js`).
Motorul nu știe nimic de ecran; vorbește cu interfața prin evenimente și primește piesele (recunoaștere, traducere, voce) ca parametri, de aceea se testează fără browser.

## Tuning: unde schimbi ce
- **Cât așteaptă după ultimul cuvânt, cât de des repornește, cât de strict e filtrul:** `profile.js`.
- **Fraze fixe de livrare** (instant, fără internet, fără greșeli): `phrasebook` din `profile.js`. Cheia = germană cu litere mici, fără punctuație.
- **Cuvinte germane acceptate:** lista din `gate.js` sau `extraWords` în `profile.js`.
- **Metrici** (câte fraze, cât de repede, câte reporniri; doar numere, niciun text): apăsare lungă 1 secundă pe titlu, în aplicație.

## Pe iPhone
Deschide linkul în Safari. La START acceptă microfonul și recunoașterea vocală. Activează Dictarea (Setări → General → Tastatură) și instalează o voce românească (Setări → Accesibilitate → Conținut vorbit → Voci → Română). Rotița din colț arată ce lipsește.

## Teste
Pe un calculator cu Node: `node tests/run.js` (filtru, profil și 15 teste de motor: coadă, reporniri, STOP în mijlocul traducerii, erori).

## Limite
- Merge doar cu ecranul pornit (de aceea „ecran negru automat”). Cu ecranul blocat ar trebui aplicația nativă.
- Recunoașterea germană o face Apple (audio poate trece prin serverele lor).
- Din web nu se poate vedea ce căști sunt conectate.
- Testat doar cu microfon și voce simulate, nu pe iPhone cu voce reală.
- „Nu salvează nimic” nu înseamnă automat „legal” (§ 201 StGB, GDPR). Testează doar cu oameni care știu și acceptă; înainte de utilizare reală cere sfatul unui avocat german de IT.
