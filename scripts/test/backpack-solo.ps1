<#
.SYNOPSIS
  Owner-run helper for the 50-slot backpack in-game checks: back up saves, install the full pak set, restore afterwards. Never launches the game.

.DESCRIPTION
  Exactly one mode:
    -Full           install the dist pak set (Slice A: 50-slot backpack).
    -Undo           put the pak files back the way they were before the first -Full (from the backup's
                    paks-original folder; if none were installed, removes the test paks). Does NOT touch saves.
    -RestoreSaves <backupDir>
                    explicit save restore from a backup folder printed by -Full. The current
                    Saved Games\Grounded folder is renamed to Grounded.pre-restore-<stamp> (never deleted), then the backup is copied in.
  -Full FIRST copy the whole Saved Games\Grounded folder (and the currently installed zz*_P pak files) to
  <NAS>\Backups\Steam Game Backups\Grounded\backpack-backups\<stamp>\ (local <repo>\.tmp\backpack-backups if the NAS is unreachable), verify the copy (file count and bytes), log the path, then call
  scripts\install\install-paks.ps1 -PakDir <set> for the real hash-verified pak copy. They refuse if Grounded is
  running, or if an earlier backup was never undone (run -Undo first, so the original paks are not overwritten in the backup).
  UE4SS must be off (dwmapi.dll absent or renamed); install-paks warns if it is present. Steam Cloud may re-sync
  saves on the next launch: test on a copied/throwaway world.
  Runs from any directory; ends "OK (exit 0)" / "FAILED (exit N)". Exit: 0 done (or dry run), 1 prerequisite refused, 2 failure.

.PARAMETER Full
  Install dist (Slice A).
.PARAMETER Undo
  Restore the original pak files.
.PARAMETER RestoreSaves
  Backup folder (the <stamp> folder) to restore Saved Games\Grounded from.
.PARAMETER DryRun
  Print the plan; change nothing.
.PARAMETER SaveDir
  Grounded saves folder (default <profile>\Saved Games\Grounded).
.PARAMETER GameDir
  Grounded install folder.
#>
[CmdletBinding()]
param(
  [switch]$Full,
  [switch]$Undo,
  [string]$RestoreSaves,
  [switch]$DryRun,
  [string]$SaveDir = (Join-Path $env:USERPROFILE 'Saved Games\Grounded'),
  [string]$GameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded'
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\lib\owner-run.ps1')
Initialize-OwnerRun 'backpack-solo'

$modes = @($Full.IsPresent, $Undo.IsPresent, [bool]$RestoreSaves) | Where-Object { $_ }
if (@($modes).Count -ne 1) { Complete-OwnerRun 1 'Pick exactly one of -Full, -Undo, -RestoreSaves <backupDir>.' }
$modeName = if ($Full) { 'Full' } elseif ($Undo) { 'Undo' } else { 'RestoreSaves' }
Write-Log "Backpack solo test: $modeName ($(if ($DryRun) { 'dry run' } else { 'execute' })). Repo: $script:RepoRoot"

$exts = 'pak', 'ucas', 'utoc'
$zzNames = 'zzGroundedQoL_P', 'zzGroundedQoL_BP_P'
$paks = Join-Path $GameDir 'Maine\Content\Paks'
$installer = Join-Path $script:RepoRoot 'scripts\install\install-paks.ps1'
$nasName = 'Clan-Synology'
try { [void][System.Net.Dns]::GetHostAddresses($nasName) } catch { $nasName = '192.168.1.115' }
if (Test-Path -LiteralPath "\\$nasName\home") {
  $backupRoot = "\\$nasName\home\Backups\Steam Game Backups\Grounded\backpack-backups"
} else {
  $backupRoot = Join-Path $script:RepoRoot '.tmp\backpack-backups'
  Write-Log "WARNING: NAS unreachable; backups go to LOCAL $backupRoot (Grounded backups should live on the NAS)."
}
Write-Log "Backup root: $backupRoot"
$psExe = (Get-Process -Id $PID).Path

function Get-Tree([string]$Dir) {
  $f = @(Get-ChildItem -LiteralPath $Dir -Recurse -File -Force -ErrorAction SilentlyContinue)
  [pscustomobject]@{ Count = $f.Count; Bytes = [long](($f | Measure-Object Length -Sum).Sum) }
}
function Copy-Verified([string]$From, [string]$To) {
  Copy-Item -LiteralPath $From -Destination $To -Recurse -Force
  $a = Get-Tree $From; $b = Get-Tree $To
  if ($a.Count -ne $b.Count -or $a.Bytes -ne $b.Bytes) { Complete-OwnerRun 2 "Copy verify failed $From -> $To ($($a.Count) files/$($a.Bytes) B vs $($b.Count)/$($b.Bytes))." }
  Write-Log "copied  $From -> $To ($($a.Count) files, $($a.Bytes) bytes, verified)"
}
function Invoke-Installer([string[]]$ExtraArgs) {
  $args2 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $installer, '-GameDir', $GameDir) + $ExtraArgs
  if ($DryRun) { $args2 += '-DryRun' }
  $rc = Invoke-Native $psExe $args2
  if ($rc -ne 0) { Complete-OwnerRun 2 "install-paks.ps1 exited $rc." }
}
function Get-LatestBackup {
  if (-not (Test-Path -LiteralPath $backupRoot)) { return $null }
  Get-ChildItem -LiteralPath $backupRoot -Directory | Sort-Object Name | Select-Object -Last 1
}

