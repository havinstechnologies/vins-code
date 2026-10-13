# Installs the Code Init CLI for Windows (PowerShell):
#   irm https://codeinit.site/cli/install.ps1 | iex
$ErrorActionPreference = "Stop"
$Site = if ($env:CODEINIT_SITE) { $env:CODEINIT_SITE } else { "https://codeinit.site" }
$Dir = Join-Path $env:USERPROFILE ".codeinit"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js 18+ is required. Install it from https://nodejs.org (or: winget install OpenJS.NodeJS.LTS), then run this again." -ForegroundColor Red
  return
}
$major = [int](node -p "process.versions.node.split('.')[0]")
if ($major -lt 18) { Write-Host "Node.js 18+ is required (you have $(node -v))." -ForegroundColor Red; return }

New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$file = Join-Path $Dir "codeinit.mjs"
Invoke-WebRequest -UseBasicParsing "$Site/cli/codeinit.mjs" -OutFile "$file.tmp"
if (-not (Select-String -Path "$file.tmp" -Pattern "Code Init CLI" -Quiet)) { Write-Host "Unexpected download." -ForegroundColor Red; return }
Move-Item -Force "$file.tmp" $file
Set-Content -Path (Join-Path $Dir "codeinit.cmd") -Value "@node `"$file`" %*" -Encoding ASCII

$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not ($userPath -split ";" | Where-Object { $_ -eq $Dir })) {
  [Environment]::SetEnvironmentVariable("Path", "$userPath;$Dir", "User")
  $env:Path = "$env:Path;$Dir"
  Write-Host "Added $Dir to your PATH (open a new terminal if 'codeinit' is not found)."
}
Write-Host ""
Write-Host "  Code Init CLI installed." -ForegroundColor Green
if ($env:CODEINIT_SKIP_START -ne "1") {
  Write-Host "  Starting CodeInit — approve the login in your browser, then your full-screen assistant opens."
  & node $file login --start
} else {
  Write-Host "  Next: codeinit login --start"
}
