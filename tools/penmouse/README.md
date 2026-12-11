# Bash PenMouse

Telefon s olovkom (S Pen ili bilo koja stylus olovka) kao miš ili grafički tablet za Windows PC.
Ekran telefona je potpuno crn (AMOLED), pa ne troši bateriju i ne smeta u mraku.

- **PenMouse.exe**: pokreni na PC-u. Portable je, ne treba instalacija ni Python.
- **PenMouse.apk**: Android aplikacija. Sama nađe PC na istoj Wi-Fi mreži.

## Kako
1. Na PC-u pokreni `PenMouse.exe`. Kad Firewall pita, dozvoli za Private mreže.
2. Na telefonu (isti Wi-Fi) otvori PenMouse i upiši kod iz prozora na PC-u. Kod se upisuje samo prvi put.

Bez aplikacije može i preko Chrome-a: otvori link koji piše u prozoru na PC-u.

## Olovka
- lebdenje pomjera kursor, dodir je lijevi klik i povlačenje
- dugme na olovci je desni klik, gumica srednji
- način Tablet (ekran telefona = ekran PC-a) ili Touchpad (relativno)
- prsti: touchpad, a s dva prsta scroll i desni klik; dok je olovka blizu, dlan se ignoriše

## Izvorni kod
- `src/pc/server.py`: server za Windows, samo standardni Python 3.8+ (`py server.py`)
- `src/pc/index.html`: crna površina za crtanje
- `src/android/`: Android aplikacija, gradi se s `build-apk.ps1` bez Gradle-a
