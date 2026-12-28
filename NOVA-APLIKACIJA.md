# Šablon: nova aplikacija na bashlab sajtu

Ovaj fajl opisuje kako se pravi i dodaje nova aplikacija na **basaofficial.github.io** (bashlab), da svaka nova izgleda i radi kao postojeće.

Kratko: napraviš folder `/<slug>/`, upišeš projekat u `assets/projects.js`, dodaš ga u SEO listu, sitemap, service worker i README, provjeriš i objaviš.

**Početna (App Store izgled)** je u `index.html` i folderu `store/`. Aplikacije čita iz `assets/projects.js`, pa se nova sama pojavi u sekciji „Novo iz laba“, u spisku, u pretrazi i na satu. Za puni izgled dodaš još ikonu, boje i snimak (tačka 5a).

---

## 1. Ime i slug

| Polje | Pravilo | Primjer |
|---|---|---|
| Ime | `Bash <Nešto>` | Bash Spoj |
| `id` | kratko, mala slova, bez razmaka | `spoj` |
| Folder (slug) | isto kao `id`, ako se može | `/spoj/` |
| Adresa | `https://basaofficial.github.io/<slug>/` | |

---

## 2. Folder aplikacije

```
<slug>/
  index.html      ← stranica (HTML + CSS u <style> ili <slug>.css)
  <slug>.js       ← logika (ako je veća)
  <Ime>.apk       ← samo ako APK ide direktno sa sajta (vidi tačku 6)
```

Pravila:
- Sve putanje do zajedničkih stvari su **relativne**: `../assets/...`. Izuzetak su `/assets/js/bash-chat.js` i `/assets/js/admin-only.js`, koji idu s apsolutnom putanjom.
- **Bez CDN-a.** Fontovi idu iz `../assets/fonts/fonts.css`, a biblioteke se kopiraju u `assets/vendor/`. Tako je stranica brža i ne šalje IP posjetioca drugim serverima.
- **Bez GitHub linkova** na stranici. Za preuzimanje APK-a link vodi na stranicu projekta na sajtu: `/#/p/<id>`.
- Kad se mijenja JS ili CSS, poveća se `?v=` broj da preglednik ne drži staru verziju.

---

## 3. HTML šablon (`<slug>/index.html`)

```html
<!DOCTYPE html>
<html lang="bs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Bash Ime — kratko šta radi | bashlab</title>
<meta name="description" content="Jedna do dvije rečenice: šta aplikacija radi i za koga. Do ~155 znakova.">
<link rel="canonical" href="https://basaofficial.github.io/<slug>/">
<meta name="theme-color" content="#000000">
<meta name="color-scheme" content="dark">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta property="og:type" content="website">
<meta property="og:title" content="Bash Ime · bashlab">
<meta property="og:description" content="Kratki opis za dijeljenje.">
<meta property="og:url" content="https://basaofficial.github.io/<slug>/">
<meta property="og:image" content="https://basaofficial.github.io/assets/og.png">
<link rel="icon" href="data:image/svg+xml,...">            <!-- mala SVG ikona u boji aplikacije -->
<link rel="apple-touch-icon" href="../assets/icons/apple-180.png">
<link rel="stylesheet" href="../assets/fonts/fonts.css">
<link rel="stylesheet" href="../assets/apple.css?v=2">     <!-- zajednički Apple stil -->
<link rel="stylesheet" href="<slug>.css?v=1">              <!-- ili <style> ovdje -->
</head>
<body>

  <!-- sadržaj aplikacije -->

  <a href="../">← bashlab</a>   <!-- uvijek povratak na početnu -->

<script src="<slug>.js?v=1"></script>
<script src="/assets/js/dl-toast.js?v=1"></script>        <!-- obavijest "Preuzimanje je počelo" (stranice s dugmetom Preuzmi) -->
<script src="/assets/js/bash-chat.js?v=4" defer></script>   <!-- chat widget, na svakoj stranici -->
</body>
</html>
```

### Izgled
- **Apple stil**: crna pozadina (`#000`), font Inter, staklene kartice (frosted glass), tanki svijetli rubovi, prazna staklena dugmad umjesto punih zelenih.
- Akcentna boja sajta je `#7cff01`. Aplikacija može imati i svoje dvije boje, iste kao `c:` u `projects.js`.
- Prvo mobilni prikaz: velika dugmad, `viewport-fit=cover`, bez horizontalnog skrolanja.
- Bez `alert()`, `confirm()` ni `prompt()`. Za poruke se koristi toast.
- Tekst na bosanskom. Ako aplikacija ima puno teksta, dodaje se izbor jezika BS / DE / EN.
- Ijekavica (lijevo, naprijed, vjetar). Bez crtica i nabrajanja s dvotačkom u kratkom opisu.
- Bez amaterskih opisa i "hacker" stila: tekst je kratak, jasan i stvaran, kao u App Storeu.

