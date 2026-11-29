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
