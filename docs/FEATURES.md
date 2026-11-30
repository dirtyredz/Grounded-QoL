# FEATURES

Capability inventory, 2026-11-29. Built from Steam build 18247588.

| Capability | Status / evidence | Where |
|---|---|---|
| Hauling capacity 5 -> 20 | `zzGroundedQoL_BP_P`, stock-chunk transplant; verified in multiplayer | `tools/pak/transplant-bp.js`, `tools/pak/qol-values.json` |
| Storage radius 2000 -> 20000, pallet build radius (`TypeRestrictedStorageRadius`) 4000 -> 20000 | `zzGroundedQoL_BP_P`; verified in multiplayer | same |
| Backpack 40 -> 50 slots (5 rows of 10) | `zzGroundedQoL_BP_P`: player `InventoryComponent.MaxSize`, main screen grid 5 rows (+90 px up), shared backpack section `MaxRows` 5, death pack 60 (BP + 5 LiteData twins). Built and read back offline; **in-game checks V1-V5 pending**. Station screens (Slice B) still show 4 rows. Slots: `backpackSlots` in `qol-values.json` (multiple of 10) | `tools/pak/transplant-bp.js` |
| Storage 40/40 and large pallets 200/200 | `zzGroundedQoL_P`, four storage BPs via to-zen; verified in multiplayer. The pallet *visual* may still show the stock amount | `tools/pak/patch-qol.js` |
| Coziness check radius 4000 | `zzGroundedQoL_P`, an added float property on `GlobalBuildingData`; verified in multiplayer | `tools/pak/patch-qol.js` |
| 4x item stack size | `zzGroundedQoL_P` patches `GlobalItemData.StackSizes` x4 (Single = 1 left alone); import map clean, offline read-back passes, verified in multiplayer. Multiplier: `stackMultiplier` in `qol-values.json` | `tools/pak/patch-qol.js` |
| Build, install, smoke test | `build-groundedqol.ps1` (read-back verified), `install-paks.ps1` (hash-verified, `-Undo`, `-DryRun`), `solo-test.ps1` | `scripts/` |
| Optional no depth of field / motion blur | `install-paks.ps1 -NoDepthOfField` edits the per-user `Engine.ini` (`r.DepthOfFieldQuality=0`, `r.DefaultFeature.MotionBlur=0`); backup, idempotent, `-Undo`, `-DryRun`. In-game DOF has no Off; not in the paks | `scripts/install/install-paks.ps1` |
| Optional triangle crosshair (per PC) | `zzGroundedQoL_Crosshair_P`: white upward triangle, 4 px black outline, tip on the aim point; works with in-game Reticle Size/Opacity; client-side cosmetic, also changes the turret reticle. Rebuild is byte-identical. Install with `-Crosshair` (`-Undo`, `-DryRun`) | `tools/pak/transplant-crosshair.js`, `tools/pak/crosshair-art.js`, `scripts/pak/build-crosshair.ps1` |
| Optional free placement (experimental, per PC) | `zzGroundedQoL_FreePlace_P` loosens terrain-penetration limits for buildables that inherit the default; may do nothing for pieces with their own settings (ladders). `-FreePlace` installs, `-FreePlace -Undo` removes only those files (game closed; `-DryRun`). Pak files provided separately; tooling not yet promoted | `scripts/install/install-paks.ps1` |
| Optional free slope (experimental, per PC) | `zzGroundedQoL_FreeSlope_P` sets MaxSlope 20 -> 360 in 7 building tables (no Too Steep). Install on every PC in multiplayer (host likely re-checks). Ladder ground-snap is native, not feasible pak-only. `-FreeSlope` installs, `-FreeSlope -Undo` removes only those files (game closed; `-DryRun`). Pak files provided separately | `scripts/install/install-paks.ps1` |
