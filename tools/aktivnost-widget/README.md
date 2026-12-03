# Aktivnost Widget

Mali widget iznad sata na Windows 11: koliko si danas aktivan za računarom + baterija (procenat, potrošnja u W, preostalo vrijeme).

![izgled](izgled.png)

- **Instalacija:** `AktivnostWidget-Setup.exe` (bez admin prava, deinstalacija preko Postavke → Aplikacije)
- **Bez instalacije:** `AktivnostWidget.exe`
- Prikaz se osvježava svakih 5 min (klik na widget = odmah). Pređi mišem preko widgeta za detalje.
- Desni klik: osvježi, pokreći sa Windowsom, resetuj, zatvori.
- Native Win32, ~1–3 MB RAM-a, radi u "Efficiency mode".

Izgradnja (Linux): `./build.sh` (treba `mingw-w64`, `nsis`, `python3-pil`).
