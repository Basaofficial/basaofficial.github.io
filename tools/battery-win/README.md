# Bash Battery

Optimizator baterije za Windows laptop, u staklenom stilu Bash Tonala.

- **Baterija**: procenat, snaga u vatima, koliko još traje ili koliko do punog, zdravlje (stvarni naspram fabričkog kapaciteta), ciklusi, napon i grafik zadnja 24 sata
- **Eco**: procesor ograničen (zadano 70%), bez turbo boosta, niža svjetlina, manje Hz na ekranu, Wi-Fi/USB/PCIe štednja i Windows štednja baterije
- **Balans**: Windowsov Balanced plan
- **Gaming**: procesor do 100% s turbo boostom, puna svjetlina i Hz, Game Mode
- **Auto Eco**: Eco čim izvučeš punjač, Balans ili Gaming kad ga vratiš
- **Alarm punjenja**: javi na 80% (podesivo) i kad baterija padne na 20%
- **Potrošači**: programi koji najviše opterećuju procesor, sa dugmetom Zatvori
- Radi iz trake pored sata, može se pokretati s Windowsom

Modovi ne diraju tvoje planove napajanja: aplikacija napravi planove *Bash Eco* i *Bash Gaming* kao kopiju Balanced plana. Prije prve promjene sačuva originalni plan, svjetlinu, Hz ekrana i Game Mode, a *Vrati kako je bilo* sve vrati i obriše svoje planove.

## Preuzimanje

https://basaofficial.github.io/battery/

## Razvoj

```
pip install -r requirements.txt
python app.py              # prozor (pywebview)
python app.py --browser    # u pregledniku (na Linuxu s demo podacima)
python app.py --selftest   # provjera Windows funkcija
```

`.exe` pravi GitHub Actions (`.github/workflows/battery-windows.yml`) pri svakoj promjeni u `tools/battery-win/` i objavljuje ga u izdanju `bashbattery-exe`.
