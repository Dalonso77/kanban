@echo off
title Kanban - levantar servicio
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo  Falta Node.js. Instala la version LTS desde https://nodejs.org y vuelve a intentar.
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo  Tu version de Node.js es antigua. Se necesita la 22.13 o posterior: https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo  Primera vez: instalando dependencias...
  call npm install --omit=dev --no-fund --no-audit
)
if not exist "node_modules\express" (
  echo  No se pudieron instalar las dependencias. Revisa la conexion a internet.
  pause
  exit /b 1
)

if not exist "data" mkdir "data"

rem Codigos: 0 = listo, 2 = puerto ocupado por otro programa, 3 = no arranco
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess); if ($p.Name -eq 'node.exe' -and $p.CommandLine -match 'server[\\/]index\.js') { exit 0 } else { exit 2 } }; Start-Process -FilePath node -ArgumentList '--disable-warning=ExperimentalWarning','server/index.js' -WindowStyle Hidden -RedirectStandardOutput 'data\servidor.log' -RedirectStandardError 'data\servidor-error.log'; for ($i = 0; $i -lt 20; $i++) { Start-Sleep -Milliseconds 500; if (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) { exit 0 } }; exit 3"

if errorlevel 3 (
  echo.
  echo  El kanban no arranco. Detalle:
  type "data\servidor-error.log"
  pause
  exit /b 1
)
if errorlevel 2 (
  echo.
  echo  El puerto 8080 lo esta usando otro programa. Cierralo y vuelve a intentar.
  pause
  exit /b 1
)
if errorlevel 1 (
  echo.
  echo  PowerShell fallo al levantar el servicio. Usa iniciar.bat mientras tanto.
  pause
  exit /b 1
)

start "" "http://localhost:8080"
exit /b 0
