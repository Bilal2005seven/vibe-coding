# =============================================================================
# start_servers.ps1 – Run FastAPI backend + Streamlit frontend locally
#
# Usage:
#   .\start_servers.ps1           # starts both servers in separate windows
#   .\start_servers.ps1 -Stop     # kills both server processes
# =============================================================================

param([switch]$Stop)

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
$BackendPidFile = "$ProjectRoot\.backend.pid"
$FrontendPidFile = "$ProjectRoot\.frontend.pid"

function Stop-Servers {
    foreach ($pidFile in @($BackendPidFile, $FrontendPidFile)) {
        if (Test-Path $pidFile) {
            $pid = Get-Content $pidFile -ErrorAction SilentlyContinue
            if ($pid) {
                try { Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue } catch {}
                Remove-Item $pidFile -Force
            }
        }
    }
    # Also kill by port just in case
    @(8081, 8080) | ForEach-Object {
        $conn = netstat -ano | Select-String ":$_ " | Select-String "LISTEN"
        if ($conn) {
            $pidStr = ($conn -split '\s+')[-1]
            try { Stop-Process -Id ([int]$pidStr) -Force -ErrorAction SilentlyContinue } catch {}
        }
    }
    Write-Host "Servers stopped." -ForegroundColor Yellow
}

if ($Stop) { Stop-Servers; exit 0 }

# ── Ensure .env exists ───────────────────────────────────────────────────────
if (-not (Test-Path "$ProjectRoot\.env")) {
    Write-Host "ERROR: .env file not found. Copy .env.example to .env and fill in GEMINI_API_KEY." -ForegroundColor Red
    exit 1
}

# ── Check for Python ─────────────────────────────────────────────────────────
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
    Write-Host "ERROR: Python not found. Please install Python 3.11+." -ForegroundColor Red
    exit 1
}

Set-Location $ProjectRoot

Write-Host ""
Write-Host "  NexusAgent – Starting servers..." -ForegroundColor Cyan
Write-Host "  ──────────────────────────────────────────" -ForegroundColor DarkGray
Write-Host "  Backend  →  http://localhost:8081" -ForegroundColor Green
Write-Host "  Frontend →  http://localhost:8080" -ForegroundColor Green
Write-Host "  API Docs →  http://localhost:8081/docs" -ForegroundColor Blue
Write-Host "  ──────────────────────────────────────────" -ForegroundColor DarkGray
Write-Host ""

# ── Start FastAPI backend ────────────────────────────────────────────────────
$backendJob = Start-Process powershell -ArgumentList `
    "-NoExit", "-Command", `
    "Set-Location '$ProjectRoot'; `$env:PYTHONPATH='$ProjectRoot'; python -m uvicorn backend.main:app --host 0.0.0.0 --port 8081 --reload" `
    -PassThru -WindowStyle Normal
$backendJob.Id | Set-Content $BackendPidFile
Write-Host "  [+] Backend started (PID $($backendJob.Id))" -ForegroundColor Green

Start-Sleep -Seconds 3

# ── Start Streamlit frontend ─────────────────────────────────────────────────
$frontendJob = Start-Process powershell -ArgumentList `
    "-NoExit", "-Command", `
    "Set-Location '$ProjectRoot'; `$env:PYTHONPATH='$ProjectRoot'; streamlit run frontend/app.py --server.port=8080 --server.address=0.0.0.0" `
    -PassThru -WindowStyle Normal
$frontendJob.Id | Set-Content $FrontendPidFile
Write-Host "  [+] Frontend started (PID $($frontendJob.Id))" -ForegroundColor Green

Write-Host ""
Write-Host "  Both servers are running. Press Ctrl+C or run '.\start_servers.ps1 -Stop' to stop." -ForegroundColor Yellow
Write-Host ""
