@echo off
REM Atalho de clique duplo para subir o Monster Project na rede local.
REM Chama o script PowerShell ao lado, ignorando a politica de execucao.
powershell.exe -ExecutionPolicy Bypass -File "%~dp0start-app.ps1"
