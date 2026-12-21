# Interactive owner password setup — English UI, secure prompts, retry on validation failure.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/owner-set-password.ps1 -Username khaled.admin
param(
  [Parameter(Mandatory = $true)]
  [string]$Username,
  [string]$RepoRoot = "C:\Users\nrdan\Desktop\saudiproje-main",
  [switch]$SkipDevServerStart
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

function Read-SecurePlainText([string]$Prompt) {
  $secure = Read-Host -Prompt $Prompt -AsSecureString
  if ($null -eq $secure) { return $null }
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  } finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) | Out-Null
  }
}

function Get-LocalPasswordPolicyError([string]$pwd) {
  if ([string]::IsNullOrEmpty($pwd)) { return "Password is required." }
  $chars = $pwd.ToCharArray()
  if ($chars.Length -lt 8) { return "Password must be at least 8 characters (typed length: $($chars.Length))." }
  if ($chars.Length -gt 128) { return "Password is too long (max 128 characters)." }
  if ($pwd -match '^(.)\1+$') { return "Password is too weak (repeated character)." }
  return $null
}

function Test-DevServerListening {
  return $null -ne (Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1)
}

function Stop-DevServerIfListening {
  $listen = Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $listen) { return }
  $listenPid = $listen.OwningProcess
  Write-Host "Stopping dev server (PID $listenPid) on port 3002..." -ForegroundColor DarkYellow
  Stop-Process -Id $listenPid -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  if (Get-Process -Id $listenPid -ErrorAction SilentlyContinue) {
    Stop-Process -Id $listenPid -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Seconds 1
}

function Start-DevServerBackground {
  if (Test-DevServerListening) {
    Write-Host "Dev server already listening on http://127.0.0.1:3002" -ForegroundColor Green
    return
  }
  Write-Host "Starting dev server (npm run dev) on port 3002..." -ForegroundColor Cyan
  Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm run dev" -WorkingDirectory $RepoRoot -WindowStyle Hidden | Out-Null
  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Seconds 1
    if (Test-DevServerListening) {
      Write-Host "Dev server is up: http://127.0.0.1:3002" -ForegroundColor Green
      return
    }
  }
  Write-Host "Dev server did not start within 25s — run 'npm run dev' manually from the repo root." -ForegroundColor Red
}

if (-not (Test-Path -LiteralPath $RepoRoot)) {
  Write-Host "Repo not found: $RepoRoot" -ForegroundColor Red
  Read-Host "Press Enter to close"
  exit 1
}

Set-Location -LiteralPath $RepoRoot

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Mirbah admin password setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Repo:  $RepoRoot"
Write-Host "User:  $Username"
Write-Host ""
Write-Host "Requirements: 8-128 characters (local dev admin policy). No complexity rules. Hidden entry; retry on errors."
Write-Host ""

if (Test-DevServerListening) {
  $ans = Read-Host "Port 3002 is in use. Stop the dev server now? (Y/n)"
  if ($ans -eq '' -or $ans -eq 'y' -or $ans -eq 'Y') {
    Stop-DevServerIfListening
  } else {
    Write-Host "Cannot run set-password while the server holds the data lock. Stop the server and run this script again." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
  }
}

$success = $false
while (-not $success) {
  $p1 = Read-SecurePlainText "New password (8+ characters)"
  if ($null -eq $p1) {
    Write-Host "Cancelled." -ForegroundColor Yellow
    break
  }
  $p2 = Read-SecurePlainText "Confirm new password"
  if ($null -eq $p2) {
    Write-Host "Cancelled." -ForegroundColor Yellow
    break
  }
  if ($p1 -ne $p2) {
    Write-Host "Passwords do not match. Try again." -ForegroundColor Yellow
    continue
  }
  $policyErr = Get-LocalPasswordPolicyError $p1
  if ($policyErr) {
    Write-Host $policyErr -ForegroundColor Yellow
    continue
  }

  $env:ADMIN_PASSWORD = $p1
  $env:MANAGE_USERS_PROMPTS = "en"
  $env:MANAGE_USERS_IGNORE_ONCE = "1"

  & npx.cmd tsx scripts/manage-users.ts set-password --username $Username
  $exitCode = $LASTEXITCODE

  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:MANAGE_USERS_PROMPTS -ErrorAction SilentlyContinue
  Remove-Item Env:MANAGE_USERS_IGNORE_ONCE -ErrorAction SilentlyContinue

  if ($exitCode -eq 0) {
    Write-Host ""
    Write-Host "Password saved successfully." -ForegroundColor Green
    $success = $true
    break
  }

  Write-Host ""
  Write-Host "set-password failed. Read the error above and try again (or press Ctrl+C to quit)." -ForegroundColor Yellow
  $again = Read-Host "Try again? (Y/n)"
  if ($again -ne '' -and $again -ne 'y' -and $again -ne 'Y') {
    break
  }
}

if (-not $SkipDevServerStart) {
  Write-Host ""
  Start-DevServerBackground
}

Write-Host ""
Read-Host "Press Enter to close this window"
if ($success) { exit 0 } else { exit 1 }