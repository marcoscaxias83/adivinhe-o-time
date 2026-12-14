@echo off
rem Confere o projeto sem publicar nada. Funciona com dois cliques ou no PowerShell:  .\verificar
cd /d "%~dp0"
node scripts\verificar.mjs
set ERR=%ERRORLEVEL%
echo.
pause
exit /b %ERR%
