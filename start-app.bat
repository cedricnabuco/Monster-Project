@echo off
REM start-app.bat - duplo-clique para subir o Monster Project na rede local.
REM Chama o start-app.ps1 com a politica de execucao liberada (so para este processo).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-app.ps1"