---

## 4. Upis u `assets/projects.js`

Svaka aplikacija je jedan objekat u nizu `window.PROJECTS`. Redoslijed u nizu je redoslijed na sajtu.

```js
{
  id: "<id>", name: "Bash Ime", tags: ["web"], status: "live", isNew: true,
  group: "apps", cat: "tools", icon: "bolt", c: ["#7cff01", "#a25cff"],
  web: "<slug>/",
  // apk: "https://github.com/Basaofficial/<repo>/releases/latest",   // ili "<slug>/BashIme.apk"
  // exe: "tools/<nesto>/Setup.exe",
  shots: ["<id>-1", "<id>-2"],
  gh: { repo: "Basaofficial/basaofficial.github.io", path: "<slug>" },
  // gh: { repo: "Basaofficial/<repo>", release: true },   // za APK iz posebnog repoa
  platform: "Web · telefon i PC",
  t: {
    bs: { sub: "Podnaslov u 4–6 riječi",
          short: "Jedna rečenica za karticu na početnoj.",
          long: "Dvije do tri rečenice: šta radi i zašto je korisno.",
          more: "Detalji: kako se koristi, šta podržava, šta radi offline.",
          feats: ["Funkcija 1", "Funkcija 2", "Funkcija 3", "Funkcija 4", "Funkcija 5", "Funkcija 6"] },
    de: { sub: "…", short: "…", long: "…", more: "…", feats: ["…"] },
    en: { sub: "…", short: "…", long: "…", more: "…", feats: ["…"] }
  }
},
```

| Polje | Moguće vrijednosti |
|---|---|
| `tags` | `web`, `apk`, `exe`, `game` (može ih biti više) |
| `status` | `live` ili `soon` (`soon` prikazuje "uskoro") |
| `group` | `apps` ili `games` |
| `cat` | `tools`, `prod`, `edu`, `health`, `social`, `games` |
| `icon` | `bolt`, `ruler`, `book`, `car`, `speaker`, `drone`, `music`, `radio`, `apple`, `battery`, `hand`, `shield`, `dice`, `pad`, `watch`, `frame`, `clock`, `wrench`, `food`, `tablet`, `pen`, `cloud` (crteži su u `IC` u `store/sajt.js`). Koristi se dok aplikacija nema svoju ikonu iz tačke 5a. |
| `c` | dvije hex boje za ikonu |
| `lock` | sha256 šifre malim slovima, ako je aplikacija zaključana šifrom |
| `wide` | `true` ako su slike ekrana široke (PC) |
| `page` | čista adresa stranice aplikacije bez `#/p/`, npr. `"auto/"`. Obavezno za APK/EXE aplikacije koje nemaju web verziju: napravi folder `/<id>/` sa stranicom (stil `assets/landing.css`, primjer `/auto/` ili `/rok/`). Svi linkovi na sajtu tada vode tamo. |

Pravila:
- **Sva tri jezika** (`bs`, `de`, `en`) moraju biti popunjena, sa istim brojem `feats` stavki.
- Opisi su realni, u stilu App Storea, bez pretjerivanja.
- `gh` služi samo za podatke "verzija / ažurirano / changelog" i nije vidljiv link.

---

## 5. Slike ekrana

- Format `.webp`, putanja `assets/shots/<id>-1.webp`, `<id>-2.webp` … (bez ekstenzije u `shots:`).
- Za telefon uspravno oko 1080×2340. Za PC se koristi `wide: true`.
- Jedna slika neka bude ispod ~150 KB.
- Kratki video za karticu: `assets/demo/<id>.mp4` (1280×720, 5–6 s, bez zvuka, do ~500 KB) i prva slika `assets/demo/<id>.webp`. Lijeva trećina ostaje prazna, jer tu ide podnaslov (`sub`). `id` se doda u `window.VIDEO` u `store/data.js`, zajedno s bojom podloge snimka (npr. `rok: '#2c1b4c'`). Na stranici aplikacije: `assets/demo.css` i `assets/js/demo.js`.

### 5a. Izgled na početnoj (store/)

