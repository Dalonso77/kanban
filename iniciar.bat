@echo off
title Kanban
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta Node.js. Instala la version LTS desde https://nodejs.org y vuelve a abrir este archivo.
  echo.
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo.
  echo  Tu version de Node.js es antigua. Se necesita la 22.13 o posterior: https://nodejs.org
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo  Primera vez: instalando dependencias...
  call npm install --omit=dev --no-fund --no-audit
  if errorlevel 1 (
    echo.
    echo  No se pudieron instalar las dependencias. Revisa la conexion a internet.
    pause
    exit /b 1
  )
)

set KANBAN_OPEN=1
call npm start
pause
