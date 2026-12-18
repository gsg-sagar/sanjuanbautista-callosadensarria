@echo off
chcp 65001 >nul
cd /d "%~dp0oficio"
where node >nul 2>nul || (echo Necesitas instalar Node.js: https://nodejs.org & pause & exit /b)
set /p DESDE=Desde que dia (AAAA-MM-DD)? 
set /p HASTA=Hasta que dia (AAAA-MM-DD)? 
call npm install --silent
node generar.mjs ..\..\datos\horas %DESDE% %HASTA%
echo.
echo Listo. Ahora publica con 2-PUBLICAR-EN-GITHUB.bat
pause
