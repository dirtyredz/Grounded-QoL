<#
.SYNOPSIS
  Builds the zzDoorPost_P prototype trio (one door-frame jamb as its own buildable in a pillar slot) from stock assets.

.DESCRIPTION
  retoc to-legacy (12 stock assets) -> UAssetGUI tojson -> tools/pak/doorpost/doorpost.js patch (stock baseline asserts,
  BP_Door_Post_A + LD_Door_Post_A + TS_EXT_Door_Grass_A_Post + 4 tables + Text_enus/Text_en string ids 90001/90002 "Wooden Post" + the ICO_TS_EXT_Door_Post_A icon and its .ubulk) -> UAssetGUI fromjson -> retoc to-zen -> doorpost.js fix-arcs (stock arc From values, re-pack) -> retoc verify ->
  read-back (to-legacy + tojson of the built container) -> doorpost.js verify (JSON, text, icon, Zen import-map and Zen arc asserts).
  Only after every check passes is the trio copied to <repo>\dist with zzDoorPost_P.build.txt (Steam build id, tool
  versions, git revision, SHA256 of the stock index and of the trio). Work dir: <repo>\.tmp\doorpost-build.
  Also lists every other installed or built container that overrides one of the ten packages (e.g. FreeSlope).
  Never installs anything and never launches the game. Runs at BelowNormal priority.
  Runs from any directory; ends "OK (exit 0) log: ..." or "FAILED (exit N) log: ...".
  Exit codes: 0 done (or dry run completed), 1 prerequisite missing, 2 a build or verify step failed.

.PARAMETER DryRun
  Check prerequisites, list overlapping containers and print the plan; build nothing.
.PARAMETER ToolsDir
  Folder holding retoc.exe and UAssetGUI.exe (default C:\Tools\grounded).
.PARAMETER GameDir
  Stock-only game folder to build from (must hold no zz*/Hauling* container).
.PARAMETER InstalledGameDir
  The real game folder, read only to list installed containers that overlap (default: the Steam install).
.PARAMETER SteamBuildId
  Steam build id of the stock files; default read from appmanifest_962130.acf next to GameDir, else next to InstalledGameDir.
