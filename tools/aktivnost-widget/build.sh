#!/bin/sh
# Pravi AktivnostWidget.exe i AktivnostWidget-Setup.exe (Linux + mingw-w64 + nsis)
set -e
cd "$(dirname "$0")/src"
python3 make_icon.py app.ico
x86_64-w64-mingw32-windres app.rc -O coff -o app.res.o
x86_64-w64-mingw32-gcc -std=c11 -Os -s -Wall -Wextra -Wno-missing-field-initializers -municode -mwindows -static \
  -ffunction-sections -fdata-sections -Wl,--gc-sections \
  -o ../AktivnostWidget.exe main.c app.res.o \
  -lsetupapi -ldwmapi -lcomctl32 -ladvapi32 -lshell32 -lgdi32 -luser32
rm -f app.res.o
makensis -V2 installer.nsi
ls -l ../AktivnostWidget.exe ../AktivnostWidget-Setup.exe
