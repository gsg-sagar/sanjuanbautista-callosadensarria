@echo off
cd /d "%~dp0.."
title Regenerar paginas
where py >nul 2>nul && (py -3 herramientas\construir\construir.py & goto fin)
where python >nul 2>nul && (python herramientas\construir\construir.py & goto fin)
echo No se ha encontrado Python. Instalelo desde python.org y vuelva a intentarlo.
:fin
echo.
echo (Solo hace falta si ha cambiado el menu, el pie o la estructura de una pagina.)
pause
