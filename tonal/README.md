# Bash Tonal

Windows aplikacija za slušanje i skidanje muzike, u stilu Spotifya.

- **YouTube / YouTube Music**: pjesma, playlista ili album, ili pretraga po nazivu
- **Spotify**: pjesma, album ili playlista. Sa Spotifya se uzima samo spisak pjesama (naziv i izvođač), a svaka pjesma se nađe i skine s YouTubea. Spotify ima DRM, pa isto rade i ymusic, spotDL i slične aplikacije.
- **SoundCloud**: pjesma ili playlista, a u pretrazi se pojave i lossless originali (WAV, FLAC, AIFF) koje je izvođač dozvolio za skidanje. SoundCloud ih daje samo prijavljenima: Postavke → **SoundCloud prijava**.
- Pretraga bez kraja: kako skrolaš, učitavaju se sljedeće stranice
- **Pametni red**: klik na pjesmu u pretrazi je pusti, a iza nje idu slične i srodne (YouTube Music radio), bez drugih verzija iste pjesme. Red se sam produžava. Isključuje se u prozoru *Zvuk*.
- Prijedlozi dok kucaš i pretraga YouTube playlista
- Preuzimanje se može prekinuti, a nezavršene pjesme se nastave kad ponovo otvoriš aplikaciju
- yt-dlp se sam ažurira
- **Na telefon**: QR kod u biblioteci prebaci pjesme na telefon preko Wi-Fi-ja (`prenos.py`). Server radi samo dok je prozor s kodom otvoren.
- Ekvilajzer, ista glasnoća svih pjesama (-14 LUFS) i pretapanje jedne pjesme u drugu
- Tekst pjesme koji prati muziku (LRCLIB)
- Omiljene, najslušanije, nedavno slušane i duple pjesme
- Praćenje YouTube i Spotify playlista: nove pjesme se same skinu
- Mali plejer iznad ostalih prozora i ažuriranje aplikacije na jedan klik
- Skidanje u komadima preko 4 veze, s nastavkom kad veza pukne. Pjesma ide u folder za muziku tek kad je cijela.
- **yt-dlp** nađe audio, a pretvaranje u MP3 (320 kbps), M4A, OPUS ili FLAC radi **ffmpeg**, sa omotom i oznakama (naziv, izvođač, album)
- Svaka playlista se sprema u svoj folder (`Muzika\Bash Tonal\<playlista>`)
- Ugrađeni plejer: pusti, pauza, sljedeća, nasumično, ponavljanje, jačina, a pjesmu možeš slušati i prije skidanja (stream)
- **Obavijesti** od autora: šalju se ručno sa stranice Bash Dev (`/dev/`), a aplikacija ih čita iz baze (`obavijesti.py`). Mogu se isključiti u Postavkama.
- Brz start: klik na pjesmu je pusti odmah, a link prvih rezultata, pjesme pod mišem i sljedeće u redu nađe se unaprijed. Istekao link ili pukla veza se obnove sami.

## Preuzimanje

[Releases](https://github.com/Basaofficial/basaofficial.github.io/releases), ispod najnovijeg **Bash Tonal**, skini `BashTonal.exe`.

Pri prvom pokretanju klikni **Instaliraj alate**. Skinut će se yt-dlp, ffmpeg i deno (oko 110 MB, samo jednom) u `%LOCALAPPDATA%\BashTonal\bin`.
Kad YouTube nešto promijeni i skidanje prestane raditi: Postavke → **Ažuriraj yt-dlp**.

Ako YouTube javi *"Sign in to confirm you're not a bot"*, u Postavkama odaberi preglednik u kojem si prijavljen na YouTube.

## Razvoj

```
pip install -r requirements.txt
python app.py            # prozor (pywebview)
python app.py --browser  # u pregledniku
```

`.exe` pravi GitHub Actions (`.github/workflows/tonal-windows.yml`) pri svakoj promjeni u `tonal/` i objavljuje ga kao Release.

Skidaj samo sadržaj za koji imaš pravo (svoje pjesme, slobodna licenca ili lična upotreba gdje je zakonom dozvoljena).
