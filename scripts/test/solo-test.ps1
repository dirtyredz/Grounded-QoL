<#
.SYNOPSIS
  Solo smoke test of the zzGroundedQoL paks (zzGroundedQoL_P + zzGroundedQoL_BP_P) on this PC with UE4SS off: install, launch, probe the pak mount, close, restore.

.DESCRIPTION
  Refuses if Grounded is running or either pak trio is already installed. Renames
  Maine\Binaries\Win64\dwmapi.dll to dwmapi.dll.off, copies both dist pak trios (zzGroundedQoL_P, zzGroundedQoL_BP_P) into
  Maine\Content\Paks, launches steam://rungameid/962130, waits for the game process, then (shipping Grounded
  writes no Maine.log) from 60 s on probes whether the game holds zzGroundedQoL_P.ucas open (an exclusive open
  fails with a sharing violation = mounted; zAchievementEnabler_P.ucas is logged as a control) and watches for an
  early exit or new files under Saved\Crashes until -MaxMinutes elapse. Closes the game (CloseMainWindow; kill
  if ignored for 30 s). A finally block always restores dwmapi.dll and removes the pak files.
  PASS = process stayed up, our ucas locked by the game, no crash artifact. This does not check the values
  in game: those are the manual steps in docs/TESTING.md.
  Runs from any directory; ends "OK (exit 0)" / "FAILED (exit N)". Exit: 0 pass, 1 prerequisite, 2 test failed.

.PARAMETER DryRun
  Check prerequisites and print the plan; touch nothing.
.PARAMETER MaxMinutes
  How long to keep the game running before closing it (default 4).
.PARAMETER GameDir
  Grounded install folder.
