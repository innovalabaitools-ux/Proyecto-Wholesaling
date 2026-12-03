@echo off
rem Abre Trato en el navegador. Deja esta ventana abierta mientras lo usas.
cd /d "%~dp0"
start "" http://127.0.0.1:8811/
python servidor.py 8811
