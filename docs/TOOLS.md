# TOOLS - the pak toolchain

Binaries are **never committed** (`.gitignore` blocks `*.exe`, `*.dll`, `*.zip`, `tools/bin/`).
Put them in `C:\Tools\grounded\` or `tools/bin/` in this checkout (ignored). The build script takes the tool
folder as `-ToolsDir` (default `C:\Tools\grounded`) and expects `retoc.exe` and `UAssetGUI.exe` in it.

| Tool | Version used | Source | Verify |
|---|---|---|---|
| retoc | v0.1.5 | https://github.com/trumank/retoc/releases (asset `retoc_cli-x86_64-pc-windows-msvc.zip`) | zip sha256 `cc036b06ad3bdcf7003690b00d82719980c374e48a95bf0654f9959148d263aa` |
| UAssetGUI | v1.1.0 | https://github.com/atenfyr/UAssetGUI/releases (`UAssetGUI.exe`) | needs the .NET 8 runtime |
| Node | 22.x | https://nodejs.org | runs `tools/pak/*.js` (stdlib only; the crosshair pak needs retoc but not UAssetGUI) |

Fetch (PowerShell, from anywhere):

```powershell
$d = 'C:\Tools\grounded'; New-Item -ItemType Directory -Force $d | Out-Null
gh release download v0.1.5 -R trumank/retoc -p 'retoc_cli-x86_64-pc-windows-msvc.zip' -D $d
(Get-FileHash "$d\retoc_cli-x86_64-pc-windows-msvc.zip" -Algorithm SHA256).Hash   # compare with the table
Expand-Archive "$d\retoc_cli-x86_64-pc-windows-msvc.zip" $d -Force
gh release download v1.1.0 -R atenfyr/UAssetGUI -p 'UAssetGUI.exe' -D $d
```

Not used: FModel (browse assets), UEcastoc / Grounded Mod Manager as repack alternatives; no `.usmap` is
needed (see [GOTCHAS.md](GOTCHAS.md)).

## DoorPost tools (`tools/pak/doorpost/`, Node stdlib only)

Driven by `scripts/pak/build-doorpost.ps1` (needs retoc and UAssetGUI like the main build). Flags: `-DryRun`, `-ToolsDir` (default `C:\Tools\grounded`), `-GameDir` (default the Steam install; **must be a stock-only Paks mirror**: hardlinks of `pakchunk0-WindowsNoEditor.*` and `global.*` under `Maine\Content\Paks`, no zz*/Hauling* container, or the stock baseline asserts fail), `-InstalledGameDir` (where the Steam build id is read), `-SteamBuildId` (override when it cannot be read).

| File | Commands / role |
|---|---|
| `doorpost.js` | `outputs`, `assets` (lists), `patch` (stock baseline asserts, then the JSON edits: post BP, post LD, post mesh, 4 table rows), `fix-arcs` (after to-zen: reset each external arc `From=-1` to the stock value and re-pack), `verify` (read-back JSON, text, icon, Zen import-map and arc asserts) |
| `text-icon.js` | the two string-table entries (ids 90001/90002 in `Text_enus` and `Text_en`) and the `ICO_TS_EXT_Door_Post_A` Texture2D package (clone, mips, `.ubulk`, asserts) |
| `icon-art.js` | icon pixels (crop/scale of the stock icon), DXT5 encoder, preview PNG |
| `jsonutil.js` | shared assert and lookup helpers |

The output trio is `dist\zzDoorPost_P.*` plus `zzDoorPost_P.build.txt` (SHA256s). The `Git:` line in that file is HEAD at build time; a trio built from an uncommitted tree names the previous commit.