#>
[CmdletBinding()]
param(
  [switch]$DryRun,
  [int]$MaxMinutes = 4,
  [string]$GameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded'
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\lib\owner-run.ps1')
Initialize-OwnerRun 'solo-test'
Write-Log "Solo test zzGroundedQoL paks ($(if ($DryRun) { 'dry run' } else { 'execute' })). Repo: $script:RepoRoot"

$PakNames = 'zzGroundedQoL_P', 'zzGroundedQoL_BP_P'
$PakName = $PakNames[0]   # its .ucas is the mount probe

# True when another process holds the file open (sharing violation); false when we could open it exclusively.
function Test-FileLocked([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) { return $false }
  try {
    $fs = [System.IO.File]::Open($Path, 'Open', 'Read', 'None')
    $fs.Close()
    return $false
  } catch [System.IO.IOException] { return $true }
}
$exts = 'pak', 'ucas', 'utoc'
$bin = Join-Path $GameDir 'Maine\Binaries\Win64'
$paks = Join-Path $GameDir 'Maine\Content\Paks'
$dll = Join-Path $bin 'dwmapi.dll'
$dllOff = Join-Path $bin 'dwmapi.dll.off'
$dist = Join-Path $script:RepoRoot 'dist'
$procName = 'Maine-Win64-Shipping'

if (Get-Process -Name $procName -ErrorAction SilentlyContinue) { Complete-OwnerRun 1 'Grounded is already running; close it first.' }
foreach ($n in $PakNames) { foreach ($e in $exts) {
  if (-not (Test-Path -LiteralPath (Join-Path $dist "$n.$e"))) { Complete-OwnerRun 1 "Missing dist\$n.$e (run scripts\pak\build-groundedqol.ps1)." }
  if (Test-Path -LiteralPath (Join-Path $paks "$n.$e")) { Complete-OwnerRun 1 "$n.$e is already installed in Paks; refusing to overwrite or remove it." }
} }
if (Test-Path -LiteralPath $dllOff) { Complete-OwnerRun 1 "$dllOff already exists; resolve that first." }
if (-not (Test-Path -LiteralPath $dll)) { Write-Log 'dwmapi.dll not present (UE4SS already off); nothing to rename.' }

if ($DryRun) {
  Write-Log "DRY RUN: would rename $dll -> $dllOff, copy both pak trios to $paks, launch steam://rungameid/962130,"
  Write-Log "DRY RUN: from 60 s on, probe whether the game holds $PakName.ucas open (mounted; zAchievementEnabler_P.ucas as control) and watch for early exit or new Saved\Crashes files, up to $MaxMinutes min; close the game, then restore."
  Complete-OwnerRun 0
}

$result = $null
$dllMoved = $false
$copied = @()
try {
  if (Test-Path -LiteralPath $dll) { Rename-Item -LiteralPath $dll -NewName 'dwmapi.dll.off'; $dllMoved = $true; Write-Log 'UE4SS off: dwmapi.dll renamed.' }
  foreach ($n in $PakNames) { foreach ($e in $exts) { Copy-Item -LiteralPath (Join-Path $dist "$n.$e") $paks; $copied += (Join-Path $paks "$n.$e") } }
  Write-Log "Pak installed to $paks"

  $launchedAt = Get-Date
  Start-Process 'steam://rungameid/962130'
  Write-Log 'Launched via Steam; waiting for the game process (up to 3 min).'
  $proc = $null
  for ($i = 0; $i -lt 36 -and -not $proc; $i++) {
    Start-Sleep -Seconds 5
    $proc = Get-Process -Name $procName -ErrorAction SilentlyContinue | Select-Object -First 1
  }
  if (-not $proc) { throw 'Game process never started.' }
  Write-Log "Game process up (PID $($proc.Id))."

  $deadline = $launchedAt.AddMinutes($MaxMinutes)
  $crashDirs = @((Join-Path $env:LOCALAPPDATA 'Maine\Saved\Crashes'), (Join-Path $GameDir 'Maine\Saved\Crashes'))
  $mounted = $false; $crashed = $false; $crashNote = $null
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 5
    if (-not (Get-Process -Id $proc.Id -ErrorAction SilentlyContinue)) { $crashed = $true; $crashNote = 'game process exited early'; break }
    $newCrash = $crashDirs | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object {
      Get-ChildItem -LiteralPath $_ -Force -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -gt $launchedAt } } | Select-Object -First 1
    if ($newCrash) { $crashed = $true; $crashNote = "new crash artifact: $($newCrash.FullName)"; break }
    if (-not $mounted -and ((Get-Date) - $launchedAt).TotalSeconds -ge 60) {
      $ours = Test-FileLocked (Join-Path $paks "$PakName.ucas")
      $control = Test-FileLocked (Join-Path $paks 'zAchievementEnabler_P.ucas')
      Write-Log "Mount probe: $PakName.ucas locked=$ours; control zAchievementEnabler_P.ucas locked=$control"
      if ($ours) { $mounted = $true }
    }
  }
  Write-Log ("Watch ended: crashed={0} mounted={1} uptime={2:N0}s {3}" -f $crashed, $mounted, ((Get-Date) - $launchedAt).TotalSeconds, $crashNote)

  if (-not $crashed) {
    $p = Get-Process -Id $proc.Id -ErrorAction SilentlyContinue
    if ($p) {
      Write-Log 'Closing the game (CloseMainWindow).'
      [void]$p.CloseMainWindow()
      if (-not $p.WaitForExit(30000)) { Write-Log 'Game ignored CloseMainWindow for 30 s; killing it.'; $p.Kill(); [void]$p.WaitForExit(15000) }
    }
  }
  if ($crashed) { $result = $crashNote }
  elseif (-not $mounted) { $result = "$PakName.ucas never showed as locked by the game (not mounted)" }
} catch {
  $result = "error: $($_.Exception.Message)"
} finally {
  foreach ($f in $copied) { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue }
  if ($dllMoved -and (Test-Path -LiteralPath $dllOff)) { Rename-Item -LiteralPath $dllOff -NewName 'dwmapi.dll' -ErrorAction SilentlyContinue }
  $stillThere = @($copied | Where-Object { Test-Path -LiteralPath $_ })
  Write-Log ("Restore: dwmapi.dll present={0}; leftover pak files={1}" -f (Test-Path -LiteralPath $dll), $stillThere.Count)
}
if ($result) { Complete-OwnerRun 2 $result }
Write-Log 'PASS: pak mounted (file locked by the game), no crash, game closed.'
Complete-OwnerRun 0
