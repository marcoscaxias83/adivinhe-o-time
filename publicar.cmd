@echo off
rem Publica o Adivinhe o time. Funciona com dois cliques ou no PowerShell:  .\publicar
rem Opções: publicar 20 | publicar --mesma | publicar --teste | publicar --ajuda
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js: https://nodejs.org & pause & exit /b 1)
node scripts\publicar.mjs %*
set ERR=%ERRORLEVEL%
echo.
pause
exit /b %ERR%
