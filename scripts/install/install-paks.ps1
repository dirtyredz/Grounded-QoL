<#
.SYNOPSIS
  Installs (or removes) the Grounded QoL paks: zzGroundedQoL_P and zzGroundedQoL_BP_P (or, with -Crosshair, -FreePlace
  and/or -FreeSlope, only those optional paks).

.DESCRIPTION
  Copies both pak trios ({pak,ucas,utoc} each) from -PakDir into <GameDir>\Maine\Content\Paks and verifies every
  copy by SHA256. -Undo deletes exactly those six files from Paks and nothing else.
  Refuses if Grounded is running, if a pak file is missing from -PakDir, or if the installed Steam build id differs
  from -ExpectedBuild (the paks are whole-asset overrides built from one game build; pass -IgnoreBuild to skip the
  check, at your own risk). Warns about other installed paks that may conflict (Hauling*, other player-blueprint
  overrides). Does not touch UE4SS or any other mod: if you use UE4SS mods that set the same values, disable them.
  Optional per-PC pak: -Crosshair installs (or with -Undo removes) only zzGroundedQoL_Crosshair_P, the white triangle
  reticle (client-side cosmetic; each PC chooses). The main set is neither installed nor touched with it, and the
  main install never includes it. Same checks as the main install (game not running, files present, hash-verified
  copy, build id).
  Optional experimental pak: -FreePlace installs (or with -Undo removes) only zzGroundedQoL_FreePlace_P, which loosens
  terrain-penetration limits for buildables. Same checks and the same separation from the main set as -Crosshair; it is
  the on/off switch for testing (game closed). It may be combined with -Crosshair. The pak files are provided separately.
  Optional experimental pak: -FreeSlope installs (or with -Undo removes) only zzGroundedQoL_FreeSlope_P, which raises
  MaxSlope from 20 to 360 in 7 building tables so pieces can be placed on steep ground. Same checks and separation as
  -FreePlace; may be combined with -Crosshair / -FreePlace. Install it on every PC in a multiplayer session (the host
  probably re-checks placement). Ladder ground-snap is native and not possible pak-only. Pak files provided separately.
  Optional per-PC tweak, separate from the paks: -NoDepthOfField adds r.DepthOfFieldQuality=0 and
  r.DefaultFeature.MotionBlur=0 under [/script/engine.renderersettings] in the per-user Engine.ini (the in-game
  setting has no Off). It needs no pak files and no game folder; it makes Engine.ini.bak-nodof first, is
  idempotent, and -Undo with it removes exactly the lines it added (marker comments bracket them). It refuses if
  Grounded is running, or if the file already sets either key (merge by hand). Nothing else in Engine.ini or any
  other settings file is touched.
  Runs from any directory. Log: %TEMP%\grounded-qol-install.log (overwritten each run). Ends "OK (exit 0) log: <path>" or
  "FAILED (exit N) log: <path>". Exit codes: 0 done (or dry run completed), 1 prerequisite refused, 2 failure.

