#!/usr/bin/env bash
# Pokreće se na GitHubu prije builda (treba GH_TOKEN).
# 1) Bash Emu: EmulatorJS (GPL-3.0) + RetroArch jezgre za NES, SNES, GB/GBC, GBA, N64 i DS
# 2) Besplatne homebrew igre čiji autori dozvoljavaju slobodno dijeljenje
set -uo pipefail
cd "$(dirname "$0")"
A="$PWD/app/src/main/assets"
CORES="fceumm snes9x gambatte mgba mupen64plus_next melonds"
SUM="$PWD/extras-summary.txt"
: > "$SUM"
W=$(mktemp -d)

echo "== EmulatorJS =="
mkdir -p "$W/ejs"
( cd "$W/ejs" && gh release download --repo EmulatorJS/EmulatorJS --pattern '*.7z' --clobber ) || echo "release 7z nije skinut"
for f in "$W"/ejs/*.7z; do [ -f "$f" ] && 7z x -y -o"$W/ejs/x" "$f" > /dev/null; done
LOADER=$(find "$W/ejs/x" -name loader.js 2>/dev/null | grep -v node_modules | head -1 || true)
rm -rf "$A/ejs"; mkdir -p "$A/ejs/cores"
if [ -n "$LOADER" ]; then
  D=$(dirname "$LOADER")
  ( cd "$D" && find . -mindepth 1 -maxdepth 1 ! -name cores -exec cp -r {} "$A/ejs/" \; )
  [ -d "$D/cores/reports" ] && cp -r "$D/cores/reports" "$A/ejs/cores/"
  for c in $CORES; do cp "$D"/cores/"$c"-wasm.data "$D"/cores/"$c"-legacy-wasm.data "$A/ejs/cores/" 2>/dev/null || true; done
fi
# rezerva: jezgre iz npm paketa @emulatorjs/core-<ime>
for c in $CORES; do
  if [ ! -f "$A/ejs/cores/$c-wasm.data" ]; then
    echo "jezgra $c iz npm-a"
    ( cd "$W" && npm pack "@emulatorjs/core-$c" --silent > /dev/null 2>&1 && mkdir -p "np-$c" && tar xzf emulatorjs-core-"$c"-*.tgz -C "np-$c" ) || true
    find "$W/np-$c" -name "$c-*wasm.data" ! -name '*thread*' -exec cp {} "$A/ejs/cores/" \; 2>/dev/null || true
    [ -d "$W/np-$c/package/reports" ] && mkdir -p "$A/ejs/cores/reports" && cp "$W/np-$c"/package/reports/*.json "$A/ejs/cores/reports/" 2>/dev/null || true
  fi
done
echo "Bash Emu jezgre:" >> "$SUM"
for c in $CORES; do [ -f "$A/ejs/cores/$c-wasm.data" ] && echo "  ✓ $c" >> "$SUM" || echo "  ✗ $c" >> "$SUM"; done
if [ ! -f "$A/ejs/loader.js" ] || [ ! -f "$A/ejs/cores/fceumm-wasm.data" ]; then
  echo "GREŠKA: EmulatorJS nije pronađen"; ls -R "$W/ejs" | head -50; exit 1
fi
du -sh "$A/ejs"

echo "== Besplatne igre =="
# repo|uzorak|sistem|naziv|autor|licenca|opis
GAMES=(
  "AntonioND/ucity|ucity.gbc|gb|µCity|Antonio Niño Díaz|GPL-3.0|Gradi i vodi svoj grad, kao SimCity na Game Boy Coloru."
  "AntonioND/ucity-advance|*.gba|gba|µCity Advance|Antonio Niño Díaz|GPL-3.0, grafika CC BY-NC-SA 4.0|Veći grad, nove zgrade i muzika na Game Boy Advanceu."
  "sgadrat/super-tilt-bro|*.nes|nes|Super Tilt Bro.|Sylvain Gadrat|WTFPL|Tuča u stilu Smash Bros. za dvoje na jednom telefonu."
  "SimonLarsen/tobutobugirl|*.gb|gb|Tobu Tobu Girl|Tangram Games|MIT, grafika CC BY 4.0|Skači po pticama i oblacima i spasi svoju mačku."
)
mkdir -p "$A/games"
python3 - "$A/games" "$SUM" "${GAMES[@]}" <<'PY'
import json, os, subprocess, sys, glob, shutil, tempfile
out, summ, entries = sys.argv[1], sys.argv[2], sys.argv[3:]
res = []
with open(summ, 'a') as S:
    S.write("Ugrađene igre:\n")
    for e in entries:
        repo, pat, sysid, title, author, lic, desc = e.split('|')
        tmp = tempfile.mkdtemp()
        r = subprocess.run(['gh', 'release', 'download', '--repo', repo, '--pattern', pat, '--dir', tmp], capture_output=True, text=True)
        files = sorted(glob.glob(os.path.join(tmp, pat)), key=os.path.getsize, reverse=True)
        files = [f for f in files if 'compat' not in os.path.basename(f).lower()]
        if r.returncode != 0 or not files:
            S.write(f"  ✗ {title} ({repo}): {r.stderr.strip()[:120]}\n"); continue
        f = files[0]
        os.makedirs(os.path.join(out, sysid), exist_ok=True)
        dst = os.path.join(sysid, os.path.basename(f))
        shutil.copy(f, os.path.join(out, dst))
        res.append({"sys": sysid, "file": dst, "title": title, "author": author, "license": lic, "desc": desc, "src": "https://github.com/" + repo, "size": os.path.getsize(f)})
        S.write(f"  ✓ {title} ({os.path.basename(f)})\n")
json.dump(res, open(os.path.join(out, 'games.json'), 'w'), ensure_ascii=False, indent=1)
PY
cat "$SUM"
