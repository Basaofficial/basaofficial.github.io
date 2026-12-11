# Gradi PenMouse.apk bez Gradle-a: aapt2 -> javac -> d8 -> zipalign -> apksigner
# Koristi:  .\build-apk.ps1 -Tools C:\put\do\alata
#   (u njemu: jdk\<jdk-17...>  i  sdk\ s platforms;android-34 i build-tools;34.0.0)
param([string]$Tools = $env:PENMOUSE_TOOLS)
$ErrorActionPreference = "Stop"
if (-not $Tools) { throw "Navedi -Tools <folder sa jdk\ i sdk\>" }
$T   = $Tools
$A   = $PSScriptRoot
$OUT = Join-Path (Split-Path $A) "PenMouse.apk"
$B   = "$T\apkbuild"
$env:JAVA_HOME = (Get-ChildItem "$T\jdk" -Directory | Select-Object -First 1).FullName
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$BT  = "$T\sdk\build-tools\34.0.0"
$JAR = "$T\sdk\platforms\android-34\android.jar"

if (Test-Path $B) { Remove-Item -Recurse -Force $B }
New-Item -ItemType Directory -Force "$B\res", "$B\gen", "$B\classes", "$B\dex" | Out-Null

& "$BT\aapt2.exe" compile --dir "$A\res" -o "$B\res\res.zip"
if ($LASTEXITCODE) { throw "aapt2 compile" }
& "$BT\aapt2.exe" link -o "$B\base.apk" -I $JAR --manifest "$A\AndroidManifest.xml" --java "$B\gen" "$B\res\res.zip" --min-sdk-version 24 --target-sdk-version 34
if ($LASTEXITCODE) { throw "aapt2 link" }

$src = Get-ChildItem -Recurse "$A\src", "$B\gen" -Filter *.java | ForEach-Object FullName
& javac -encoding UTF-8 --release 11 -classpath $JAR -d "$B\classes" -nowarn $src
if ($LASTEXITCODE) { throw "javac" }

$cls = Get-ChildItem -Recurse "$B\classes" -Filter *.class | ForEach-Object FullName
& "$BT\d8.bat" --release --min-api 24 --lib $JAR --output "$B\dex" $cls
if ($LASTEXITCODE) { throw "d8" }

Copy-Item "$B\base.apk" "$B\unsigned.apk"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$B\unsigned.apk", "Update")
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$B\dex\classes.dex", "classes.dex") | Out-Null
$zip.Dispose()

& "$BT\zipalign.exe" -f -p 4 "$B\unsigned.apk" "$B\aligned.apk"
if ($LASTEXITCODE) { throw "zipalign" }

# vlastiti kljuc za potpis (cuva se, da nove verzije mogu preko stare)
$KS = "$A\penmouse.keystore"
if (-not (Test-Path $KS)) {
    & keytool -genkeypair -keystore $KS -storepass penmouse -keypass penmouse -alias penmouse `
        -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=PenMouse" | Out-Null
}
& "$BT\apksigner.bat" sign --ks $KS --ks-pass pass:penmouse --key-pass pass:penmouse --out $OUT "$B\aligned.apk"
if ($LASTEXITCODE) { throw "apksigner" }
& "$BT\apksigner.bat" verify $OUT
if ($LASTEXITCODE) { throw "verify" }
Write-Host "OK -> $OUT"
