<#
    start-app.ps1 — Sobe o Monster Project (backend + frontend) na rede local.

    O que faz:
      - Auto-eleva para admin (necessario para abrir o firewall).
      - Detecta automaticamente o IP de rede real (interface com gateway padrao,
        ignorando adaptadores de VM host-only como VirtualBox).
      - Grava os .env certos (backend e frontend) com esse IP.
      - Abre as portas 8000 (backend) e 5173 (frontend) no firewall (idempotente).
      - Cria o venv e instala deps/roda seed se ainda nao existirem.
      - Sobe backend e frontend em janelas proprias.
      - Mostra o endereco para abrir no celular (mesma Wi-Fi).

    Uso: duplo-clique em start-app.bat, ou rode este .ps1 no PowerShell.
    Para parar: feche as duas janelas (backend e frontend).
#>

$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------
# 1) Auto-elevacao para administrador (necessario para a regra de firewall)
# ---------------------------------------------------------------------------
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "Elevando para administrador (necessario para o firewall)..." -ForegroundColor Yellow
    Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`""
    )
    exit
}

# ---------------------------------------------------------------------------
# 2) Localizar a raiz do projeto (pasta-pai deste script; o script vive em scripts/)
# ---------------------------------------------------------------------------
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = Split-Path -Parent $ScriptDir
$Backend = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'

Write-Host "Projeto: $Root" -ForegroundColor Cyan

# ---------------------------------------------------------------------------
# 3) Detectar o IP de rede real: interface com gateway padrao e adaptador "Up"
#    (adaptadores host-only de VM nao tem gateway padrao, entao sao ignorados)
# ---------------------------------------------------------------------------
$ip = $null
try {
    $best = Get-NetIPConfiguration |
        Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } |
        Select-Object -First 1
    if ($best) { $ip = $best.IPv4Address.IPAddress }
} catch { }

# Fallback: filtro por faixa de rede privada, ignorando loopback/APIPA/VM
if (-not $ip) {
    $candidates = Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
        $_.IPAddress -notlike '127.*' -and
        $_.IPAddress -notlike '169.254.*' -and
        $_.InterfaceAlias -notmatch 'VirtualBox|VMware|Hyper-V|vEthernet|Loopback'
    }
    $ip = ($candidates | Where-Object { $_.IPAddress -like '192.168.*' -or $_.IPAddress -like '10.*' } | Select-Object -First 1 -ExpandProperty IPAddress)
    if (-not $ip) { $ip = ($candidates | Select-Object -First 1 -ExpandProperty IPAddress) }
}

if (-not $ip) {
    Write-Host "Nao foi possivel detectar o IP de rede. Usando localhost." -ForegroundColor Red
    $ip = '127.0.0.1'
}

Write-Host "IP detectado: $ip" -ForegroundColor Green

# ---------------------------------------------------------------------------
# 4) Gravar os .env (backend e frontend) com o IP detectado
# ---------------------------------------------------------------------------
# CORS_ORIGINS e um list[str]; o pydantic-settings faz parse JSON do valor
# no .env, entao precisa ser um array JSON valido (nao vale lista por virgula).
$corsJson = "[`"http://localhost:5173`", `"http://$ip`:5173`"]"
$backendEnv = @"
DATABASE_URL=sqlite:///./monster.db
CORS_ORIGINS=$corsJson
"@
Set-Content -Path (Join-Path $Backend '.env') -Value $backendEnv -Encoding UTF8

$frontendEnv = "VITE_API_URL=http://$ip`:8000/api"
Set-Content -Path (Join-Path $Frontend '.env') -Value $frontendEnv -Encoding UTF8

Write-Host ".env gravados (backend + frontend)." -ForegroundColor Green

