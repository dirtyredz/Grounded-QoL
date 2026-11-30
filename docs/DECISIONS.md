# DECISIONS

Choices worth not re-litigating, newest first.

## 2026-11-29 - Optional crosshair: the triangle ships, plus and dot dropped

**Decision:** the optional per-client `zzGroundedQoL_Crosshair_P` ships one reticle, a white upward triangle with a black outline (tip on the aim point). A plus and a dot were tried and dropped.
**Why:** the triangle reads best; it is a cosmetic each PC opts into, so it stays out of the main paks and out of the main install.

## 2026-11-29 - Scale item stack sizes by 4, leave the Single tier

**Decision:** `zzGroundedQoL_P` patches the `StackSizes` map of `Blueprints/Global/GlobalItemData`: every tier
is multiplied by `stackMultiplier` (4) except `StackSize.Single` (1), which marks unstackable gear.
**Why:** one global table drives every item's stack size, and it survives to-zen with a clean import map.
Multiplying `Single` would make tools and armour stack.

## 2026-11-29 - Backpack 50 rides in zzGroundedQoL_BP_P

**Decision:** The 50-slot backpack (player MaxSize, death pack + LiteData twins, main-screen rows and offsets,
shared backpack section MaxRows) is added to the transplant table of `zzGroundedQoL_BP_P`, not a new pak. One
value, `backpackSlots`, drives count, rows and death-pack size.
**Why:** every edit is a same-size serialized value or IntConst, so in-place edits on stock chunks avoid to-zen;
no new pak keeps install, join/drop and the kids' sync unchanged. Station screens are deferred (Slice B).
**Rejected:** count-only (Nexus 167 style; slots 41+ hidden on the main screen); scroll boxes (new widget logic).

## 2026-11-29 - Final pak set: storage via to-zen, BP via transplant

**Decision:** Ship two paks. `zzGroundedQoL_P` = the 4 storage BPs + GlobalBuildingData + GlobalItemData built
with retoc to-zen (no LiteData files, no RF_Public flag, no arc rewrite). `zzGroundedQoL_BP_P` = the stock
`BP_SurvivalPlayerCharacter` zen chunk with hauling 20, StorageRadius 20000 and TypeRestrictedStorageRadius
20000 patched in place (`tools/pak/transplant-bp.js`, numbers in `tools/pak/qol-values.json`).
**Why:** to-zen corrupts that BP's import map (152 bogus imports); fixing arcs only cured the load hang. The
stock chunk with same-size edits keeps its bundles, imports and arcs byte for byte. Verified in multiplayer
(inventory, crafting, build click, hauling 20, radius, pallets 200, small storage 40, coziness).
**Rejected:** fixing arcs after to-zen (imports still broken); keeping the LiteData files (damaged by to-zen,
unused at runtime).

## 2026-11-29 - Pak-only mod instead of a UE4SS script mod

**Decision:** Set the values as cooked-asset defaults in a pak. Defer the pallet item-count display (needs new
Blueprint/UI logic).
**Why:** UE4SS auto-loaded on the multiplayer host crashes Grounded; late injection works but is fragile. Every
value is a plain serialized default, editable without a usmap.
**Rejected:** stale community paks (built for older assets, with bug reports); keeping UE4SS on the host.

## 2026-11-29 - Build from the user's own game, ship no game data

**Decision:** The repository contains patch tooling only. Paks are built locally from the installed game and
are git-ignored.
**Why:** a pak is derived from copyrighted game assets; a source-only repo avoids redistributing them.
Whether binary releases are acceptable is open (see [../RELEASING.md](../RELEASING.md)).

## 2026-11-29 - The installer is standalone

**Decision:** `scripts/install/install-paks.ps1` does not dot-source `scripts/lib/owner-run.ps1`; it carries its own
small log/status helpers and writes one fixed log, `%TEMP%\grounded-qol-install.log`, overwritten each run.
**Why:** it must work from a source zip or a bare folder holding the paks, where the shared lib and repo root may not
exist. Known small duplication, accepted: the build-id check and the stock-paks guard repeat logic found in the build
scripts.
