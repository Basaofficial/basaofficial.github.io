# #Bash Play

SteamOS-style launcher za Android (glassmorphism) koji sve tvoje igre skuplja na jedno mjesto
i pokreće ih u **pravim emulatorima** instaliranim na telefonu.

| Sistem | Emulator (zadani) | Alternativa | Folder |
|---|---|---|---|
| PC (Windows) | Winlator | Winlator Cmod | `ROMs/pc` (.desktop prečice) |
| Xbox 360 | aX360e | aX360e (plaćeni) | `ROMs/xbox360` (.iso) |
| Nintendo Switch | Eden | Citron | `ROMs/switch` |
| PSP | PPSSPP | PPSSPP Gold, RetroArch | `ROMs/psp` |
| Nintendo 3DS | Azahar | — | `ROMs/n3ds` |
| Wii / GameCube | Dolphin | — | `ROMs/wii`, `ROMs/gc` |
| Nintendo DS | melonDS | DraStic, RetroArch | `ROMs/nds` |
| N64 / SNES / NES / GBA / GB | RetroArch | Lemuroid | `ROMs/n64` … |

Mario igre idu u folder sistema na kojem su izašle (NES, SNES, N64, DS, Wii, Switch…), a na
početnoj se automatski pravi red **„Mario kolekcija”**.

## APK

Pravi se sam na GitHubu (workflow `.github/workflows/play-android.yml`) kad se promijeni nešto u `tools/play-android/`.
APK je uvijek na istoj adresi (tag `bashplay-apk`), a stranica je https://basaofficial.github.io/play/.
Aplikacija sama provjerava novu verziju (Postavke › Provjeri ažuriranje).

## Kontroler

A odaberi · B nazad · Y omiljeno · X sortiraj / biblioteka · Select meni · Start brzi meni · L1/R1 kategorije.
Radi i dodir, Bluetooth kontroler (Xbox, PS, 8BitDo) i tastatura.

## Struktura

- `app/src/main/assets/` — cijeli izgled (index.html, style.css, app.js). Emulatori su u `EMUS`, sistemi u `SYSTEMS` u `app.js`.
- `MainActivity.java` — most prema Androidu: odabir foldera (SAF), skeniranje, pokretanje emulatora (intent), kontroler, baterija, vibracija.

Pregled izgleda na računaru: otvori `app/src/main/assets/index.html` u Chromeu (učita se demo biblioteka; strelice, Enter, Esc, Q, E).

Igre nisu uključene — koristi vlastite kopije igara.