# ---------------------------------------------------------------------------
# 5) Abrir portas no firewall (idempotente: so cria se nao existir)
# ---------------------------------------------------------------------------
foreach ($port in 8000, 5173) {
    $ruleName = "Monster Project $port"
    $existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
    if (-not $existing) {
        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow `
            -Protocol TCP -LocalPort $port -Profile Private | Out-Null
        Write-Host "Firewall: regra criada para porta $port." -ForegroundColor Green
    } else {
        Write-Host "Firewall: regra para porta $port ja existe." -ForegroundColor DarkGray
    }
}

# ---------------------------------------------------------------------------
# 6) Backend: criar venv + instalar deps + migrar/seed se necessario
# ---------------------------------------------------------------------------
$venv = Join-Path $Backend '.venv'
$venvPython = Join-Path $venv 'Scripts\python.exe'
$freshVenv = -not (Test-Path $venvPython)
if ($freshVenv) {
    Write-Host "Criando venv do backend..." -ForegroundColor Yellow
    python -m venv $venv
    & $venvPython -m pip install --upgrade pip | Out-Null
    & $venvPython -m pip install -e $Backend | Out-Null
}

# Backup de seguranca ANTES de qualquer migracao: se ja existe um monster.db,
# copia para um .bak com timestamp. Migracoes nunca devem apagar dados do
# usuario (avaliacoes/diario), mas um backup barato garante que da para voltar
# ao estado anterior se algo der errado num upgrade futuro.
$devDb = Join-Path $Backend 'monster.db'
if (Test-Path $devDb) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backup = Join-Path $Backend "monster.db.bak-prestart-$stamp"
    Copy-Item -LiteralPath $devDb -Destination $backup
    Write-Host "Backup do banco criado: $(Split-Path -Leaf $backup)" -ForegroundColor DarkGray
}

# Sempre aplicar migracoes pendentes (idempotente: se ja estiver em head, nao
# faz nada). Isto evita o backend subir com schema desatualizado quando uma
# migracao nova entra mas o venv ja existia de antes.
Push-Location $Backend
& $venvPython -m alembic upgrade head
if ($freshVenv) {
    # Seed so na primeira criacao, para nao duplicar dados a cada start.
    & $venvPython -m app.seed
}
Pop-Location
if ($freshVenv) {
    Write-Host "Backend preparado (venv + schema + seed)." -ForegroundColor Green
} else {
    Write-Host "Backend: migracoes aplicadas (schema em head)." -ForegroundColor Green
}

# ---------------------------------------------------------------------------
# 7) Frontend: instalar node_modules se necessario
# ---------------------------------------------------------------------------
if (-not (Test-Path (Join-Path $Frontend 'node_modules'))) {
    Write-Host "Instalando dependencias do frontend (npm install)..." -ForegroundColor Yellow
    Push-Location $Frontend
    npm install
    Pop-Location
}

# ---------------------------------------------------------------------------
# 8) Subir backend e frontend em janelas proprias
# ---------------------------------------------------------------------------
Write-Host "Subindo backend (porta 8000)..." -ForegroundColor Cyan
# Set-Location -LiteralPath com aspas simples preserva caminhos com espaco
# (ex.: "Unifesp Mero"). Montar o comando como string com cd quebrava aqui.
$backendCmd = "Set-Location -LiteralPath '$Backend'; & '$venvPython' -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit', '-Command', $backendCmd)

Write-Host "Subindo frontend (porta 5173)..." -ForegroundColor Cyan
$frontendCmd = "Set-Location -LiteralPath '$Frontend'; npm run dev -- --host 0.0.0.0"
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit', '-Command', $frontendCmd)

# ---------------------------------------------------------------------------
# 9) Mostrar enderecos
# ---------------------------------------------------------------------------
Write-Host ""
Write-Host "========================================================" -ForegroundColor Magenta
Write-Host " Monster Project no ar!" -ForegroundColor Magenta
Write-Host "   Neste PC:    http://localhost:5173" -ForegroundColor White
Write-Host "   No celular:  http://$ip`:5173   (mesma Wi-Fi)" -ForegroundColor White
Write-Host "   API:         http://$ip`:8000/docs" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Magenta
Write-Host ""
Write-Host "Para parar: feche as duas janelas (backend e frontend)." -ForegroundColor DarkGray
Write-Host "Pressione Enter para fechar esta janela." -ForegroundColor DarkGray
Read-Host