Neobavezno, ali bez toga aplikacija dobije jednostavnu ikonu iz polja `icon` i `c`:
- **Ikona**: `store/icons/<id>.svg`, 128×128, puna boja do ruba i jedan jasan predmet, u stilu ostalih.
- **Boje**: red u `window.LOOK` u `store/data.js`: `c` je pozadina od gore prema dole, `ink` tekst na njoj, `dark: 1` ako je pozadina tamna. Tek s tim redom se koristi SVG ikona.
- **Redoslijed**: `window.RED` (spisak), `window.HIVE` i `window.HIVE_D` (ikone na vrhu, telefon i računar), `window.SHELF` (polica „Još iz laba“). Aplikacija koja nije ni na polici ni u sceni stoji u „Novo iz laba“.
- **Sat**: raspored ikona je `RED` u `store/watch.js`.
- Kad se mijenja nešto u `store/`, poveća se `?v=` u `index.html` (u skripti na dnu i u linkovima u `<head>`) i u `CORE` listi u `sw.js`.

---

## 6. APK ili .exe

Postoje dvije mogućnosti:
1. **Iz posebnog repoa (GitHub Releases)**, za veće aplikacije: `apk: "https://github.com/Basaofficial/<repo>/releases/latest"` i `gh: { repo: "Basaofficial/<repo>", release: true, asset: "<Ime>.apk" }`. `asset` je tačno ime APK fajla u izdanju: s njim dugme vodi direktno na `…/releases/latest/download/<Ime>.apk` i klik odmah skida fajl. Sajt sam sakrije GitHub: dugme vodi na `/#/p/<id>`, a klik skida najnoviji `.apk` iz zadnjeg izdanja. Uz izdanje mora biti zakačen `.apk` fajl.
2. **Direktno sa sajta**, za male APK-ove: fajl ide u `<slug>/BashIme.apk`, a u `projects.js` stoji `apk: "<slug>/BashIme.apk"`.

---

## 7. Ostali fajlovi koje treba ažurirati

1. **`index.html`, lista `<ul class="list" id="list">`**: dodaje se jedan red (za Google i preglednike bez JavaScripta):
   ```html
   <li><a href="<slug>/"><strong>Bash Ime</strong></a> — jedna rečenica opisa.</li>
   ```
2. **`sitemap.xml`**: novi red:
   ```xml
   <url><loc>https://basaofficial.github.io/<slug>/</loc><lastmod>GGGG-MM-DD</lastmod><priority>0.8</priority></url>
   ```
3. **`sw.js`**: slug se dodaje u listu podaplikacija koje uvijek idu na mrežu:
   `/^\/(igre|fit|...|<slug>)\//`. Ako je mijenjan neki fajl s početne (`store/…`, `assets/projects.js`), povećava se `V = 'bashlab-vNN'` i `?v=` u `CORE` listi i u `index.html`.
4. **`README.md`**: jedan red s imenom, opisom i linkom.

---

## 8. Privatne aplikacije

| Šta treba | Kako |
|---|---|
| **Samo admin** (kao `/ponuda/`) | `<html lang="bs" data-admin-gate>`, u `<head>` `<meta name="robots" content="noindex, nofollow">` i `<style>html[data-admin-gate]:not(.is-admin) body{visibility:hidden}</style>`, a na kraju `<script src="/assets/js/admin-only.js?v=1" defer></script>` poslije `bash-chat.js`. **Ne** ide u sitemap ni u SEO listu. |
| **Dio stranice samo za admine** | elementu se doda atribut `data-admin-only` (stranica mora učitati `admin-only.js` i imati CSS `html:not(.is-admin) [data-admin-only]{display:none!important}`). |
| **Zaključano šifrom** (kao Bash Tonal) | `lock: "<sha256 šifre>"` u `projects.js`. |
| **Potpuno skriveno** (kao `/melisa/`) | `Disallow: /<slug>/` u `robots.txt`, bez upisa u `projects.js`, sitemap i README. |

Napomena: GitHub Pages je statičan hosting. Sve ovo krije stranicu od posjetilaca, ali fajlovi su i dalje javni za onoga ko zna adresu.

---

## 9. Provjera prije objave

- [ ] Stranica se otvara na telefonu i na PC-u, bez grešaka u konzoli
- [ ] Nema linka na github.com ni na CDN
- [ ] `title`, `description`, `canonical` i `og:` su popunjeni
- [ ] Postoji link `← bashlab` nazad na početnu
- [ ] `bash-chat.js` je uključen
- [ ] Projekat je u `projects.js` sa sva tri jezika i pojavljuje se na početnoj
- [ ] Slike ekrana su u `assets/shots/`
- [ ] SEO lista u `index.html`, `sitemap.xml`, `sw.js` i `README.md` su ažurirani
- [ ] `?v=` brojevi su povećani gdje je mijenjan JS ili CSS

## 10. Commit

Poruka commita je na bosanskom, kratka, npr. `Nova aplikacija: Bash Ime` ili `Bash Ime: dodan izvoz u PDF`. Ide direktno na `main`, a GitHub Pages objavi promjenu za 1–2 minute.
