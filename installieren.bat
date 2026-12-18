@echo off
setlocal
rem Kopiert PC Control in Stream Deck und startet die App neu.
set "QUELLE=%~dp0com.benedictschlegel.pccontrol.sdPlugin"
set "ZIEL=%APPDATA%\Elgato\StreamDeck\Plugins\com.benedictschlegel.pccontrol.sdPlugin"
if not exist "%QUELLE%\bin\plugin.js" (
  echo Die Datei plugin.js fehlt. Im Projektordner npm test ausfuehren.
  exit /b 1
)
taskkill /IM StreamDeck.exe /F >nul 2>&1
timeout /t 2 /nobreak >nul
if exist "%ZIEL%" rmdir /s /q "%ZIEL%"
xcopy "%QUELLE%" "%ZIEL%\" /e /i /q >nul
if errorlevel 1 (
  echo Kopieren nach %ZIEL% ist fehlgeschlagen.
  exit /b 1
)
set "SD=%ProgramFiles%\Elgato\StreamDeck\StreamDeck.exe"
if not exist "%SD%" set "SD=%ProgramFiles(x86)%\Elgato\StreamDeck\StreamDeck.exe"
if exist "%SD%" start "" "%SD%"
echo PC Control ist installiert. Die Tasten liegen in der Kategorie PC Control.
