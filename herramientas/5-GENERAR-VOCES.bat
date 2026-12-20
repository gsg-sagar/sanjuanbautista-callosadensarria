@echo off
cd /d "%~dp0.."
title Generar voces
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY (echo No se ha encontrado Python. Instalelo desde python.org y vuelva a intentarlo. & goto fin)
echo Preparando el generador de voces (solo tarda la primera vez)...
%PY% -m pip install --quiet --upgrade edge-tts
echo.
echo Generando las grabaciones del rosario y las oraciones...
echo (la primera vez tarda unos minutos; despues solo genera lo que haya cambiado)
echo.
%PY% herramientas\voces\generar_voces.py %*
echo.
echo Cuando termine, publique la web con 2-PUBLICAR-EN-GITHUB.bat
:fin
echo.
pause
