# STRUCTURE - Grounded QoL

<!-- Last layout refresh: 2026-11-30 -->

Standalone public repo for the Grounded QoL pak mod. It holds the build and install scripts, the patch
tooling and the living docs. No game assets, built paks or tool binaries are ever tracked.

## Layout

- `./` - README, LICENSE, CHANGELOG, RELEASING, agent instructions (`CLAUDE.md`, `AGENTS.md`), editor/git config and `docket.json`.
- `docs/` - architecture, decisions, features, gotchas, roadmap, testing, the backpack and door-post owner checklists (`BACKPACK-TEST.md`, `DOORPOST-TEST.md`) and toolchain (`TOOLS.md`).
- `docs/items/` - Docket work items; change through `dk` only.
- `scripts/pak/` - `build-groundedqol.ps1`: re-runnable build of both paks (extract, patch, repack, transplant, read-back) into ignored `dist/`; `build-crosshair.ps1`: builds the optional crosshair pak there too; `build-doorpost.ps1`: builds and verifies the `zzDoorPost_P` prototype (a door-jamb post) from stock assets.
- `scripts/install/` - `install-paks.ps1`: install or remove the six pak files (or, with `-Crosshair` / `-FreePlace` / `-FreeSlope`, only the optional pak trios), hash-verified, `-DryRun`.
- `scripts/test/` - `solo-test.ps1`: automated solo launch smoke test with UE4SS off; restores afterwards. `backpack-solo.ps1`: owner-run backpack test wrapper (save backup, pak install/undo and save restore around `install-paks.ps1`; never launches the game).
- `scripts/lib/` - `owner-run.ps1`: vendored logging and OK/FAILED plumbing the build and test scripts dot-source.
- `tools/pak/` - `patch-qol.js` (declarative patch table, patcher, verifier), `transplant-bp.js` (patch table + in-place edits of the stock player BP, death pack and backpack UI chunks; its `ASSETS` table is the second patch table), `qol-values.json` (the hauling, radius, stack and backpack-slot numbers), `transplant-crosshair.js` + `crosshair-art.js` + `dxt.js` (the optional crosshair pak: in-place chunk edits, generated artwork, DXT5 mip locator).
- `tools/pak/doorpost/` - `doorpost.js`: the DoorPost prototype's stock baseline asserts, JSON edits (post BP, post LD, post mesh, 4 table rows) and read-back asserts incl. the Zen import-map diff; `text-icon.js`: the two string-table entries and the icon package (clone, mips, asserts); `icon-art.js`: the icon pixels, DXT5 encoder and preview PNG; `jsonutil.js`: shared assert/lookup helpers.

Ignored local data: `dist/`, `.tmp/` (build work dir, logs), `tools/bin/`, extracted assets, `.docket/`.

## Components

| Component | Responsibility |
|---|---|
| `build-groundedqol.ps1` | orchestrates extract, baseline check, patch, to-zen, transplant and read-back |
| `patch-qol.js` | JSON patch table for six assets plus the baseline and verify checks |
| `transplant-bp.js` | builds `zzGroundedQoL_BP_P` from 11 stock zen chunks (player BP, 6 death packs, 4 UI: `UI_InventoryInterface`, `UI_InventoryGridSection_Backpack`, `UI_Container_BackpackSide`, `UI_ContainerInterface`) with same-size edits (table inside) |
| `build-doorpost.ps1` | extract, `doorpost.js` patch, to-zen, retoc verify, read-back asserts, then publishes `zzDoorPost_P` + hashes |
| `doorpost.js` | DoorPost edit spec and its asserts (stock baseline, read-back JSON, Zen import maps) |
| `text-icon.js`, `icon-art.js`, `jsonutil.js` | DoorPost name entries (ids 90001/90002), icon package and pixels, shared helpers |
| `build-crosshair.ps1` | prerequisite checks, then runs `transplant-crosshair.js` into `dist/` |
| `transplant-crosshair.js` | builds `zzGroundedQoL_Crosshair_P` from three stock chunks (`crosshair-art.js` makes the pixels) |
| `install-paks.ps1` | copies or removes the six pak files, verifies SHA256, refuses on a build mismatch |
| `solo-test.ps1` | installs, launches, probes the pak mount, closes, restores |
| `backpack-solo.ps1` | owner-run: backs up saves and paks, installs or undoes the pak set, restores saves on request |
| `owner-run.ps1` | repo root, log file, `Invoke-Native`, final status line |

<!-- layout-tree begin -->
```text
.editorconfig
.gitignore
AGENTS.md
CHANGELOG.md
CLAUDE.md
LICENSE
README.md
RELEASING.md
STRUCTURE.md
docket.json
docs/
  ARCHITECTURE.md
  BACKPACK-TEST.md
  DOORPOST-TEST.md
  DECISIONS.md
  FEATURES.md
  GOTCHAS.md
  ROADMAP.md
  TESTING.md
  TOOLS.md
  items/
    dk-*.md   (12 Docket items, via dk only)
scripts/
  install/
    install-paks.ps1
  lib/
    owner-run.ps1
  pak/
    build-crosshair.ps1
    build-doorpost.ps1
    build-groundedqol.ps1
  test/
    backpack-solo.ps1
    solo-test.ps1
tools/
  pak/
    crosshair-art.js
    dxt.js
    doorpost/
      doorpost.js
      icon-art.js
      jsonutil.js
      text-icon.js
    patch-qol.js
    qol-values.json
    transplant-bp.js
    transplant-crosshair.js
```
<!-- layout-tree end -->
