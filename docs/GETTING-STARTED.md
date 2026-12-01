# Getting Started

## Prerequisites
- **Node.js >= 22.13** (tested on Node `24.12.0` with built-in `node:sqlite`)
- **npm** (included with Node.js)

## Local Setup (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env
npm run db:init
npm run dev
```

- **Console:** `http://127.0.0.1:3000` (click **Try Demo Mode** in the sidebar to explore without a real WhatsApp account)
- **Gateway:** `http://127.0.0.1:4000`

## First API Call (PowerShell)

```powershell
# 1. Check Gateway Readiness
Invoke-RestMethod http://127.0.0.1:4000/v1/health

# 2. List Connections using the local bootstrap admin key
$headers = @{ Authorization = "Bearer mbk_admin_local_dev_key_change_in_prod" }
Invoke-RestMethod http://127.0.0.1:4000/v1/connections -Headers $headers
```
