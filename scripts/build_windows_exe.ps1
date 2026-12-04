$ErrorActionPreference = "Stop"

$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $Root

Write-Host "[1/3] Building frontend dist..."
Push-Location (Join-Path $Root "frontend")
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
  Pop-Location
}

Write-Host "[2/3] Building standalone Python backend via PyInstaller..."
& (Join-Path $Root ".venv\Scripts\pyinstaller.exe") `
  (Join-Path $Root "backend\desktop_server.spec") `
  --noconfirm --clean `
  --distpath (Join-Path $Root "dist-backend") `
  --workpath (Join-Path $Root "build\pyinstaller")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "[3/3] Packaging Windows NSIS installer via electron-builder..."
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
npm --prefix (Join-Path $Root "desktop") run build:win
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "Build completed. Installer artifacts in dist-installer:"
Get-ChildItem (Join-Path $Root "dist-installer") -Filter "*.exe" | Format-Table Name, Length, LastWriteTime -AutoSize
