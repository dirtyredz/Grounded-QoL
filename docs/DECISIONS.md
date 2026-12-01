# DECISIONS

Choices worth not re-litigating, newest first.

## 2026-12-01 - DoorPost: live test PASSED, ship only the tested trio

**Decision:** `zzDoorPost_P` as built at 51790a1 passed the owner's solo live test (Valhalla, copy world, UE4SS off): boots, 1 Weed Stem, no rope ring, corner snap, stays a post after build and save/load, collision, own name and icon. It stays an optional pak, not merged or installed anywhere else until the uninstall test (`dk-c6e1ef69`) passes. **Why this trio:** to-zen is not deterministic, so the three files that were tested (hashes in `dist\zzDoorPost_P.build.txt` and `dk-f024d475`) are the only ones to test further or ship; a rebuild needs a new live test. **Lessons now in GOTCHAS:** to-zen external arcs From=-1 (`fix-arcs`), a BP's own `LiteData`, name strings are table ids (90001/90002), icon = new Texture2D.

## 2026-11-30 - DoorPost: own name "Wooden Post" and own icon

**Decision:** the owner rejected the stock "Stem Pillar" name and the reused pillar icon. `zzDoorPost_P` now also carries `Text_enus` and `Text_en` with two added `game/buildings` entries (90001 "Wooden Post", 90002 "A single wooden post.", far above the stock max 952), and a new `ICO_TS_EXT_Door_Post_A` Texture2D (128x128 DXT5, 8 mips): the right jamb of the stock Door Frame icon cropped and scaled 1.25x into a new image. The `DoorPostGrass` building row keeps `StringTableID` 22 and points its name/description at 90001/90002 and `Icon` at the new package. **Why:** an own text key never edits a vanilla string. **Known limits:** non-English languages lack the ids; the icon reuses pixels of a vanilla icon (a procedural pole is the alternative if "own" means hand-drawn); the texture is verified structurally only. **Fallbacks (single-row edits):** string ids back to 292/293; `Icon` back to the pillar path.

## 2026-11-30 - DoorPost prototype: a jamb on the stock pillar shape, own container

**Decision:** `zzDoorPost_P` (separate trio, built by `build-doorpost.ps1`) adds `BP_Door_Post_A` (renamed copy of `BP_Door_Frame_A`) and `TS_EXT_Door_Grass_A_Post` (frame mesh with materials 0-3 collapsed so only the right jamb stem (slot 4) draws, no rope ring; lintel and left hulls `NoCollision`; `AssetUserData` emptied to cut the `_Combined` full-frame mesh link), `LD_Door_Post_A` (clone of `LD_Door_Frame_A` with `BlueprintMesh` = the post mesh and `Classes[0]` = `BP_Door_Post_A_C`, the BP's `LiteData` retargeted to it) plus one `DoorPostGrass` row in the two building and two recipe tables. The BP uses the stock `SHAPE_Pillar`; the row copies the stock `PillarLog` placement (Cell slot, alternate None, Encouraged, vertical zoop) and the BP takes the pillar's `PlacementSocketLocations`/`CenterOffset` so the sockets match the shape. Not instanced; frame health reused; recipe Visible, 1 Weed Stem (item row `Log`, no rope), own tile; icon = the stock stem pillar's (`ICO_TS_EXT_Pillar_Log_A`); name and description = string ids 292/293, so the tab reads "Stem Pillar" for now (the owner wants "Wooden Post": the row field is a `{StringTableID, StringID}` struct, not an FText, so a literal is impossible and a new string needs an override of `Text_enus`/`Text_en`, which one the game loads is unknown offline; follow-up).
**First live test failed:** the ghost was right but the built post turned into a normal Door Frame, because the BP still pointed at the stock `LD_Door_Frame_A` (its mesh and class are the full frame) and the mesh kept the `CombinedMesh` link. `GlobalLiteData` (registry of every LD) is NOT touched; add `LD_Door_Post_A` there only if the post still reverts.
**Origin-centred jamb:** `Building.RelativeLocation` = minus the kept jamb hull's XY midpoint (0, -134.673, 0), so the jamb axis sits on the actor origin = the shape's (0,0,0) snap point, aiming at the grid corner. The stock pillar instead draws in the middle of its 150 cm socket square (sockets 0..150, centre 75,75). If the live test shows the post off the wanted corner, the one-number alternative is the pillar's inset (add 75,75).
**Why:** the owner asked for a post that snaps like a pillar at corners; no `Corner` slot exists in this build, `Cell` is what stock pillars use. Cell-centre-only placement is not accepted without the owner's OK. Live behaviour (snap, occupancy, per-hull collision, new packages without asset-registry entries) is unproven until the owner's test (`DOORPOST-TEST.md`).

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
