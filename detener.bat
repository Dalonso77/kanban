@echo off
title Kanban - detener servicio
rem Solo detiene el proceso del puerto 8080 si es el kanban
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $c) { Write-Host ' El kanban no estaba corriendo.'; exit }; $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess); if ($p.Name -eq 'node.exe' -and $p.CommandLine -match 'server[\\/]index\.js') { Stop-Process -Id $c.OwningProcess -Force; Write-Host ' Kanban detenido.' } else { Write-Host ' El puerto 8080 lo usa otro programa. No se toco nada.' }"
timeout /t 3 >nul
