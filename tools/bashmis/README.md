# Bash Miš

Windows miš pokretima ruke ispred web kamere (MediaPipe Hand Landmarker, lokalno).

| Gesta | Radnja |
|---|---|
| Kažiprst | pomjera miš |
| Kažiprst i palac spojeni | lijevi klik (dvaput = dupli klik) |
| L oblik (0,25 s) | desni klik |
| Sklopljena šaka | drži lijevi klik, ili skrola točkićem (postavka) |
| V znak (0,3 s), ruka gore ili dolje | pojačava ili stišava zvuk |
| Otvorena šaka | pauza |

`Ctrl+Alt+M` pali i gasi upravljanje. Kad se ruka izgubi ili aplikacija ugasi, držani klik se pusti.

- `geste.py`: prepoznavanje i logika, `proba.py`: testovi (`python proba.py`)
- `mis_win.py`: SendInput
- `app.py`: kamera i prozor (pywebview)

## Razvoj

```
pip install -r requirements.txt
curl -Lo hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
python app.py
```

`.exe` pravi `.github/workflows/bashmis-windows.yml`. Svaki push ga napravi i provjeri, a objavi samo s grane `main` (s druge grane kao probno izdanje, ako poruka commita sadrži `[proba]`).
