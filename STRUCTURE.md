# STRUCTURE - Grounded QoL

<!-- Last layout refresh: 2026-11-29 -->

Standalone public repo for the Grounded QoL pak mod. It holds the build and install scripts, the patch
tooling and the living docs. No game assets, built paks or tool binaries are ever tracked.

## Layout

- `./` - README, LICENSE, CHANGELOG, RELEASING, agent instructions (`CLAUDE.md`, `AGENTS.md`), editor/git config and `docket.json`.
- `docs/` - architecture, decisions, features, gotchas, roadmap, testing and toolchain (`TOOLS.md`).
- `docs/items/` - Docket work items; change through `dk` only.
- `scripts/pak/` - `build-groundedqol.ps1`: re-runnable build of both paks (extract, patch, repack, transplant, read-back) into ignored `dist/`.
- `scripts/install/` - `install-paks.ps1`: install or remove the six pak files, hash-verified, `-DryRun`.
- `scripts/test/` - `solo-test.ps1`: solo launch smoke test with UE4SS off; restores afterwards.
- `scripts/lib/` - `owner-run.ps1`: vendored logging and OK/FAILED plumbing the build and test scripts dot-source.
- `tools/pak/` - `patch-qol.js` (declarative patch table, patcher, verifier), `transplant-bp.js` (patches the stock player-blueprint chunk in place), `qol-values.json` (the hauling, radius and stack numbers).

Ignored local data: `dist/`, `.tmp/` (build work dir, logs), `tools/bin/`, extracted assets, `.docket/`.

## Components

| Component | Responsibility |
|---|---|
| `build-groundedqol.ps1` | orchestrates extract, baseline check, patch, to-zen, transplant and read-back |
| `patch-qol.js` | JSON patch table for six assets plus the baseline and verify checks |
| `transplant-bp.js` | builds `zzGroundedQoL_BP_P` from the stock zen chunk with same-size edits |
| `install-paks.ps1` | copies or removes the six pak files, verifies SHA256, refuses on a build mismatch |
| `solo-test.ps1` | installs, launches, probes the pak mount, closes, restores |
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
  DECISIONS.md
  FEATURES.md
  GOTCHAS.md
  ROADMAP.md
  TESTING.md
  TOOLS.md
  items/
    dk-09755a12.md
    dk-86572c88.md
    dk-ac534b7a.md
scripts/
  install/
    install-paks.ps1
  lib/
    owner-run.ps1
  pak/
    build-groundedqol.ps1
  test/
    solo-test.ps1
tools/
  pak/
    patch-qol.js
    qol-values.json
    transplant-bp.js
```
<!-- layout-tree end -->
