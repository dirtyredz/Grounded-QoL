<#
.SYNOPSIS
  Installs (or removes) the Grounded QoL paks: zzGroundedQoL_P and zzGroundedQoL_BP_P.

.DESCRIPTION
  Copies both pak trios ({pak,ucas,utoc} each) from -PakDir into <GameDir>\Maine\Content\Paks and verifies every
  copy by SHA256. -Undo deletes exactly those six files from Paks and nothing else.
  Refuses if Grounded is running, if a pak file is missing from -PakDir, or if the installed Steam build id differs
  from -ExpectedBuild (the paks are whole-asset overrides built from one game build; pass -IgnoreBuild to skip the
  check, at your own risk). Warns about other installed paks that may conflict (Hauling*, other player-blueprint
  overrides). Does not touch UE4SS or any other mod: if you use UE4SS mods that set the same values, disable them.
  Runs from any directory. Log: %TEMP%\grounded-qol-install-<timestamp>.log. Ends "OK (exit 0) log: <path>" or
  "FAILED (exit N) log: <path>". Exit codes: 0 done (or dry run completed), 1 prerequisite refused, 2 failure.

.PARAMETER PakDir
  Folder holding the six pak files (default: ..\..\dist relative to this script when it exists, else this script's folder).
.PARAMETER GameDir
  Grounded install folder (default: the standard Steam location).
.PARAMETER ExpectedBuild
  Steam build id the paks were built from (default 18247588).
.PARAMETER IgnoreBuild
  Skip the build id check.
.PARAMETER Undo
  Remove the paks instead of installing them.
.PARAMETER DryRun
  Print the plan; change nothing.
#>
[CmdletBinding()]
param(
    [string]$PakDir,
    [string]$GameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded',
    [string]$ExpectedBuild = '18247588',
    [switch]$IgnoreBuild,
    [switch]$Undo,
    [switch]$DryRun
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$log = Join-Path $env:TEMP ("grounded-qol-install-{0}-{1}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'), $PID)
function Say([string]$m) {
    $line = '{0} {1}' -f (Get-Date -Format 'HH:mm:ss'), $m
    Write-Host $line
    Add-Content -LiteralPath $log -Value $line -Encoding UTF8
}
function Finish([int]$code, [string]$why) {
    if ($why) { Say $why }
    $final = if ($code -eq 0) { "OK (exit 0) log: $log" } else { "FAILED (exit $code) log: $log" }
    Add-Content -LiteralPath $log -Value $final -Encoding UTF8
    Write-Host $final
    exit $code
}

try {
    $pakNames = 'zzGroundedQoL_P', 'zzGroundedQoL_BP_P'
    $exts = 'pak', 'ucas', 'utoc'
    $mode = if ($Undo) { 'undo' } elseif ($DryRun) { 'dry run' } else { 'install' }
    Say "Grounded QoL paks ($mode)"

    $paks = Join-Path $GameDir 'Maine\Content\Paks'
    if (-not (Test-Path -LiteralPath $paks)) { Finish 1 "Paks folder not found: $paks (pass -GameDir)" }
    if (Get-Process -Name 'Maine-Win64-Shipping' -ErrorAction SilentlyContinue) { Finish 1 'Grounded is running; close it first.' }

    if ($Undo) {
        foreach ($n in $pakNames) { foreach ($e in $exts) {
            $f = Join-Path $paks "$n.$e"
            if (-not (Test-Path -LiteralPath $f)) { Say "absent  $f"; continue }
            if ($DryRun) { Say "DRY RUN: would delete $f"; continue }
            Remove-Item -LiteralPath $f -Force
            Say "deleted $f"
        } }
        Finish 0 'Removed. Restore any mods you disabled for the test.'
    }

    if (-not $PakDir) {
        $dist = Join-Path $PSScriptRoot '..\..\dist'
        $PakDir = if (Test-Path -LiteralPath $dist) { $dist } else { $PSScriptRoot }
    }
    foreach ($n in $pakNames) { foreach ($e in $exts) {
        if (-not (Test-Path -LiteralPath (Join-Path $PakDir "$n.$e"))) { Finish 1 "Missing $n.$e in $PakDir (build it with scripts\pak\build-groundedqol.ps1)." }
    } }

    $acf = Join-Path (Split-Path -Parent (Split-Path -Parent $GameDir)) 'appmanifest_962130.acf'
    $build = 'unknown'
    if (Test-Path -LiteralPath $acf) {
        $m = Select-String -LiteralPath $acf -Pattern '"buildid"\s+"(\d+)"' | Select-Object -First 1
        if ($m) { $build = $m.Matches[0].Groups[1].Value }
    }
    Say "Steam build id: $build (paks built for $ExpectedBuild)"
    if (-not $IgnoreBuild -and $build -ne $ExpectedBuild) {
        Finish 1 "Build mismatch ($build vs $ExpectedBuild). Rebuild the paks for this game build, or pass -IgnoreBuild."
    }

    $conflicts = @(Get-ChildItem -LiteralPath $paks -Filter '*.utoc' | Where-Object { $_.Name -match '^Hauling' } | ForEach-Object { $_.Name })
    if ($conflicts.Count) { Say "WARNING: other paks may conflict (both override BP_SurvivalPlayerCharacter): $($conflicts -join ', ')" }
    $dll = Join-Path $GameDir 'Maine\Binaries\Win64\dwmapi.dll'
    if (Test-Path -LiteralPath $dll) { Say 'NOTE: dwmapi.dll (UE4SS) is present. UE4SS mods that set the same values will mask or fight these paks.' }

    foreach ($n in $pakNames) { foreach ($e in $exts) {
        $src = Join-Path $PakDir "$n.$e"
        $dst = Join-Path $paks "$n.$e"
        if ($DryRun) { Say "DRY RUN: would copy $src -> $dst"; continue }
        Copy-Item -LiteralPath $src -Destination $dst -Force
        $a = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash
        $b = (Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash
        if ($a -ne $b) { Finish 2 "Hash mismatch on $n.$e" }
        Say "copied  $n.$e sha256 $($a.Substring(0, 12))"
    } }
    if ($DryRun) { Finish 0 'Dry run: nothing changed.' }
    Finish 0 "Installed into $paks"
} catch {
    Finish 2 $_.Exception.Message
}
