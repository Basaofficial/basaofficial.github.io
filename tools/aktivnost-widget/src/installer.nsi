; Aktivnost Widget - instalacija (bez admin prava, samo za trenutnog korisnika)
Unicode true
!include "MUI2.nsh"

!define APPNAME   "Aktivnost Widget"
!define EXE       "AktivnostWidget.exe"
!define VERSION   "2.0.0"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\AktivnostWidget"
!define RUNKEY    "Software\Microsoft\Windows\CurrentVersion\Run"

Name "${APPNAME}"
OutFile "..\AktivnostWidget-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\AktivnostWidget"
InstallDirRegKey HKCU "Software\AktivnostWidget" "InstallDir"
SetCompressor /SOLID lzma
BrandingText "${APPNAME} ${VERSION}"

VIProductVersion "2.0.0.0"
VIAddVersionKey /LANG=0 "ProductName" "${APPNAME}"
VIAddVersionKey /LANG=0 "FileDescription" "${APPNAME} - instalacija"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "CompanyName" "basaofficial"
VIAddVersionKey /LANG=0 "LegalCopyright" "basaofficial"

!define MUI_ICON "app.ico"
!define MUI_UNICON "app.ico"
!define MUI_COMPONENTSPAGE_NODESC
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Pokreni ${APPNAME}"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Bosnian"

!macro CloseApp
  FindWindow $0 "AktivnostWidgetClass"
  StrCmp $0 0 +3
    SendMessage $0 16 0 0   ; WM_CLOSE
    Sleep 700
!macroend

Section "${APPNAME}" SecMain
  SectionIn RO
  !insertmacro CloseApp
  SetOutPath "$INSTDIR"
  File "..\${EXE}"
  WriteUninstaller "$INSTDIR\Deinstaliraj.exe"
  CreateShortcut "$SMPROGRAMS\${APPNAME}.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "Software\AktivnostWidget" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "basaofficial"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Deinstaliraj.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "EstimatedSize" 200
SectionEnd

Section "Pokreći sa Windowsom" SecAuto
  WriteRegStr HKCU "${RUNKEY}" "AktivnostWidget" '"$INSTDIR\${EXE}"'
SectionEnd

Section /o "Prečica na radnoj površini" SecDesk
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}"
SectionEnd

Section "Uninstall"
  !insertmacro CloseApp
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\Deinstaliraj.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APPNAME}.lnk"
  Delete "$DESKTOP\${APPNAME}.lnk"
  DeleteRegValue HKCU "${RUNKEY}" "AktivnostWidget"
  DeleteRegKey HKCU "${UNINSTKEY}"
  DeleteRegKey HKCU "Software\AktivnostWidget"
SectionEnd
