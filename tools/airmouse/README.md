# Bash AirMouse

Wear OS aplikacija: sat kao Bluetooth miš u zraku. Stranica i uputstvo: https://basaofficial.github.io/airmouse/

## Kako radi
- `HidLink`: sat se prijavi kao Bluetooth HID miš s tipkama za glasnoću. Na računaru ne treba ništa.
- `MouseEngine`: Game Rotation Vector → pomak kursora, ista matematika kao WearMouse (vidi `NOTICE`).
- `GestureDetector`: akcelerometar na 200 Hz. Kratak slab trzaj je pucanje prstima, jak je kucanje, a dugo trešenje se odbaci.
  Samsung ne nudi javni API za svoj pinch na ovoj verziji sata, zato se prepoznaje iz senzora.
- `RingTracker` + `MouseView`: dodiri, skrol i krug po rubu za glasnoću. Radi i sistemski touch bezel.
- `MainActivity`: loader, izbor uređaja, postavke, podešavanje. Izlaz prekida vezu i gasi proces.

## Build
Treba JDK 17+, Android SDK 35 i Gradle 8.14.

    gradle testDebugUnitTest assembleRelease
    cp app/build/outputs/apk/release/app-release.apk ../../airmouse/BashAirMouse.apk

Prije nove verzije povećaj `versionCode` i `versionName` u `app/build.gradle`.
Testovi u `app/build/shots/` ostave slike ekrana.
