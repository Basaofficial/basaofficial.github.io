# Bash Battery

Optimizator baterije za Windows laptop, u staklenom stilu Bash Tonala.

- **Pregled**: procenat, snaga u vatima, koliko još traje ili koliko do punog, zdravlje, ciklusi, napon, Hz i grafik zadnja 24 sata
- **Eco** (najduža baterija za browser i Claude): procesor ograničen (klizač), bez turbo boosta, EPP štednja, Windows mod najbolja efikasnost, Windows štednja baterije, manje Hz, svjetlina (klizač), Wi-Fi/USB/PCIe štednja, brže gašenje ekrana, bez prozirnosti, Store aplikacije u pozadini, aplikacije na štedljivoj grafici, zatvaranje launchera igrica
- **Normal**: tvoj originalni plan napajanja i sve originalne vrijednosti
- **Gaming** (najviše FPS-a na punjaču): procesor stalno na punom taktu, turbo boost agresivno, sva jezgra budna (bez core parkinga), Windows mod najbolje performanse, najviši Hz, svjetlina (klizač), Wi-Fi/USB/PCIe bez štednje, bez spavanja na punjaču, Game Mode, bez Xbox Game DVR, igre na RTX grafici, igre na visokom prioritetu, zatvaranje pozadinskih programa, bez ubrzanja miša, bez prozirnosti, HAGS (admin)
- Eco još: Efficiency mode za pozadinske programe (Discord, Spotify…), Bluetooth isključen (opcija)
- Svaka optimizacija ima svoj prekidač
- **Biblioteka igara** (SteamOS stil): Steam (appmanifest), Epic (manifesti), Riot, GOG, Ubisoft, Rockstar (registar) i ručno dodane; korice iz Steam keša ili Steam CDN-a
- **Po igri**: prekidači za Gaming listu, RTX, prioritet, auto Gaming i fullscreen optimizacije; štikliranje postavki u igri; backup i vraćanje fajlova s postavkama igre (Dokumenti\Bash Battery\Backup igara)
- **Profili**: provjereni profili u `battery/pro-settings.json` na sajtu; dugme *Provjeri nove postavke* pokaže razlike i preuzme ih; za ostale igre univerzalni profil prema PCGamingWiki podacima (DLSS/FSR/XeSS/Reflex/Frame Gen/RT i lokacije postavki); *Zatraži provjeren profil* šalje zahtjev na mail bashlaba
- **Auto Gaming**: Gaming se uključi kad se pokrene igra s liste, a prethodni mod se vrati kad je zatvoriš
- **FPS**: mjerenje prosječnog FPS-a i 1% low po igri i modu (Intel PresentMon 2.x, MIT licenca, ugrađen u .exe; traži admin dok mjeri)
- **RTX nadzor** preko nvidia-smi (na bateriji se ne čita, da grafička spava)
- **Pro postavke** za CS2, LoL, GTA V, Valorant i Fortnite: postavke u igri, launch opcije, Windows dio (igra na listu + isključene fullscreen optimizacije)
- **Vrijeme korištenja** aplikacija (aplikacija u prvom planu, bez vremena neaktivnosti), danas i 7 dana
- **Trajanje baterije na traci**: tekst lijevo dole na Windows traci (layered prozor, klik prolazi kroz njega, sakrije se u fullscreenu)
- **Potrošnja po modu**: prosječni vati na bateriji za Eco, Normal i Gaming
- **Prečice**: Ctrl+Alt+E / N / G
- **Ikona u traci**: boja moda + procenat
- **Ažuriranje jednim klikom** (.exe se sam zamijeni)
- **Igre**: lista .exe igara (izbor fajla ili iz pokrenutih programa)
- **Auto**: Eco kad izvučeš punjač, Gaming ili Normal kad ga vratiš
- **Alarm punjenja**: javi na 80% i 20% (podesivo)
- **Backup**: originalne Windows vrijednosti se čuvaju po ključu prije prve promjene; postavke aplikacije se mogu sačuvati u fajl i učitati
- Radi iz trake pored sata, može se pokretati s Windowsom

Eco i Gaming koriste svoje planove *Bash Eco* i *Bash Gaming* (svaki put svježa kopija Balanced plana), pa tvoji planovi ostaju netaknuti.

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
