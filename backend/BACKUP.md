# Backup automático para o Google Drive

O backend consegue enviar um `monster-backup-AAAA-MM-DD-HHMMSS.json` (o mesmo
bundle do `/export/json`: catálogo + reviews + diário) para uma pasta no seu
Google Drive. Há duas formas de disparar:

- **Botão "Fazer backup agora"** na tela de Estatísticas (chama `POST /backup/run`).
- **Automático**, de tempos em tempos (`BACKUP_INTERVAL_HOURS`, padrão 24h).

> **Segredos:** `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET` e
> `GDRIVE_REFRESH_TOKEN` são sensíveis — configure só com `fly secrets set ...`,
> nunca no Git.

## 1. Criar as credenciais OAuth no Google Cloud (uma vez)

1. Acesse https://console.cloud.google.com e crie (ou escolha) um projeto.
2. **APIs & Services → Library** → ative a **Google Drive API**.
3. **APIs & Services → OAuth consent screen**: tipo "External", preencha o
   mínimo, e em **Test users** adicione a sua própria conta Google (assim não
   precisa publicar o app para uso pessoal).
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Tipo de aplicativo: **Desktop app**.
   - Anote o **Client ID** e o **Client secret**.

## 2. Obter o refresh token (uma vez)

O jeito mais simples é pelo **OAuth 2.0 Playground**:

1. Abra https://developers.google.com/oauthplayground
2. Clique na engrenagem (canto superior direito), marque
   **"Use your own OAuth credentials"** e cole seu Client ID e Client secret.
3. No painel esquerdo, em "Input your own scopes", use o escopo:
   `https://www.googleapis.com/auth/drive.file`
   (permite ao app criar/gerir apenas os arquivos que ele próprio cria — não vê
   o resto do seu Drive).
4. **Authorize APIs** → faça login com a conta que você adicionou como test user.
5. **Exchange authorization code for tokens** → copie o **Refresh token**.

## 3. (Opcional) Escolher a pasta de destino

Crie uma pasta no Drive (ex.: "Monster Backups"). O `GDRIVE_FOLDER_ID` é o
trecho final da URL ao abrir a pasta:
`https://drive.google.com/drive/folders/<ESSE_ID>`. Se deixar vazio, os backups
vão para a raiz do Drive.

## 4. Configurar os secrets no Fly.io

```powershell
fly secrets set `
  GDRIVE_CLIENT_ID="xxxxx.apps.googleusercontent.com" `
  GDRIVE_CLIENT_SECRET="xxxxx" `
  GDRIVE_REFRESH_TOKEN="1//xxxxx" `
  GDRIVE_FOLDER_ID="opcional-id-da-pasta"
```

Depois de setar, o app reinicia. Confirme com `GET /backup/status` →
`{"configured": true, ...}`. Na tela de Estatísticas aparece o botão
**"Fazer backup agora"**.

## 5. Backup automático garantido (Fly scheduled machine)

O backend dorme quando ocioso (`auto_stop_machines`), então o timer interno não
roda enquanto a máquina está parada. Para um backup diário garantido, use uma
**máquina agendada** do Fly que acorda, chama o endpoint e volta a dormir:

```powershell
# Exemplo: todo dia, chama o próprio endpoint público de backup.
fly machine run --schedule daily `
  --app monster-project `
  curlimages/curl:latest `
  -- -X POST https://SEU-APP.fly.dev/backup/run
```

(Ajuste a URL. `--schedule` aceita `hourly`, `daily`, `weekly`, `monthly`.)

Isso é independente do timer interno; pode usar os dois ou só este.

## Trocar para OneDrive (plano B)

Se preferir OneDrive, o desenho é o mesmo (OAuth + upload), trocando o módulo
`app/gdrive.py` por um cliente do Microsoft Graph e os secrets equivalentes.
Avise que eu faço a adaptação.