if (Get-Process -Name 'Maine-Win64-Shipping' -ErrorAction SilentlyContinue) { Complete-OwnerRun 1 'Grounded is running; close it first.' }
if (-not (Test-Path -LiteralPath $installer)) { Complete-OwnerRun 1 "Missing $installer" }

if ($RestoreSaves) {
  $src = Join-Path $RestoreSaves 'SavedGames'
  if (-not (Test-Path -LiteralPath $src)) { Complete-OwnerRun 1 "No SavedGames folder in $RestoreSaves (pass the <stamp> backup folder)." }
  $aside = "$SaveDir.pre-restore-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  if ($DryRun) {
    Write-Log "DRY RUN: would rename $SaveDir -> $aside, then copy $src -> $SaveDir (verified)."
    Complete-OwnerRun 0
  }
  if (Test-Path -LiteralPath $SaveDir) { Rename-Item -LiteralPath $SaveDir -NewName (Split-Path -Leaf $aside); Write-Log "current saves kept at $aside" }
  Copy-Verified $src $SaveDir
  Complete-OwnerRun 0
}

if ($Undo) {
  $b = Get-LatestBackup
  if (-not $b -and $DryRun) { Write-Log "DRY RUN: no backup under $backupRoot yet, so a real -Undo would refuse (nothing to undo). Run -Full first."; Complete-OwnerRun 0 }
  if (-not $b) { Complete-OwnerRun 1 "No backup under $backupRoot; nothing to undo." }
  $marker = Join-Path $b.FullName 'undone'
  if (Test-Path -LiteralPath $marker) { Complete-OwnerRun 1 "Latest backup $($b.FullName) was already undone." }
  $orig = Join-Path $b.FullName 'paks-original'
  $hadOriginals = (Test-Path -LiteralPath $orig) -and @(Get-ChildItem -LiteralPath $orig -File).Count -gt 0
  if ($hadOriginals) {
    Write-Log "Restoring original paks from $orig"
    Invoke-Installer @('-PakDir', $orig)
  } else {
    Write-Log 'No original zz paks were installed before the test; removing the test paks.'
    Invoke-Installer @('-Undo')
  }
  if (-not $DryRun) { Set-Content -LiteralPath $marker -Value (Get-Date -Format o) }
  Write-Log "Saves were NOT touched. Backup: $($b.FullName)"
  Write-Log "To restore saves (only if something looks wrong): & '$PSCommandPath' -RestoreSaves '$($b.FullName)'"
  Complete-OwnerRun 0
}

# Install mode (-Full)
$distRoot = Join-Path $script:RepoRoot 'dist'
$set = $distRoot
foreach ($n in $zzNames) { foreach ($e in $exts) {
  if (-not (Test-Path -LiteralPath (Join-Path $set "$n.$e"))) { Complete-OwnerRun 1 "Missing $set\$n.$e" }
} }
if (-not (Test-Path -LiteralPath $SaveDir)) { Complete-OwnerRun 1 "Saves folder not found: $SaveDir (pass -SaveDir)." }
$prev = Get-LatestBackup
if ($prev -and -not (Test-Path -LiteralPath (Join-Path $prev.FullName 'undone'))) {
  Complete-OwnerRun 1 "Backup $($prev.FullName) was never undone; run -Undo first so the original paks are not lost."
}

$dest = Join-Path $backupRoot (Get-Date -Format 'yyyyMMdd-HHmmss')
$have = @(Get-ChildItem -LiteralPath $paks -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^zzGroundedQoL_(BP_)?P\.(pak|ucas|utoc)$' })
if ($DryRun) {
  $t = Get-Tree $SaveDir
  Write-Log "DRY RUN: would back up $SaveDir ($($t.Count) files, $($t.Bytes) bytes) to $dest\SavedGames (verified)."
  Write-Log "DRY RUN: would copy $($have.Count) currently installed zz pak files to $dest\paks-original."
  Invoke-Installer @('-PakDir', $set)
  Write-Log 'DRY RUN: nothing changed. Next: start the game by hand (UE4SS off) and follow docs\BACKPACK-TEST.md.'
  Complete-OwnerRun 0
}
New-Item -ItemType Directory -Path $dest -Force | Out-Null
Copy-Verified $SaveDir (Join-Path $dest 'SavedGames')
if ($have.Count) {
  New-Item -ItemType Directory -Path (Join-Path $dest 'paks-original') -Force | Out-Null
  foreach ($f in $have) { Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $dest 'paks-original') }
  Write-Log "saved $($have.Count) original pak files to $dest\paks-original"
}
Write-Log "BACKUP: $dest"
Invoke-Installer @('-PakDir', $set)
Write-Log "Installed the $modeName set. Start the game by hand (UE4SS off) and follow docs\BACKPACK-TEST.md. Afterwards run -Undo."
Complete-OwnerRun 0
