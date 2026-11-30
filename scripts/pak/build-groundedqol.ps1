<#
.SYNOPSIS
  Builds the final zzGroundedQoL pak set from the installed game's assets: zzGroundedQoL_P (4 storage BPs + GlobalItemData +
  GlobalBuildingData, via retoc to-zen) and zzGroundedQoL_BP_P (stock chunks of the player BP, death pack and
  backpack UI with hauling, radii and the 50-slot backpack patched in place, via tools/pak/transplant-bp.js).

.DESCRIPTION
  retoc to-legacy (5 assets) -> UAssetGUI tojson -> baseline check of the stock values ->
  tools/pak/patch-qol.js -> UAssetGUI fromjson -> retoc to-zen -> transplant-bp.js -> read-back of the built pak.
  Work dir: <repo>\.tmp\qol-build. Output: <repo>\dist\zzGroundedQoL_P.{pak,ucas,utoc} and
  zzGroundedQoL_BP_P.{pak,ucas,utoc} plus zzGroundedQoL_P.build.txt (Steam build id). All git-ignored.
  Never installs to the game. The Paks folder must hold no zz*/Hauling* container: an installed override makes
  retoc extract patched assets instead of stock, so build with -GameDir pointing at a stock-only copy then.
  Runs from any directory; ends "OK (exit 0) log: ..." or "FAILED (exit N) log: ...".
  Exit codes: 0 done (or dry run completed), 1 prerequisite missing, 2 a build step failed.

.PARAMETER DryRun
  Check prerequisites and print the plan; build nothing.
.PARAMETER ToolsDir
  Folder holding retoc.exe and UAssetGUI.exe (default C:\Tools\grounded).
.PARAMETER GameDir
  Grounded install folder.
