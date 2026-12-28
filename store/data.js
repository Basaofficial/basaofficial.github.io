/* bashlab store: boje, redoslijed i tekstovi.
   Podaci o aplikacijama su u assets/projects.js. Ovdje je samo ono što je potrebno za izgled.
   Nova aplikacija radi i bez ovog fajla: ikona i boje se naprave iz njenih polja icon i c.
   Svaki tekst je [bs, de, en]. */
(function () {
'use strict';

/* Boje po aplikaciji: c = pozadina od gore prema dole, ink = tekst na njoj, dark = tamna kartica */
window.LOOK = {
  deutsch:   { c: ['#A8F056', '#6CCB1F'], ink: '#0C2B00' },
  fpv:       { c: ['#A6DCFF', '#4C9BFF'], ink: '#04204A' },
  auto:      { c: ['#1B5B43', '#06160F'], ink: '#ECFFF6', dark: 1 },
  armory:    { c: ['#7A3FDC', '#33107E'], ink: '#F8F2FF', dark: 1 },
  igre:      { c: ['#FFB3CA', '#F8568C'], ink: '#3D0218' },
  metar:     { c: ['#8FC2FF', '#2E7BFF'], ink: '#021E52' },
  zvucnik:   { c: ['#FFB0BA', '#F6496A'], ink: '#42000F' },
  tonal:     { c: ['#9DF5E0', '#22B79B'], ink: '#00302A' },
  aktivnost: { c: ['#4B5262', '#14171D'], ink: '#FFFFFF', dark: 1 },
  penmouse:  { c: ['#232927', '#000000'], ink: '#FFFFFF', dark: 1 },
  spoj:      { c: ['#F4F6EF', '#D3D9C8'], ink: '#1C230A' },
  electro:   { c: ['#FFE88A', '#FFAE24'], ink: '#3B2200' },
  bashtalk:  { c: ['#9BEAFF', '#3C8BF5'], ink: '#02224F' },
  fit:       { c: ['#F4FD9C', '#B9E734'], ink: '#273300' },
  bashmouse: { c: ['#F4DAFF', '#BD86F8'], ink: '#2A0B52' },
  airmouse:  { c: ['#FFC488', '#FF8433'], ink: '#3A1500' },
  battery:   { c: ['#9AF3C8', '#2FC68A'], ink: '#00301C' },
  play:      { c: ['#4157A0', '#0F1636'], ink: '#F2F5FF', dark: 1 },
  frame:     { c: ['#C0C9FF', '#7476F2'], ink: '#0F0A48' },
  rok:       { c: ['#FFB9AF', '#FF6D5F'], ink: '#420500' }
};

/* Košnica: saće 3-4-5-4-3, istaknuta aplikacija je u sredini (zaključana nije na početnoj slici). */
window.HIVE = ['bashtalk', 'penmouse', 'electro', 'zvucnik', 'fpv', 'airmouse', 'fit', 'rok', 'bashmouse', 'deutsch', 'igre', 'battery', 'aktivnost', 'spoj', 'metar', 'frame', 'play', 'armory', 'auto'];
/* Na računaru su iste ikone u redovima 4-3-4-4-4: naslov ostaje slobodan, a desna kolona izlazi iz ekrana. */
window.HIVE_D = ['bashtalk', 'penmouse', 'electro', 'aktivnost', 'zvucnik', 'fpv', 'airmouse', 'bashmouse', 'deutsch', 'igre', 'battery', 'rok', 'spoj', 'metar', 'frame', 'play', 'armory', 'auto', 'fit'];
/* Ikone u sceni „na svakom ekranu“: 15 komada, treća je u sredini telefona. */
window.DEV = ['bashtalk', 'airmouse', 'electro', 'zvucnik', 'fpv', 'fit', 'battery', 'deutsch', 'igre', 'frame', 'spoj', 'metar', 'play', 'armory', 'rok'];
/* Aplikacije koje imaju svoju scenu na početnoj. */
window.SCENA = ['deutsch', 'fpv', 'metar', 'spoj', 'electro', 'igre'];
window.SHELF = ['auto', 'zvucnik', 'penmouse', 'aktivnost', 'armory', 'bashtalk', 'fit', 'bashmouse', 'tonal'];
/* Redoslijed u spisku. Aplikacija koje ovdje nema ide na početak. Sekcija „Novo iz laba“ prikazuje sve što nije ni u sceni ni na polici. */
window.RED = ['airmouse', 'battery', 'play', 'frame', 'rok', 'deutsch', 'fpv', 'igre', 'auto', 'metar', 'spoj', 'electro', 'zvucnik', 'penmouse', 'aktivnost', 'armory', 'bashtalk', 'fit', 'bashmouse', 'tonal'];
/* Slike s okruglog sata (assets/shots). */
window.OKRUGLE = { airmouse: ['airmouse-1', 'airmouse-6', 'airmouse-7', 'airmouse-2', 'airmouse-3', 'airmouse-4', 'airmouse-5'] };
/* Kratki snimci: assets/demo/<id>.mp4 i prva slika assets/demo/<id>.webp. Boja je podloga snimka. */
window.VIDEO = { airmouse: '#1e2b12', battery: '#3a192f', play: '#0d2c4b', frame: '#2a2a4a', rok: '#2c1b4c', deutsch: '#0f2f49', fpv: '', igre: '#1c2e0f', auto: '#0c2a1d', metar: '#d8e0e8', spoj: '#101116', electro: '#25340f', zvucnik: '#142b37', penmouse: '#16302a', aktivnost: '#14244e', armory: '#2c1c46', bashtalk: '#152a18', fit: '#262f0f' };

window.WORDS = [
  ['Apfel', 'der', 'jabuka', 'apple'], ['Milch', 'die', 'mlijeko', 'milk'], ['Brot', 'das', 'hljeb', 'bread'], ['Schlüssel', 'der', 'ključ', 'key'],
  ['Sonne', 'die', 'sunce', 'sun'], ['Haus', 'das', 'kuća', 'house'], ['Tisch', 'der', 'sto', 'table'], ['Blume', 'die', 'cvijet', 'flower'],
  ['Buch', 'das', 'knjiga', 'book'], ['Mond', 'der', 'mjesec', 'moon'], ['Katze', 'die', 'mačka', 'cat'], ['Fenster', 'das', 'prozor', 'window']
];

window.GAMES = [
  { k: 'strike', n: ['BASH-STRIKE', 'BASH-STRIKE', 'BASH-STRIKE'], d: ['5 na 5, do 10 igrača', '5 gegen 5, bis 10 Spieler', '5 on 5, up to 10 players'] },
  { k: 'prolaz', n: ['Prolaz 3D', 'Portal 3D', 'Portal 3D'], d: ['Portali, zajedno udvoje', 'Portale, Koop zu zweit', 'Portals, co-op for two'] },
  { k: 'ludo', n: ['Ne ljuti se', 'Mensch ärgere dich nicht', 'Ludo'], d: ['2–4 igrača', '2–4 Spieler', '2–4 players'] },
  { k: 'crtaj', n: ['Crtaj i pogađaj', 'Zeichnen und raten', 'Draw and guess'], d: ['2–5 igrača', '2–5 Spieler', '2–5 players'] },
  { k: 'jedna', n: ['Jedna!', 'Jedna!', 'Jedna!'], d: ['UNO pravila, 2–5', 'UNO-Regeln, 2–5', 'UNO rules, 2–5'] },
  { k: 'remi', n: ['Remi', 'Rommé', 'Rummy'], d: ['Domaći, 2–5', 'Heimische Regeln, 2–5', 'House rules, 2–5'] },
  { k: 'puz', n: ['Slagalica', 'Puzzle', 'Jigsaw'], d: ['Zajedno, 1–5', 'Zusammen, 1–5', 'Together, 1–5'] },
  { k: 'pido', n: ['Pido i Mico', 'Pido und Mico', 'Pido and Mico'], d: ['Vatra i voda, udvoje', 'Feuer und Wasser, zu zweit', 'Fire and water, for two'] }
];

window.T = {
  title: ['bashlab', 'bashlab', 'bashlab'],
  skip: ['Preskoči na sadržaj', 'Zum Inhalt springen', 'Skip to content'],
  navToday: ['Danas', 'Heute', 'Today'], navGames: ['Igre', 'Spiele', 'Games'], navApps: ['Aplikacije', 'Apps', 'Apps'],
  navBiz: ['Za biznis', 'Für Firmen', 'For business'], navAbout: ['O meni', 'Über mich', 'About'], navContact: ['Kontakt', 'Kontakt', 'Contact'],
  search: ['Traži', 'Suchen', 'Search'], theme: ['Promijeni temu', 'Design wechseln', 'Switch theme'], lang: ['Jezik', 'Sprache', 'Language'], close: ['Zatvori', 'Schließen', 'Close'],

  h1: ['Aplikacije koje jednostavno rade.', 'Apps, die einfach funktionieren.', 'Apps that just work.'],
  lead: ['Moje aplikacije za telefon, računar i posao. Sve su besplatne.', 'Meine Apps für Handy, Computer und Arbeit. Alle kostenlos.', 'My apps for phone, computer and work. All of them free.'],
  cta: ['Pogledaj aplikacije', 'Apps ansehen', 'Browse apps'],

  moOn: ['Uključi animacije', 'Animationen einschalten', 'Turn on animations'], moOff: ['Isključi animacije', 'Animationen ausschalten', 'Turn off animations'],
  open: ['Otvori', 'Öffnen', 'Open'], get: ['Preuzmi', 'Laden', 'Get'], play: ['Igraj', 'Spielen', 'Play'], more: ['Detalji', 'Details', 'Details'], soon: ['Uskoro', 'Bald', 'Soon'], locked: ['Zaključano', 'Gesperrt', 'Locked'],
  lockedP: ['Privatna aplikacija. Otključava se šifrom.', 'Private App. Wird mit einem Passwort entsperrt.', 'Private app. Unlocks with a password.'],
  lockedGo: ['Otključaj', 'Entsperren', 'Unlock'], lockH: ['Upiši šifru da vidiš aplikaciju i preuzimanje.', 'Gib das Passwort ein, um die App und den Download zu sehen.', 'Enter the password to see the app and the download.'], lockPh: ['Šifra', 'Passwort', 'Password'], lockBad: ['Pogrešna šifra', 'Falsches Passwort', 'Wrong password'],
  soonP: ['Još je u izradi.', 'Noch in Arbeit.', 'Still being built.'],

  deH: ['Uči njemački kroz kratke lekcije.', 'Deutsch lernen in kurzen Lektionen.', 'Learn German in short lessons.'],
  deP: ['Od A1 do B2: preko 1.000 riječi, izgovor svake rečenice i probni ispiti po uzoru na Goethe.', 'Von A1 bis B2: über 1.000 Wörter, Aussprache zu jedem Satz und Probeprüfungen nach dem Vorbild von Goethe.', 'From A1 to B2: over 1,000 words, audio for every sentence and mock exams modelled on Goethe.'],
  qQ: ['Der, die ili das?', 'Der, die oder das?', 'Der, die or das?'], qOk: ['Tačno!', 'Richtig!', 'Correct!'], qNo: ['Probaj opet', 'Nochmal', 'Try again'],

  fpA: ['Vježbaj prije pravog leta.', 'Üben vor dem echten Flug.', 'Practice before you fly.'],
  fpB: ['Kroz kapije, na vrijeme.', 'Durch die Tore, auf Zeit.', 'Through the gates, against the clock.'],
  fpC: ['Leti s DJI kontrolerom, gamepadom ili telefonom.', 'Flieg mit DJI-Fernsteuerung, Gamepad oder Handy.', 'Fly with a DJI remote, a gamepad or your phone.'],
  hudH: ['Visina', 'Höhe', 'Altitude'], hudK: ['Kapije', 'Tore', 'Gates'],

  elH: ['Od metra do prekidača.', 'Vom Maßband bis zum Schalter.', 'From tape measure to light switch.'],
  sw: ['Prekidač za svjetlo', 'Lichtschalter', 'Light switch'],

  igH: ['Igre za društvo, bez registracije.', 'Partyspiele ohne Anmeldung.', 'Party games, no sign-up.'],

  nvH: ['Novo iz laba', 'Neu aus dem Lab', 'New from the lab'],
  nvP: ['Aplikacije koje su tek izašle.', 'Apps, die gerade erschienen sind.', 'Apps that just came out.'],
  psH: ['Novosti', 'Neuigkeiten', 'News'], pinned: ['Istaknuto', 'Angepinnt', 'Pinned'], edited: ['izmijenjeno', 'bearbeitet', 'edited'], psAll: ['Sve objave', 'Alle Beiträge', 'All posts'],

  shH: ['Još iz laba', 'Mehr aus dem Lab', 'More from the lab'],
  shP: ['Alati za posao, zdravlje i komunikaciju.', 'Tools für Arbeit, Gesundheit und Kommunikation.', 'Tools for work, health and staying in touch.'],

  apH: ['Sve aplikacije', 'Alle Apps', 'All apps'],
  apP: ['Nešto radi u pregledniku, nešto se instalira na telefon, sat ili Windows. Sve je besplatno.', 'Im Browser öffnen oder auf Handy, Uhr oder Windows installieren. Alles kostenlos.', 'Open it in your browser or install it on your phone, watch or Windows PC. Everything is free.'],
  all: ['Sve', 'Alle', 'All'],
  cats: { games: ['Igre', 'Spiele', 'Games'], edu: ['Obrazovanje', 'Bildung', 'Education'], prod: ['Produktivnost', 'Produktivität', 'Productivity'], tools: ['Alati', 'Dienstprogramme', 'Utilities'], social: ['Komunikacija', 'Kommunikation', 'Communication'], health: ['Zdravlje', 'Gesundheit', 'Health'] },
  newL: ['Novo', 'Neu', 'New'],

  dvH: ['Isti store na svakom ekranu.', 'Derselbe Store auf jedem Bildschirm.', 'The same store on every screen.'],
  dv1: ['Računar', 'Computer', 'Computer'], dv2: ['Telefon', 'Handy', 'Phone'], dv3: ['Sat', 'Uhr', 'Watch'],
  dvP1: ['Na velikom ekranu listaš cijeli lab.', 'Auf dem großen Bildschirm blätterst du durch das ganze Lab.', 'On a big screen you browse the whole lab.'],
  dvP2: ['Na telefonu je sve pod palcem.', 'Auf dem Handy liegt alles unter dem Daumen.', 'On a phone everything sits under your thumb.'],
  dvP3: ['Na satu vježbaš der, die, das, baciš kocku i skeniraš kod za telefon.', 'Auf der Uhr übst du der, die, das, würfelst und scannst den Code fürs Handy.', 'On a watch you practise der, die, das, roll a die and scan a code for your phone.'],

  bzH: ['Aplikacije za radnje i restorane', 'Apps für Werkstätten und Restaurants', 'Apps for workshops and restaurants'],
  bzP: ['Pravim aplikacije po mjeri za auto servise, restorane i male radnje, od zakazivanja termina do narudžbi za stolom.', 'Ich baue maßgeschneiderte Apps für Kfz-Werkstätten, Restaurants und kleine Läden, von der Terminbuchung bis zur Bestellung am Tisch.', 'I build custom apps for car workshops, restaurants and small shops, from booking appointments to ordering at the table.'],
  bzA: ['0 KM', '0 €', '€0'], bzAt: ['mjesečno za server', 'im Monat für Server', 'a month for servers'],
  bzB: ['2–4 sedmice', '2–4 Wochen', '2–4 weeks'], bzBt: ['od dogovora do predaje', 'von der Absprache bis zur Übergabe', 'from agreement to handover'],
  bzC: ['Offline', 'Offline', 'Offline'], bzCt: ['radi i kad nestane interneta', 'läuft auch ohne Internet', 'works when the internet is down'],
  bzCta: ['Pogledaj ponudu', 'Angebot ansehen', 'See the offer'], bzAsk: ['Pošalji upit', 'Anfrage senden', 'Send an inquiry'],
  bzTable: ['Sto 5', 'Tisch 5', 'Table 5'], bzSend: ['Pošalji u kuhinju', 'An die Küche senden', 'Send to kitchen'], bzSent: ['Narudžba je u kuhinji', 'Bestellung ist in der Küche', 'Order is in the kitchen'],
  bzSum: ['Ukupno', 'Gesamt', 'Total'],
  bzKit: ['Kuhinja', 'Küche', 'Kitchen'], bzN: ['Novo', 'Neu', 'New'], bzW: ['U pripremi', 'In Arbeit', 'Cooking'], bzR: ['Gotovo', 'Fertig', 'Ready'],
  bzDemo: ['Primjer iz ponude: Bistro Kapija', 'Beispiel aus dem Angebot: Bistro Kapija', 'Example from the offer: Bistro Kapija'],
  dish: [['Ćevapi', 'Ćevapi', 'Ćevapi'], ['Šopska salata', 'Schopska-Salat', 'Shopska salad'], ['Espresso', 'Espresso', 'Espresso']],

  abH: ['Anel. Poznat kao Basa.', 'Anel. Bekannt als Basa.', 'Anel. Known as Basa.'],
  manif: ['Svaku aplikaciju sam napravio jer mi je trebala. Za njemački, za instalaciju na poslu, za igru s društvom. Ako pomogne i tebi, još bolje.', 'Jede dieser Apps habe ich gebaut, weil ich sie selbst gebraucht habe. Zum Deutschlernen, für die Elektroinstallation, für den Spieleabend. Wenn sie dir auch hilft, umso besser.', 'I built every one of these apps because I needed it. For learning German, for wiring at work, for playing with friends. If it helps you too, even better.'],
  abP: ['Sve je počelo 2016. s WoW-om na Warmane serveru. Ekipi je trebala baza za addone, pa sam je napravio. Danas pravim web aplikacije, igre i Android alate koje i sam koristim svaki dan.',
    'Alles begann 2016 mit WoW auf dem Warmane-Server. Die Truppe brauchte eine Addon-Datenbank, also habe ich eine gebaut. Heute baue ich Web-Apps, Spiele und Android-Tools, die ich selbst jeden Tag benutze.',
    'It all started in 2016 with WoW on the Warmane server. The crew needed an addon database, so I built one. Today I build web apps, games and Android tools that I use myself every day.'],
  abS1: ['prva linija koda', 'erste Codezeile', 'first line of code'], abS2: ['aplikacija u labu', 'Apps im Lab', 'apps in the lab'], abS3: ['jezika', 'Sprachen', 'languages'],

  coH: ['Javi se', 'Schreib mir', 'Get in touch'],
  coP: ['Prijedlog, greška ili pitanje o nekoj aplikaciji? Piši mi na Instagram ili mail.', 'Vorschlag, Fehler oder Frage zu einer App? Schreib mir auf Instagram oder per Mail.', 'Suggestion, bug or question about an app? Message me on Instagram or by mail.'],
  chIg: ['Najbrži odgovor', 'Schnellste Antwort', 'Fastest reply'], chMail: ['Klikni da kopiraš', 'Klicken zum Kopieren', 'Click to copy'], copied: ['Mail je kopiran', 'Mail kopiert', 'Mail copied'],
  fName: ['Ime', 'Name', 'Name'], fContact: ['Mail ili Instagram', 'Mail oder Instagram', 'Email or Instagram'],
  fType: ['O čemu se radi?', 'Worum geht es?', 'What is it about?'],
  fTypes: [['Prijedlog', 'Greška', 'Pitanje', 'Nešto drugo'], ['Vorschlag', 'Fehler', 'Frage', 'Etwas anderes'], ['Suggestion', 'Bug', 'Question', 'Something else']],
  fApp: ['Odnosi se na', 'Bezieht sich auf', 'About'], fNew: ['Nova ideja', 'Neue Idee', 'New idea'],
  fMsg: ['Poruka', 'Nachricht', 'Message'], fSend: ['Pošalji', 'Senden', 'Send'], fSending: ['Šaljem…', 'Sende…', 'Sending…'],
  fPriv: ['Poruka mi stiže na mail preko servisa FormSubmit.', 'Die Nachricht kommt über den Dienst FormSubmit per Mail bei mir an.', 'Your message reaches my inbox through FormSubmit.'],
  fOk: ['Poslano. Hvala!', 'Gesendet. Danke!', 'Sent. Thank you!'], fErr: ['Slanje nije uspjelo. Piši mi direktno na mail:', 'Senden fehlgeschlagen. Schreib mir direkt per Mail:', 'Sending failed. Email me directly:'],
  fReq: ['Upiši kontakt i poruku.', 'Bitte Kontakt und Nachricht angeben.', 'Please add your contact and a message.'],

  ft: ['Besplatne web aplikacije, online igre i Android alati. Napravljeno u Njemačkoj, s ljubavlju iz Bosne.', 'Kostenlose Web-Apps, Online-Spiele und Android-Tools. Gebaut in Deutschland, mit Liebe aus Bosnien.', 'Free web apps, online games and Android tools. Built in Germany, with love from Bosnia.'],
  top: ['Na početak', 'Nach oben', 'Back to top'], acc: ['Račun', 'Konto', 'Account'],
  inst: ['Instaliraj bashlab', 'bashlab installieren', 'Install bashlab'], instD: ['bashlab je instaliran', 'bashlab ist installiert', 'bashlab is installed'], offl: ['Nema interneta. Prikazujem sačuvanu verziju.', 'Kein Internet. Gespeicherte Version wird angezeigt.', 'No internet. Showing the saved version.'],
  liveL: ['Uživo', 'Live', 'Live'], liveF: ['Poruka od basaofficial', 'Nachricht von basaofficial', 'Message from basaofficial'], updC: ['Sadržaj je ažuriran', 'Inhalt wurde aktualisiert', 'Content updated'],

  iCat: ['Kategorija', 'Kategorie', 'Category'], iPlat: ['Radi na', 'Läuft auf', 'Runs on'], iPrice: ['Cijena', 'Preis', 'Price'], free: ['Besplatno', 'Gratis', 'Free'], iVer: ['Verzija', 'Version', 'Version'], iSize: ['Veličina', 'Größe', 'Size'], iUpd: ['Ažurirano', 'Aktualisiert', 'Updated'],
  sFeat: ['Šta zna', 'Funktionen', 'What it does'], sNews: ['Šta je novo', 'Neuigkeiten', "What's new"], sQr: ['Otvori na telefonu', 'Auf dem Handy öffnen', 'Open on your phone'], sQrP: ['Skeniraj kod kamerom.', 'Code mit der Kamera scannen.', 'Scan the code with your camera.'], sRel: ['Pogledaj i ovo', 'Schau dir auch das an', 'You might also like'], sPage: ['Stranica aplikacije', 'Zur App-Seite', 'App page'], sAsk: ['Prijedlog ili greška', 'Vorschlag oder Fehler', 'Suggestion or bug'],
  pPh: ['Aplikacije, igre, kontakt…', 'Apps, Spiele, Kontakt…', 'Apps, games, contact…'], pNone: ['Nema rezultata za', 'Keine Treffer für', 'No results for'], pGo: ['Idi na', 'Gehe zu', 'Go to'],
  wRoll: ['Dodirni kocku', 'Tippe auf den Würfel', 'Tap the die'],
  wPhone: ['Otvori na telefonu', 'Am Handy öffnen', 'Open on phone'], wBack: ['Nazad', 'Zurück', 'Back']
};

/* Jednoslovne riječi (s, i, u, o, a, k, z) vežu se za narednu, da ne ostanu same na kraju reda. */
const vezi1 = x => x.replace(/(^|[\s(„])([aiouszk]) (?=\S)/gi, '$1$2\u00a0'), vezi = x => typeof x === 'string' ? vezi1(vezi1(x)) : Array.isArray(x) ? x.map(vezi) : x;
Object.keys(window.T).forEach(k => { const a = window.T[k]; if (Array.isArray(a)) a[0] = vezi(a[0]); });
window.GAMES.forEach(g => { g.n[0] = vezi(g.n[0]); g.d[0] = vezi(g.d[0]); });
window.vezi = vezi;
})();