.PARAMETER PakDir
  Folder holding the six pak files (default: ..\..\dist relative to this script when it exists, else this script's folder).
.PARAMETER GameDir
  Grounded install folder (default: the standard Steam location).
.PARAMETER ExpectedBuild
  Steam build id the paks were built from (default 18247588).
.PARAMETER IgnoreBuild
  Skip the build id check.
.PARAMETER NoDepthOfField
  Apply (or with -Undo, remove) the Engine.ini depth of field and motion blur lines instead of installing paks.
.PARAMETER EngineIni
  Engine.ini to edit with -NoDepthOfField (default %LOCALAPPDATA%\Maine\Saved\Config\WindowsNoEditor\Engine.ini).
.PARAMETER Crosshair
  Install (or with -Undo, remove) only the optional crosshair pak zzGroundedQoL_Crosshair_P (build it with scripts\pak\build-crosshair.ps1).
.PARAMETER FreePlace
  Install (or with -Undo, remove) only the optional experimental free placement pak zzGroundedQoL_FreePlace_P.
.PARAMETER FreeSlope
  Install (or with -Undo, remove) only the optional experimental free slope pak zzGroundedQoL_FreeSlope_P (MaxSlope 20 -> 360).
.PARAMETER Undo
  Remove the paks (or, with -NoDepthOfField, the Engine.ini lines) instead of installing.
.PARAMETER DryRun
  Print the plan; change nothing.
#>
[CmdletBinding()]
param(
    [string]$PakDir,
    [string]$GameDir = 'C:\Program Files (x86)\Steam\steamapps\common\Grounded',
    [string]$ExpectedBuild = '18247588',
    [switch]$IgnoreBuild,
    [switch]$NoDepthOfField,
    [switch]$Crosshair,
    [switch]$FreePlace,
    [switch]$FreeSlope,
    [string]$EngineIni = (Join-Path $env:LOCALAPPDATA 'Maine\Saved\Config\WindowsNoEditor\Engine.ini'),
    [switch]$Undo,
    [switch]$DryRun
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$log = Join-Path $env:TEMP 'grounded-qol-install.log'
Set-Content -LiteralPath $log -Value '' -Encoding UTF8   # one fixed log, overwritten each run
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
    if ($Crosshair -and $NoDepthOfField) { Finish 1 '-Crosshair and -NoDepthOfField are separate; run them one at a time.' }
    if ($FreePlace -and $NoDepthOfField) { Finish 1 '-FreePlace and -NoDepthOfField are separate; run them one at a time.' }
    if ($FreeSlope -and $NoDepthOfField) { Finish 1 '-FreeSlope and -NoDepthOfField are separate; run them one at a time.' }
    if ($Crosshair -or $FreePlace -or $FreeSlope) {
        $pakNames = @()
        if ($Crosshair) { $pakNames += 'zzGroundedQoL_Crosshair_P' }
        if ($FreePlace) { $pakNames += 'zzGroundedQoL_FreePlace_P' }
        if ($FreeSlope) { $pakNames += 'zzGroundedQoL_FreeSlope_P' }
    }
    $mode = if ($Undo) { 'undo' } elseif ($DryRun) { 'dry run' } else { 'install' }
    Say "Grounded QoL $(if ($NoDepthOfField) { 'no depth of field' } elseif ($Crosshair -or $FreePlace -or $FreeSlope) { ($pakNames -join ' + ') } else { 'paks' }) ($mode)"

    if ($NoDepthOfField) {
        $begin = '; GroundedQoL NoDepthOfField begin'
        $end = '; GroundedQoL NoDepthOfField end'
        $section = '[/script/engine.renderersettings]'
        $keys = 'r.DepthOfFieldQuality=0', 'r.DefaultFeature.MotionBlur=0'
        if (-not (Test-Path -LiteralPath $EngineIni)) { Finish 1 "Engine.ini not found: $EngineIni (pass -EngineIni)" }
        if (Get-Process -Name 'Maine*' -ErrorAction SilentlyContinue) { Finish 1 'Grounded is running; close it first.' }
        $bytes = [IO.File]::ReadAllBytes($EngineIni)
        $skip = if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { 3 } else { 0 }
        $text = (New-Object Text.UTF8Encoding($false)).GetString($bytes, $skip, $bytes.Length - $skip)
        $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
        $eb = [regex]::Escape($begin); $ee = [regex]::Escape($end)
        if ($Undo) {
            if (-not $text.Contains($begin)) { Finish 0 "Nothing to remove: no GroundedQoL block in $EngineIni" }
            $new = [regex]::Replace($text, "(?m)^$eb[^\r\n]*\r?\n(?:(?!$ee)[^\r\n]*\r?\n)*$ee[^\r\n]*(\r?\n|\z)", '')
        } else {
            if ($text.Contains($begin)) { Finish 0 "Already applied: $EngineIni" }
            $sec = [regex]::Match($text, '(?mi)^[ \t]*' + [regex]::Escape($section) + '[ \t]*(?=\r?$)')
            if ($sec.Success) {
                $after = $sec.Index + $sec.Length
                $rest = $text.Substring($after)
                $next = [regex]::Match($rest, '(?m)^\[')
                $body = if ($next.Success) { $rest.Substring(0, $next.Index) } else { $rest }
                foreach ($k in $keys) {
                    $name = $k.Split('=')[0]
                    if ($body -match ('(?mi)^\s*' + [regex]::Escape($name) + '\s*=')) { Finish 1 "$name is already set under $section; merge by hand." }
                }
                $new = $text.Substring(0, $after) + $nl + $begin + $nl + ($keys -join $nl) + $nl + $end + $rest
            } else {
                $new = $text + $(if ($text.Length -eq 0 -or $text.EndsWith("`n")) { '' } else { $nl }) + $begin + $nl + $section + $nl + ($keys -join $nl) + $nl + $end + $nl
            }
        }
        if ($DryRun) {
            Say "DRY RUN: would $(if ($Undo) { 'remove' } else { 'add' }) the GroundedQoL NoDepthOfField block in $EngineIni"
            Finish 0 'Dry run: nothing changed.'
        }
        $bak = "$EngineIni.bak-nodof"
        if (-not (Test-Path -LiteralPath $bak)) { Copy-Item -LiteralPath $EngineIni -Destination $bak; Say "backup  $bak" }
        $out = (New-Object Text.UTF8Encoding($false)).GetBytes($new)
        if ($skip) { $out = [byte[]](0xEF, 0xBB, 0xBF) + $out }
        [IO.File]::WriteAllBytes($EngineIni, $out)
        Finish 0 "$(if ($Undo) { 'Removed from' } else { 'Applied to' }) $EngineIni"
    }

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
        if (-not (Test-Path -LiteralPath (Join-Path $PakDir "$n.$e"))) { Finish 1 "Missing $n.$e in $PakDir (build it with scripts\pak\$(if ($FreePlace -or $FreeSlope) { 'the separately provided free placement / free slope files' } elseif ($Crosshair) { 'build-crosshair.ps1' } else { 'build-groundedqol.ps1' }))." }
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