#>
[CmdletBinding()]
param(
  [switch]$DryRun,
  [string]$ToolsDir = 'C:\Tools\grounded',
  [string]$GameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded',
  [string]$InstalledGameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded',
  [string]$SteamBuildId = ''
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\lib\owner-run.ps1')
Initialize-OwnerRun 'build-doorpost'
(Get-Process -Id $PID).PriorityClass = 'BelowNormal'   # children (retoc, UAssetGUI, node) inherit it
$mode = if ($DryRun) { 'dry run' } else { 'execute' }
Write-Log "Build zzDoorPost_P ($mode). Repo: $script:RepoRoot"

$PakName = 'zzDoorPost_P'
$retoc = Join-Path $ToolsDir 'retoc.exe'
$uag = Join-Path $ToolsDir 'UAssetGUI.exe'
$paks = Join-Path $GameDir 'Maine\Content\Paks'
$stockUtoc = Join-Path $paks 'pakchunk0-WindowsNoEditor.utoc'
$tool = Join-Path $script:RepoRoot 'tools\pak\doorpost\doorpost.js'
$node = Find-Tool 'node'
foreach ($need in @($retoc, $uag, $stockUtoc, (Join-Path $paks 'global.utoc'), $tool)) {
  if (-not (Test-Path -LiteralPath $need)) { Complete-OwnerRun 1 "Missing: $need" }
}
if (-not $node) { Complete-OwnerRun 1 'node was not found on PATH.' }

if (-not $SteamBuildId) {
  foreach ($g in $GameDir, $InstalledGameDir) {
    $manifest = Join-Path (Split-Path (Split-Path $g)) 'appmanifest_962130.acf'
    if (Test-Path -LiteralPath $manifest) {
      $m = Select-String -LiteralPath $manifest -Pattern '"buildid"\s+"(\d+)"' | Select-Object -First 1
      if ($m) { $SteamBuildId = $m.Matches[0].Groups[1].Value; Write-Log "Steam build id from $manifest"; break }
    }
  }
}
if (-not $SteamBuildId) { Complete-OwnerRun 1 'Steam build id unknown: pass -SteamBuildId.' }
Write-Log "Steam build id: $SteamBuildId"
Write-Log "retoc: $retoc ($((& $retoc --version) -join ' '))"
Write-Log "UAssetGUI: $uag ($((Get-Item -LiteralPath $uag).VersionInfo.FileVersion))"
Write-Log "node: $node ($(& $node --version))"
Write-Log "Stock Paks: $paks"
$overrides = @(Get-ChildItem -LiteralPath $paks -Filter '*.utoc' | Where-Object { $_.Name -match '^(zz|Hauling)' } | ForEach-Object { $_.Name })
if ($overrides.Count) { Complete-OwnerRun 1 "Stock Paks holds override paks ($($overrides -join ', ')): build with -GameDir pointing at a stock-only copy (docs/GOTCHAS.md)." }

$outputs = @(& $node $tool outputs)
if ($LASTEXITCODE -ne 0 -or $outputs.Count -ne 10) { Complete-OwnerRun 1 'doorpost.js outputs failed.' }
$assets = @(& $node $tool assets)
if ($LASTEXITCODE -ne 0 -or $assets.Count -ne 12) { Complete-OwnerRun 1 'doorpost.js assets failed.' }

# S1 inventory: other containers (installed, or built in dist) that write one of our ten packages
$ourPaths = $outputs | ForEach-Object { '/Maine/Content/' + ($_ -split '\|')[1] + '.uasset' }
$candidates = @()
$instPaks = Join-Path $InstalledGameDir 'Maine\Content\Paks'
if (Test-Path -LiteralPath $instPaks) { $candidates += Get-ChildItem -LiteralPath $instPaks -Filter '*.utoc' }
$distDir = Join-Path $script:RepoRoot 'dist'
if (Test-Path -LiteralPath $distDir) { $candidates += Get-ChildItem -LiteralPath $distDir -Filter '*.utoc' }
foreach ($u in $candidates) {
  if ($u.Name -match '^(global|pakchunk\d+-WindowsNoEditor|zzDoorPost_P)\.utoc$') { continue }
  $hits = @(& $retoc list --path $u.FullName | Where-Object { $l = $_; @($ourPaths | Where-Object { $l.EndsWith($_) }).Count })
  if ($hits.Count) { Write-Log "WARN overlap: $($u.FullName) also writes $(($hits | ForEach-Object { ($_ -split '/')[-1] }) -join ', ') (do not install both; a combined build is needed)" }
  else { Write-Log "inventory: $($u.FullName): no overlap" }
}

$work = Join-Path $script:RepoRoot '.tmp\doorpost-build'
if ($DryRun) {
  Write-Log "DRY RUN: would extract $($assets.Count) stock assets, write $($outputs.Count) packages into $work, to-zen, verify and read back, then publish $distDir\$PakName.{pak,ucas,utoc}."
  Complete-OwnerRun 0
}

function Invoke-Uag([string[]]$Arguments) {
  Write-Log "> UAssetGUI $($Arguments -join ' ')"
  $p = Start-Process -FilePath $uag -ArgumentList $Arguments -Wait -PassThru -NoNewWindow
  return [int]$p.ExitCode
}
function Step([string]$What, [int]$Code) {
  if ($Code -ne 0) { Complete-OwnerRun 2 "$What failed (exit $Code)." }
}
function Dump-Json([string]$LegacyRoot, [string]$JsonDir, [string[]]$Rel) {
  New-Item -ItemType Directory -Force $JsonDir | Out-Null
  foreach ($a in $Rel) {
    $name = Split-Path $a -Leaf
    $ua = Join-Path $LegacyRoot ("Maine\Content\" + ($a -replace '/', '\') + '.uasset')
    if (-not (Test-Path -LiteralPath $ua)) { Complete-OwnerRun 2 "Not extracted: $ua" }
    Step "tojson $name" (Invoke-Uag @('tojson', $ua, (Join-Path $JsonDir "$name.json"), 'VER_UE4_27'))
    $ub = $ua -replace '\.uasset$', '.ubulk'   # a texture's mip 0 (icon pixels) lives beside its .uasset
    if (Test-Path -LiteralPath $ub) { Copy-Item -LiteralPath $ub -Destination $JsonDir -Force }
  }
}

if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
$extract = Join-Path $work 'stock-legacy'
$stockJson = Join-Path $work 'stock-json'
$patched = Join-Path $work 'json-patched'
$pack = Join-Path $work 'pack'
$zen = Join-Path $work 'zen'
New-Item -ItemType Directory -Force $extract, $pack, $zen | Out-Null

foreach ($a in $assets) {
  Step "to-legacy $a" (Invoke-Native $retoc @('to-legacy', '--version', 'UE4_27', '--no-shaders', '--no-script-objects', '-f', (Split-Path $a -Leaf), $paks, $extract) $work)
}
Dump-Json $extract $stockJson $assets
Step 'patch (stock baseline asserts + edits)' (Invoke-Native $node @($tool, 'patch', $stockJson, $patched) $work)

$outRel = $outputs | ForEach-Object { ($_ -split '\|')[1] }
foreach ($o in $outputs) {
  $leaf, $rel = $o -split '\|'
  $dest = Join-Path $pack ("Maine\Content\" + ($rel -replace '/', '\') + '.uasset')
  New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
  Step "fromjson $leaf" (Invoke-Uag @('fromjson', (Join-Path $patched "$leaf.json"), $dest))
  if (-not (Test-Path -LiteralPath ($dest -replace '\.uasset$', '.uexp'))) { Complete-OwnerRun 2 "fromjson produced no .uexp for $leaf" }
  $bulk = Join-Path $patched "$leaf.ubulk"
  if (Test-Path -LiteralPath $bulk) { Copy-Item -LiteralPath $bulk -Destination ($dest -replace '\.uasset$', '.ubulk') -Force }
}
$utoc = Join-Path $zen "$PakName.utoc"
Step 'to-zen' (Invoke-Native $retoc @('to-zen', '--version', 'UE4_27', $pack, $utoc) $work)
Step 'fix-arcs (reset to-zen From=-1 arcs to stock, re-pack)' (Invoke-Native $node @($tool, 'fix-arcs', '--retoc', $retoc, '--stock-utoc', $stockUtoc, '--built-utoc', $utoc, '--work', (Join-Path $work 'chunks')) $work)
Step 'retoc verify' (Invoke-Native $retoc @('verify', $utoc) $work)

Write-Log 'Read-back: to-legacy + tojson on the built container'
$rbIn = Join-Path $work 'readback-in'
$rbLegacy = Join-Path $work 'readback-legacy'
$rbJson = Join-Path $work 'readback-json'
New-Item -ItemType Directory -Force $rbIn, $rbLegacy | Out-Null
foreach ($ext in 'pak', 'ucas', 'utoc') { Copy-Item -LiteralPath (Join-Path $zen "$PakName.$ext") $rbIn }
foreach ($ext in 'ucas', 'utoc') { Copy-Item -LiteralPath (Join-Path $paks "global.$ext") $rbIn }
Step 'read-back to-legacy' (Invoke-Native $retoc @('to-legacy', '--version', 'UE4_27', '--no-shaders', '--no-script-objects', $rbIn, $rbLegacy) $work)
Dump-Json $rbLegacy $rbJson $outRel
$rc = Invoke-Native $node @($tool, 'verify', $stockJson, $rbJson, '--retoc', $retoc, '--stock-utoc', $stockUtoc, '--built-utoc', $utoc, '--work', (Join-Path $work 'chunks'), '--preview', (Join-Path $work 'icon-preview.png')) $work
if ($rc -ne 0) { Complete-OwnerRun 2 'Read-back verification failed (see ERROR above); outputs kept in the work dir, dist untouched.' }

New-Item -ItemType Directory -Force $distDir | Out-Null
$lines = @("Steam build id: $SteamBuildId", "Built: $(Get-Date -Format s)", "Git: $((& git -C $script:RepoRoot rev-parse HEAD) 2>$null)",
  "Tools: retoc $((& $retoc --version) -join ' '); UAssetGUI $((Get-Item -LiteralPath $uag).VersionInfo.FileVersion); node $(& $node --version)",
  "Stock index SHA256: pakchunk0-WindowsNoEditor.utoc $((Get-FileHash -LiteralPath $stockUtoc -Algorithm SHA256).Hash)",
  "Packages: $($outRel -join ', ')", 'SHA256:')
foreach ($ext in 'pak', 'ucas', 'utoc') {
  $f = Join-Path $distDir "$PakName.$ext"
  Copy-Item -LiteralPath (Join-Path $zen "$PakName.$ext") $f -Force
  $item = Get-Item -LiteralPath $f
  $lines += ('{0}  {1}  {2} bytes' -f (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash, $item.Name, $item.Length)
}
Set-Content -LiteralPath (Join-Path $distDir "$PakName.build.txt") -Value $lines -Encoding UTF8
$lines | ForEach-Object { Write-Log $_ }
Write-Log "Verified trio published: $distDir\$PakName.{pak,ucas,utoc} (to-zen output is not deterministic: test and ship these exact files)."
Complete-OwnerRun 0
