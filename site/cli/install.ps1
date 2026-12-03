# Installs the Vins Code CLI for Windows (PowerShell):
#   irm https://vins-code.havinstechnologies.workers.dev/cli/install.ps1 | iex
$ErrorActionPreference = "Stop"
$Site = if ($env:VINSCODE_SITE) { $env:VINSCODE_SITE } else { "https://vins-code.havinstechnologies.workers.dev" }
$Dir = Join-Path $env:USERPROFILE ".vinscode"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js 18+ is required. Install it from https://nodejs.org (or: winget install OpenJS.NodeJS.LTS), then run this again." -ForegroundColor Red
  return
}
$major = [int](node -p "process.versions.node.split('.')[0]")
if ($major -lt 18) { Write-Host "Node.js 18+ is required (you have $(node -v))." -ForegroundColor Red; return }

New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$file = Join-Path $Dir "vinscode.mjs"
Invoke-WebRequest -UseBasicParsing "$Site/cli/vinscode.mjs" -OutFile "$file.tmp"
if (-not (Select-String -Path "$file.tmp" -Pattern "Vins Code CLI" -Quiet)) { Write-Host "Unexpected download." -ForegroundColor Red; return }
Move-Item -Force "$file.tmp" $file
Set-Content -Path (Join-Path $Dir "vinscode.cmd") -Value "@node `"$file`" %*" -Encoding ASCII

$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not ($userPath -split ";" | Where-Object { $_ -eq $Dir })) {
  [Environment]::SetEnvironmentVariable("Path", "$userPath;$Dir", "User")
  $env:Path = "$env:Path;$Dir"
  Write-Host "Added $Dir to your PATH (open a new terminal if 'vinscode' is not found)."
}
Write-Host ""
Write-Host "  Vins Code CLI installed." -ForegroundColor Green
if ($env:VINSCODE_SKIP_START -ne "1") {
  Write-Host "  Starting Vins Code — approve the login in your browser, then your full-screen assistant opens."
  & node $file login --start
} else {
  Write-Host "  Next: vinscode login --start"
}