#>
[CmdletBinding()]
param(
  [switch]$DryRun,
  [string]$ToolsDir = 'C:\Tools\grounded',
  [string]$GameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded'
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\lib\owner-run.ps1')
Initialize-OwnerRun 'build-groundedqol'
$mode = if ($DryRun) { 'dry run' } else { 'execute' }
Write-Log "Build zzGroundedQoL ($mode). Repo: $script:RepoRoot"

$PakName = 'zzGroundedQoL_P'
$BpName = 'zzGroundedQoL_BP_P'
$retoc = Join-Path $ToolsDir 'retoc.exe'
$uag = Join-Path $ToolsDir 'UAssetGUI.exe'
$paks = Join-Path $GameDir 'Maine\Content\Paks'
$patcher = Join-Path $script:RepoRoot 'tools\pak\patch-qol.js'
$transplant = Join-Path $script:RepoRoot 'tools\pak\transplant-bp.js'
$node = Find-Tool 'node'
$manifest = Join-Path (Split-Path (Split-Path $GameDir)) 'appmanifest_962130.acf'

foreach ($need in @($retoc, $uag, $paks, $patcher, $transplant)) {
  if (-not (Test-Path -LiteralPath $need)) { Complete-OwnerRun 1 "Missing: $need" }
}
if (-not $node) { Complete-OwnerRun 1 'node was not found on PATH.' }
$buildId = 'unknown'
if (Test-Path -LiteralPath $manifest) {
  $m = Select-String -LiteralPath $manifest -Pattern '"buildid"\s+"(\d+)"' | Select-Object -First 1
  if ($m) { $buildId = $m.Matches[0].Groups[1].Value }
}
Write-Log "Steam build id: $buildId"
Write-Log "retoc: $retoc"
Write-Log "UAssetGUI: $uag"
Write-Log "Paks: $paks"
$overrides = @(Get-ChildItem -LiteralPath $paks -Filter '*.utoc' | Where-Object { $_.Name -match '^(zz|Hauling)' } | ForEach-Object { $_.Name })
if ($overrides.Count) {
  Complete-OwnerRun 1 "Paks holds override paks ($($overrides -join ', ')): retoc would extract patched assets, not stock. Build with -GameDir pointing at a stock-only copy (docs/GOTCHAS.md)."
}

$assets = @(& $node $patcher assets)
if ($LASTEXITCODE -ne 0 -or $assets.Count -eq 0) { Complete-OwnerRun 1 'patch-qol.js assets failed.' }
Write-Log "Assets ($($assets.Count)): $($assets -join ', ')"

$work = Join-Path $script:RepoRoot '.tmp\qol-build'
$dist = Join-Path $script:RepoRoot 'dist'
if ($DryRun) {
  Write-Log "DRY RUN: would extract, patch and repack into $work, write $dist\$PakName.* and $dist\$BpName.*, then read back."
  Complete-OwnerRun 0
}

# UAssetGUI is a GUI-subsystem exe: run it through Start-Process so we wait for it and get its exit code.
function Invoke-Uag([string[]]$Arguments) {
  Write-Log "> UAssetGUI $($Arguments -join ' ')"
  $p = Start-Process -FilePath $uag -ArgumentList $Arguments -Wait -PassThru -NoNewWindow
  return [int]$p.ExitCode
}
function Step([string]$What, [int]$Code) {
  if ($Code -ne 0) { Complete-OwnerRun 2 "$What failed (exit $Code)." }
}
function Dump-Json([string]$LegacyRoot, [string]$JsonDir) {
  New-Item -ItemType Directory -Force $JsonDir | Out-Null
  foreach ($a in $assets) {
    $name = Split-Path $a -Leaf
    $ua = Join-Path $LegacyRoot ("Maine\Content\" + ($a -replace '/', '\') + '.uasset')
    if (-not (Test-Path -LiteralPath $ua)) { Complete-OwnerRun 2 "Not extracted: $ua" }
    Step "tojson $name" (Invoke-Uag @('tojson', $ua, (Join-Path $JsonDir "$name.json"), 'VER_UE4_27'))
  }
}

if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
$extract = Join-Path $work 'extract'
$jsonDir = Join-Path $work 'json'
$patched = Join-Path $work 'json-patched'
$pack = Join-Path $work 'pack'
New-Item -ItemType Directory -Force $extract, $pack, $dist | Out-Null

foreach ($a in $assets) {
  Step "to-legacy $a" (Invoke-Native $retoc @('to-legacy', '--version', 'UE4_27', '--no-shaders', '--no-script-objects', '-f', (Split-Path $a -Leaf), $paks, $extract) $work)
}
Dump-Json $extract $jsonDir

Write-Log 'Baseline: stock values on the unpatched extraction'
if ((Invoke-Native $node @($patcher, 'baseline', $jsonDir) $work) -ne 0) {
  Complete-OwnerRun 2 'Baseline check failed: the extracted values are not stock. Either the game was patched (update the table) or an installed zz*/Hauling* pak overrides these assets (build against a stock-only -GameDir).'
}
Step 'patch' (Invoke-Native $node @($patcher, 'patch', $jsonDir, $patched) $work)

foreach ($a in $assets) {
  $name = Split-Path $a -Leaf
  $dest = Join-Path $pack ("Maine\Content\" + ($a -replace '/', '\') + '.uasset')
  New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
  Step "fromjson $name" (Invoke-Uag @('fromjson', (Join-Path $patched "$name.json"), $dest))
  if (-not (Test-Path -LiteralPath ($dest -replace '\.uasset$', '.uexp'))) { Complete-OwnerRun 2 "fromjson produced no .uexp for $name" }
}

$utoc = Join-Path $dist "$PakName.utoc"
Get-ChildItem -LiteralPath $dist -Filter "$PakName.*" -ErrorAction SilentlyContinue | Remove-Item -Force
Step 'to-zen' (Invoke-Native $retoc @('to-zen', '--version', 'UE4_27', $pack, $utoc) $work)
# BP_SurvivalPlayerCharacter and the widgets cannot go through to-zen (corrupt import map, split bundles); patch the
# stock chunks instead. transplant-bp.js verifies itself (retoc verify, readback, only the table's edits differ from stock).
Step 'transplant BP' (Invoke-Native $node @($transplant, '--out', $dist, '--name', $BpName, '--paks', $paks, '--retoc', $retoc) $work)
foreach ($n in $PakName, $BpName) {
  foreach ($ext in 'pak', 'ucas', 'utoc') {
    $f = Join-Path $dist "$n.$ext"
    if (-not (Test-Path -LiteralPath $f)) { Complete-OwnerRun 2 "Missing output $f" }
    Write-Log ("Built {0} ({1:N0} bytes)" -f $f, (Get-Item -LiteralPath $f).Length)
  }
}
Set-Content -LiteralPath (Join-Path $dist "$PakName.build.txt") -Value "Steam build id: $buildId`nBuilt: $(Get-Date -Format s)" -Encoding UTF8

Write-Log 'Read-back: to-legacy + tojson on the built pak'
$rbIn = Join-Path $work 'readback-in'
$rbLegacy = Join-Path $work 'readback-legacy'
$rbJson = Join-Path $work 'readback-json'
New-Item -ItemType Directory -Force $rbIn, $rbLegacy | Out-Null
foreach ($ext in 'pak', 'ucas', 'utoc') { Copy-Item -LiteralPath (Join-Path $dist "$PakName.$ext") $rbIn }
# retoc needs the game's global container to resolve a container (GOTCHAS: retoc input is the Paks dir).
foreach ($ext in 'ucas', 'utoc') { Copy-Item -LiteralPath (Join-Path $paks "global.$ext") $rbIn }
Step 'read-back to-legacy' (Invoke-Native $retoc @('to-legacy', '--version', 'UE4_27', '--no-shaders', '--no-script-objects', $rbIn, $rbLegacy) $work)
Dump-Json $rbLegacy $rbJson
$rc = Invoke-Native $node @($patcher, 'verify', $rbJson) $work
if ($rc -ne 0) { Complete-OwnerRun 2 'Read-back verification failed (see FAIL lines above).' }

Write-Log "Paks built from Steam build $buildId and verified: $dist\$PakName.*, $dist\$BpName.*"
Complete-OwnerRun 0
