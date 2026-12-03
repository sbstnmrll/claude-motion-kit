<#
  AE MCP - full setup in one pass (Windows).

  Usage (PowerShell, with After Effects CLOSED):
      powershell -ExecutionPolicy Bypass -File scripts\setup.ps1

  Does: checks Node and ffmpeg -> npm ci -> npm run build -> signs the CEP bridge if
  artifacts\AeMcpCEP.zxp is missing -> installs it -> --doctor -> prints the command
  that registers the MCP server. It does not touch After Effects and registers nothing
  in Claude by itself.
#>
param(
  [switch]$SkipInstall,   # skip npm ci (dependencies already installed)
  [switch]$SkipCep,       # skip installing the CEP bridge
  [switch]$Unsigned       # install the unsigned bridge (After Effects 2025 and older only)
)

$ErrorActionPreference = "Stop"
$projectDir = Split-Path -Parent $PSScriptRoot
Push-Location $projectDir
$warnings = @()

function Step($n, $text) { Write-Host ""; Write-Host "[$n] $text" -ForegroundColor Cyan }

try {
  Write-Host "=== AE MCP - setup ===" -ForegroundColor Cyan
  Write-Host "Repo: $projectDir"

  Step 1 "Node.js >= 20.19"
  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nodeCmd) { throw "Node.js is not installed or not on PATH. Install the LTS from https://nodejs.org and run this script again." }
  $nodeVersion = (& node -v).TrimStart('v')
  $parsed = [version]($nodeVersion -replace '-.*$', '')
  if ($parsed -lt [version]"20.19.0") { throw "Node $nodeVersion is too old; 20.19 or newer is required." }
  Write-Host "    node $nodeVersion  ($($nodeCmd.Source))"

  Step 2 "ffmpeg / ffprobe (render verification and audio analysis)"
  foreach ($exe in @("ffmpeg", "ffprobe")) {
    if (Get-Command $exe -ErrorAction SilentlyContinue) { Write-Host "    $exe OK" }
    else { $warnings += "$exe is not on PATH: renders still run, but without verification (duration, fps, alpha). Install it with: winget install Gyan.FFmpeg" }
  }

  Step 3 "After Effects"
  $aeRoots = Get-ChildItem "C:\Program Files\Adobe" -Directory -Filter "Adobe After Effects*" -ErrorAction SilentlyContinue
  if (-not $aeRoots) { $warnings += "No After Effects found under C:\Program Files\Adobe. The bridge will have nobody to talk to." }
  else { $aeRoots | ForEach-Object { Write-Host "    $($_.Name)" } }
  $aeRunning = Get-Process AfterFX -ErrorAction SilentlyContinue
  if ($aeRunning) { $warnings += "After Effects is open. The new bridge only loads after quitting it completely and reopening it." }

  if (-not $SkipInstall) {
    Step 4 "npm ci (dependencies)"
    & npm ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci failed." }
  } else { Step 4 "npm ci - skipped (-SkipInstall)" }

  Step 5 "npm run build (TypeScript -> dist/)"
  & npm run build
  if ($LASTEXITCODE -ne 0) { throw "The build failed." }
  $entry = Join-Path $projectDir "dist\index.js"
  if (-not (Test-Path -LiteralPath $entry)) { throw "The build finished but dist\index.js does not exist." }

  if (-not $SkipCep) {
    Step 6 "CEP bridge inside After Effects"
    if ($Unsigned) {
      & node $entry --install-cep --unsigned
    } else {
      $zxp = Join-Path $projectDir "artifacts\AeMcpCEP.zxp"
      if (-not (Test-Path -LiteralPath $zxp)) {
        Write-Host "    artifacts\AeMcpCEP.zxp is missing; signing it now (needs ZXPSignCmd.exe, see docs\TROUBLESHOOTING.md)"
        & node $entry --sign-cep
        if ($LASTEXITCODE -ne 0) { throw "--sign-cep failed. Put ZXPSignCmd.exe in tools\ (or set ZXPSIGNCMD) and run setup again, or use -Unsigned on After Effects 2025 and older." }
      }
      & node $entry --install-cep
    }
    if ($LASTEXITCODE -ne 0) { throw "--install-cep failed; see the output above." }
  } else { Step 6 "CEP bridge - skipped (-SkipCep)" }

  Step 7 "Diagnostics (--doctor)"
  & node $entry --doctor
  $doctorExit = $LASTEXITCODE
  if ($doctorExit -ne 0) { $warnings += "--doctor found problems (listed above). With After Effects closed it is normal to have no 'listeners'; nothing else should complain." }

  Step 8 "Register the MCP server in Claude"
  $nodeExe = $nodeCmd.Source
  Write-Host ""
  Write-Host "  Claude Code (once, user scope):" -ForegroundColor Green
  Write-Host "    claude mcp add ae -s user -e AE_MCP_TARGET=auto -- `"$nodeExe`" `"$entry`""
  Write-Host ""
  Write-Host "  Claude Desktop: paste the JSON printed by this command into %APPDATA%\Claude\claude_desktop_config.json" -ForegroundColor Green
  Write-Host "    node `"$entry`" --print-mcp-config"

  Write-Host ""
  if ($warnings.Count) {
    Write-Host "Warnings:" -ForegroundColor Yellow
    $warnings | ForEach-Object { Write-Host "  - $_" -ForegroundColor Yellow }
    Write-Host ""
  }
  Write-Host "Done. Next: 1) register the MCP server with the command above  2) open After Effects  3) ask Claude to run ae_status." -ForegroundColor Cyan
}
finally {
  Pop-Location
}
