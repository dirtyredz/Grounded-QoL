# Changelog

All notable changes to Grounded QoL. Format: newest first.

## Unreleased

- Backpack 40 -> 50 slots in 5 rows on the main inventory and shared backpack screens, death pack 60 (`zzGroundedQoL_BP_P`; owner-verified in game 2026-11-30: main inventory and chest show 5 rows; save/reload, death recovery and uninstall behaviour not yet verified; station screens still 4 rows). Every player needs the paks (slot count is per player, not synced). Empty slots 41-50 before uninstalling.
- Hauling capacity 5 -> 20 (`zzGroundedQoL_BP_P`).
- Storage radius 2000 -> 20000 and pallet build radius 4000 -> 20000 (`zzGroundedQoL_BP_P`).
- Plank/stem storage 24/21 -> 40 and large pallets 60 -> 200, coziness range 4000 (`zzGroundedQoL_P`).
- Item stack sizes x4 for every tier except Single (`zzGroundedQoL_P`); verified in multiplayer.
- Optional `install-paks.ps1 -NoDepthOfField` (with `-Undo`, `-DryRun`): per-PC `Engine.ini` lines that turn off depth of field and motion blur; not part of the paks.
- Optional per-PC triangle crosshair pak `zzGroundedQoL_Crosshair_P` (`build-crosshair.ps1`, `install-paks.ps1 -Crosshair` with `-Undo`, `-DryRun`); not part of the main install.
- Optional experimental free placement pak `zzGroundedQoL_FreePlace_P`: `install-paks.ps1 -FreePlace` (with `-Undo`, `-DryRun`) is the on/off switch; not part of the main install; pak files provided separately.
- Optional experimental free slope pak `zzGroundedQoL_FreeSlope_P` (MaxSlope 20 -> 360 in 7 building tables, removes the Too Steep block): `install-paks.ps1 -FreeSlope` (with `-Undo`, `-DryRun`); not part of the main install; pak files provided separately.
- Built from Steam build 18247588.
