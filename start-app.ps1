<#
    Monster Project - sobe backend + frontend na rede local para acesso pelo celular.

    Como usar:
      - Clique com o botao direito neste arquivo -> "Executar com PowerShell"
      - Ou no terminal:  powershell -ExecutionPolicy Bypass -File .\start-app.ps1

    O script:
      1. Pede elevacao de administrador (necessario para liberar o firewall).
      2. Detecta o IP do PC na rede local (ignora adaptadores de VM).
      3. Grava os arquivos .env do backend (CORS) e do frontend (URL da API).
      4. Abre as portas 8000 e 5173 no firewall (perfil Privado).
      5. Sobe o backend (FastAPI/uvicorn) e o frontend (Vite) em janelas separadas.
      6. Mostra o endereco para abrir no celular.

    Para parar o app: feche as duas janelas que abrirem (backend e frontend).
#>

$ErrorActionPreference = 'Stop'

# --- Caminho raiz do projeto (pasta onde este script esta) ---
$Root     = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend  = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'

# --- 1. Auto-elevacao para administrador (para conseguir mexer no firewall) ---
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()
    ).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "Pedindo permissao de administrador (para liberar o firewall)..." -ForegroundColor Yellow
    Start-Process powershell.exe -Verb RunAs -ArgumentList @(
        '-ExecutionPolicy','Bypass','-File',"`"$($MyInvocation.MyCommand.Path)`""
    )
    exit
}

Write-Host "=== Monster Project - inicializando ===" -ForegroundColor Green

# --- 2. Detectar o IP da rede local ---
# Metodo principal: a interface que tem GATEWAY PADRAO e a que da acesso a rede.
# Adaptadores de VM (VirtualBox host-only etc.) nao tem gateway, entao sao ignorados.
$ip = $null
$best = Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } |
    Select-Object -First 1
if ($best) { $ip = $best.IPv4Address.IPAddress }

# Fallback: primeiro IPv4 valido que nao seja de adaptador de VM.
if (-not $ip) {
    $ip = Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object {
            $_.IPAddress -notlike '127.*' -and
            $_.IPAddress -notlike '169.254.*' -and
            $_.InterfaceAlias -notmatch 'VirtualBox|VMware|Hyper-V|vEthernet|Loopback'
        } |
        Where-Object { $_.IPAddress -like '192.168.*' -or $_.IPAddress -like '10.*' } |
        Select-Object -First 1 -ExpandProperty IPAddress
}

if (-not $ip) {
    Write-Host "Nao foi possivel detectar o IP da rede local. Verifique a conexao Wi-Fi/cabo." -ForegroundColor Red
    Read-Host "Pressione Enter para sair"
    exit 1
}
Write-Host ("IP da rede local detectado: {0}" -f $ip) -ForegroundColor Cyan

# --- 3. Gravar os arquivos .env com o IP atual ---
$backendEnv = @"
# Gerado por start-app.ps1
DATABASE_URL=sqlite:///./monster.db
CORS_ORIGINS=["http://localhost:5173","http://${ip}:5173"]
"@
Set-Content -Path (Join-Path $Backend '.env') -Value $backendEnv -Encoding UTF8

$frontendEnv = @"
# Gerado por start-app.ps1
VITE_API_URL=http://${ip}:8000
"@
Set-Content -Path (Join-Path $Frontend '.env') -Value $frontendEnv -Encoding UTF8
Write-Host "Arquivos .env atualizados." -ForegroundColor Cyan

# --- 4. Liberar portas no firewall (idempotente: cria so se nao existir) ---
foreach ($rule in @(
    @{ Name = 'Monster App Backend 8000';  Port = 8000 },
    @{ Name = 'Monster App Frontend 5173'; Port = 5173 }
)) {
    if (-not (Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName $rule.Name -Direction Inbound `
            -LocalPort $rule.Port -Protocol TCP -Action Allow -Profile Private | Out-Null
        Write-Host ("Regra de firewall criada: porta {0}" -f $rule.Port) -ForegroundColor Cyan
    } else {
        Write-Host ("Regra de firewall ja existe: porta {0}" -f $rule.Port) -ForegroundColor DarkGray
    }
}

# --- 5. Garantir dependencias do backend (venv) ---
$venvPy = Join-Path $Backend '.venv\Scripts\python.exe'
if (-not (Test-Path $venvPy)) {
    Write-Host "Criando ambiente virtual do backend e instalando dependencias..." -ForegroundColor Yellow
    Push-Location $Backend
    python -m venv .venv
    & $venvPy -m pip install --upgrade pip | Out-Null
    & $venvPy -m pip install -r requirements.txt
    & $venvPy -m alembic upgrade head
    & $venvPy -m app.seed
    Pop-Location
}

# --- 6. Subir backend e frontend em janelas separadas ---
Write-Host "Subindo backend (porta 8000)..." -ForegroundColor Green
Start-Process powershell.exe -WorkingDirectory $Backend -ArgumentList @(
    '-NoExit','-Command',
    ".\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
)

Write-Host "Subindo frontend (porta 5173)..." -ForegroundColor Green
Start-Process powershell.exe -WorkingDirectory $Frontend -ArgumentList @(
    '-NoExit','-Command',
    "npm run dev -- --host 0.0.0.0"
)

# --- Mensagem final ---
Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host " Monster Project rodando!" -ForegroundColor Green
Write-Host ""
Write-Host (" No PC:      http://localhost:5173") -ForegroundColor White
Write-Host (" No celular: http://{0}:5173" -f $ip) -ForegroundColor Yellow
Write-Host ""
Write-Host " (Celular precisa estar na MESMA rede Wi-Fi do PC.)" -ForegroundColor Gray
Write-Host " Para parar: feche as duas janelas (backend e frontend)." -ForegroundColor Gray
Write-Host "========================================================" -ForegroundColor Green
Write-Host ""
Read-Host "Pressione Enter para fechar esta janela (o app continua rodando nas outras)"
