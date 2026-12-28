# bashlab (basaofficial.github.io)

Kad se pravi nova aplikacija ili stranica na ovom sajtu, prati šablon u [NOVA-APLIKACIJA.md](NOVA-APLIKACIJA.md): struktura foldera, HTML head, Apple stil, upis u `assets/projects.js` (bs/de/en), SEO lista, sitemap, `sw.js`, README i provjera prije objave.

Početna je u `index.html` i `store/` (GSAP, bez build koraka). Podatke o aplikacijama uzima iz `assets/projects.js` i `data/site.json`, a izgled iz `store/data.js`. Verzija za sat je `store/watch.js`.

Uvijek važi:
- bez GitHub linkova i bez CDN-a na sajtu
- tekst na bosanskom, opisi u stilu App Storea
- privatne stranice: `data-admin-gate` + `assets/js/admin-only.js` (vidi tačku 8 u šablonu)
