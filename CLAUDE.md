# CLAUDE.md - working in Grounded QoL

How to work in this repo. Orientation lives in the doc set; read those, do not duplicate them here.

- **[README.md](README.md)** - what the mod does, install and uninstall.
- **[STRUCTURE.md](STRUCTURE.md)** - where things live.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** - how a Grounded pak is built (extract, patch, repack, transplant).
- **[docs/TOOLS.md](docs/TOOLS.md)** - retoc, UAssetGUI and Node: versions and how to fetch them.
- **[docs/TESTING.md](docs/TESTING.md)** - the in-game check list and the solo smoke test.
- **[docs/DECISIONS.md](docs/DECISIONS.md) / [FEATURES.md](docs/FEATURES.md) /
  [ROADMAP.md](docs/ROADMAP.md) / work items (`dk list`) / [GOTCHAS.md](docs/GOTCHAS.md)**

## Build and test

```powershell
powershell -File scripts\pak\build-groundedqol.ps1 -DryRun          # check prerequisites, build nothing
powershell -File scripts\pak\build-groundedqol.ps1 -GameDir <stock-only game folder>   # builds into dist\
powershell -File scripts\install\install-paks.ps1 -DryRun            # installer plan
powershell -File scripts\test\solo-test.ps1 -DryRun                  # solo smoke test plan
```

There is no unit-test suite: the build script reads the built pak back and verifies every patched value, and
the transplant tool verifies its own output (`retoc verify`, read-back, byte diff against stock). Behaviour in
game is checked by hand per [docs/TESTING.md](docs/TESTING.md).

## Conventions

- Scripts are PowerShell 5.1, ASCII, and run from any directory: they resolve paths from their own location,
  log under `.tmp/owner-runs/` (the installer logs to `%TEMP%`), and end `OK (exit 0)` or `FAILED (exit N)`.
  `-DryRun` changes nothing.
- There are two patch tables: `tools/pak/patch-qol.js` and the `ASSETS` table in `tools/pak/transplant-bp.js`; both are fed by `tools/pak/qol-values.json`. Change
  values there, never by hand-editing a pak.
- **Never commit** game assets, extracted or dumped data, built paks (`dist/`), tool binaries or logs. The
  `.gitignore` enforces it; keep it that way.
- Pak names start with `zz` so they load after base content; `_P` marks a patch container. The container id
  depends on the pak name: renaming means rebuilding.
- Test with UE4SS disabled, or script mods that set the same values mask the result.

## Structure-review gate

The repo is gated (pre-push hook). Edit freely; the review fires once at push on the accumulated change.
