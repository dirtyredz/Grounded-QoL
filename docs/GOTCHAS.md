# GOTCHAS

Traps. Each: **trap -> why -> do instead.** Evidence is from Steam build 18247588.

## Assets and properties (the QoL values)

| Value | Asset (`/Game/...`) | Export / property | Base |
|---|---|---|---|
| Hauling 20 | `Blueprints/Player/BP_SurvivalPlayerCharacter` | `HaulingComponent.Capacity` (Int) | 5 |
| Grass Plank storage 40 | `Blueprints/Items/Buildings/Storage/BP_PlankStorage` | `Default__BP_PlankStorage_C.Capacity` | 24 |
| Weed Stem storage 40 | `.../Storage/BP_LogStorage` | `.Capacity` | 21 |
| Large Plank Pallet 200 | `.../Storage/BP_PlankStorage_Tier3` | `.Capacity` | 60 |
| Large Stem Pallet 200 | `.../Storage/BP_LogStorage_Tier3` | `.Capacity` | 60 |
| StorageRadius 20000 | `Blueprints/Player/BP_SurvivalPlayerCharacter` | `ProximityInventoryComponent.StorageRadius` (Float) | 2000 |
| Pallet build radius 20000 | `Blueprints/Player/BP_SurvivalPlayerCharacter` | `ProximityInventoryComponent.TypeRestrictedStorageRadius` (Float) | 4000 |
| CozinessRange 4000 | `Blueprints/Global/GlobalBuildingData` | `GlobalBuildingData.CozinessCheckRadius` (Float) | not serialized (native 2000) |
| Backpack 50 slots | `Blueprints/Player/BP_SurvivalPlayerCharacter` | `InventoryComponent.MaxSize` (Int) | 40 |
| Death pack 60 | `Blueprints/Items/BP_Backpack_Player` + `LiteData/Blueprints/Items/LD_Backpack_Player{,_Female01,_Female02,_Male01,_Male02}` | `InventoryComponent.MaxSize` (Int) | 50 (BP, base LD), 40 (gendered LD) |
| Main screen 5 rows | `UI/UI_InventoryInterface` | ubergraph `PopulateItemGrid(IntConst 4, IntConst 10)`; `CanvasPanelSlot_3` Top (centre, alignment 0.5: +45/row) and Bottom (height, +90/row); `CanvasPanelSlot_14` (description) and `_13` (hotpouch) Top +90/row | 4 rows; -232/360, -48, 268 |
| Chest/shared backpack panel 5 rows | `UI/Container/UI_Container_BackpackSide` | `CanvasPanelSlot_3` (ScrollBox), `_4` (Darkener), `_5` (Background) Bottom (height, top-left anchor) +90/row, so the scroll box shows every row; `UI/Container/UI_ContainerInterface` `CanvasPanelSlot_0`/`_17` (description blocks) Top +90/row | 375, 372.87, 373; 52.21, 56 |
| Shared backpack section 5 rows | `UI/UI_InventoryGridSection_Backpack` | `PlayerInventoryGrid.MaxRows` (Int) | 4 |
| Station screens 5 rows (Smithing, Item Duplicator, Resource Analyzer) | `UI/UI_ItemEnhancementInterface` `OverlaySlot_11`; `UI/UI_ItemDuplicator` `OverlaySlot_17`; `UI/ResourceAnalyzer/UI_ResourceAnalyzer` `OverlaySlot_17` | Padding.Top (Float) of the Equipment/Hauling section under the shared backpack section, +90/row so it clears row 5 | 412 |
| Station screens with their own grid, 5 rows | `UI/UI_ItemProcessingInterface` (Drying Rack), `UI_DisplayCase`, `UI_GardenInterface`, `PetHome/UI_PetHomeInterface`, `UI_ProductionInterface`, `UI_RecycleInterface`, `UI_WaftInterface` | grid `MaxRows` (Int; export `PlayerInventoryGrid`, or `PlayerInventory` on Production/Recycle/Waft) 4 -> rows, plus per-screen slot moves (BG height, panel Top, buttons/description/status blocks +90/row or +45/row for centre-anchored; DescBG height shrinks). Repeated `CanvasPanelSlot_N` names resolve to the export holding the stock value (`--check` proves one survivor). Pet Home is MaxRows only: details-vs-buttons overlap unknown until seen in game | 4; values in the table |
| Shared medium popup panel +1 row (Smithing, Resource Analyzer; also 8 other screens) | `UI/UI_PopupMediumBG` `CanvasPanelSlot_3` (BGInner) and `_4` (InterfaceBorder): centre-anchored, alignment 0.5, so Top is the centre (+45/row) and Bottom the height (+90/row) | Top -103.33/-101.56, Bottom 659.33/664.89 |
| Stack sizes x4 | `Blueprints/Global/GlobalItemData` | `StackSizes` (tag -> int map) | Default 10, Ammo 30, Single 1, Food 5, Resource 10, LargeResource 5, UpgradeStones 99 |

- **Hauling is edited only in the BP.** -> The six `LD_SurvivalPlayerCharacter*` LiteData files also carry
  `Capacity = 5` but are not read at runtime (see Build). -> Edit only `BP_SurvivalPlayerCharacter`; the
  five variant player BPs inherit from the parent.
- **Coziness is an ADDED property, not an edited one.** -> `GlobalBuildingData` does not serialize
  `CozinessCheckRadius` (it uses the native default). -> Add a new FloatProperty tag **and** the
  name-map entry (clone an existing FloatProperty). Verified in multiplayer.
- **Pallets have a separate radius.** -> `TypeRestrictedStorageRadius` (plank/stem pallet build range) is a
  different field from `StorageRadius`. -> Both are raised in the BP transplant (`typeRestrictedRadius` in
  `qol-values.json`).
- **The backpack count alone leaves slots 41+ hidden.** -> The main screen builds its grid from an IntConst rows
  argument and the shared section from `MaxRows`; neither reads `MaxSize`. -> Edit all three; `backpackSlots` in
  `qol-values.json` must stay a multiple of 10 (the transplant refuses otherwise). Station screens (display case,
  garden, processing/Drying Rack, pet home, production, recycle, waft) carry their own `MaxRows 4`; edited in the transplant table (see the station-grid row above). Pheromone Broadcaster has no override (class default 3) and is left alone.
- **Zen export names drop the `_N` suffix into a number field.** -> `CanvasPanelSlot_3` is name `CanvasPanelSlot`
  with number 4 in the export map. -> The transplant rebuilds the legacy name (`name_(number-1)`) before matching.
- **Small int values are not unique inside an export.** -> A bare `size 4 / index 0 / value 4` pattern can hit
  other properties. -> Tag edits match the whole tag including the property and type FNames.
- **Storage LiteData has no Capacity.** -> Only the four storage BPs need editing.
- **The Single stack tier is left at 1.** -> It marks unstackable gear. -> The patch scales every other tier.
- **No .usmap needed.** -> Assets use tagged properties (no `PKG_UnversionedProperties`). -> Run
  UAssetGUI with `VER_UE4_27` and no mappings.
- **retoc input is the Paks directory.** -> `global.utoc` is required; pointing at one utoc fails
  every asset. -> `retoc to-legacy --version UE4_27 -f <name> "<Paks dir>" <out>`.

## Testing

- **Test with UE4SS disabled.** -> A script mod that writes the same values at runtime masks whether the pak
  worked. -> Rename `Maine\Binaries\Win64\dwmapi.dll` to `dwmapi.dll.off` for the test.
- **Hauling bonus.** -> Mutation bonuses add to the base capacity; check the bonus still adds on top of 20.

## Game patches

- **Rebuild after every game patch.** -> The BP pak is a whole-asset override of the player blueprint; a
  stale override reverts or breaks newer asset changes (community hauling-pak bug reports). -> Re-run the
  build script against the new game assets; never ship a pak built from an older build. The build script
  checks the stock baseline values and records the Steam build id in `dist\zzGroundedQoL_P.build.txt`.

## Multiplayer

- **UE4SS on the host crashes hosting.** -> Known UE4SS-for-Grounded bug. -> This mod needs no UE4SS; keep
  it off on the host.
- **Every player installs the same two pak sets.**

## Build

- **retoc to-zen corrupts BP_SurvivalPlayerCharacter's import map.** -> 152 imports come out as
  `UnknownExport` and hash to one bogus value (`bb87456e1e092ef9`; 1018 vs 793 stock imports), plus 384 bundles
  and From=-1 export-bundle arcs (a load deadlock). Any to-zen BP breaks inventory and crafting and crashes on
  chest builds (seen in multiplayer). Fixing only the arcs cured the load hang, not this. -> The BP is never built
  by to-zen: `tools/pak/transplant-bp.js` takes the stock BP chunk and edits the value bytes in place (same
  size), under its own pak `zzGroundedQoL_BP_P`. Values live in `tools/pak/qol-values.json`.
- **retoc to-zen rewrites every external arc From from stock 0 to -1** (any package, not just the BP). A rebuilt
  `Table_BuildingRecipes` then waits on all of stock `Table_AllItems`, which waits on it: a load cycle, black-screen
  spin before the menu (door post, 2026-11-30). -> `doorpost.js fix-arcs` (build step after to-zen) resets each
  external From to stock's and re-packs; `verify` asserts none is -1. Live boot is the only proof of the loader side.
- **The six LD_SurvivalPlayerCharacter* files are damaged by to-zen too and are not read at runtime** (the
  hauling edit there did nothing), so they are not in the pak. Same for the `RF_Public` workaround, which only
  existed to get the BP and LD files through one to-zen.
- **The storage BPs, GlobalBuildingData and GlobalItemData survive to-zen** (no bogus imports). Do not add other
  assets to to-zen without checking their import map against stock.
- **The pak container id depends on the pak name.** -> The transplant writes it into the header chunk, so a
  rename needs a rebuild, not a file rename.
- **Read-back needs the game's `global.utoc/.ucas` next to the built pak.** -> retoc cannot open a container
  alone. -> The build script copies them into a temp dir.
- **Build only against a Paks folder with no zz*/Hauling* container.** -> An installed override makes retoc
  extract patched assets and the baseline check fails. -> Build with `-GameDir` pointing at a stock-only copy
  (hardlinks of `pakchunk0-WindowsNoEditor.*` and `global.*` under `Maine\Content\Paks`); the script refuses
  otherwise.
- **Hauling_P (Nexus mod 72, 2022 BP) crashes on world load with the current game build.** Cause unknown; it
  also overrides `BP_SurvivalPlayerCharacter`, so do not install it with ours.
- **retoc to-zen output is not deterministic.** -> Two rebuilds of `zzGroundedQoL_P` from identical inputs gave
  different `.ucas`/`.utoc` bytes (same sizes, same read-back; the `.pak` stub and the transplanted BP pak are
  stable). -> A release must ship the binaries that were tested in game, not a fresh rebuild; record their SHA256
  in the release notes and have `install-paks.ps1` verify against those.

## DoorPost pak (prototype)

- **Section number is not the material index.** -> In `TS_EXT_Door_Grass_A_Frame` sections 0-4 use materials 0,1,3,4,2 (left wrap, right wrap, left jamb, right jamb, lintel). -> `doorpost.js` collapses by material (0-3; only slot 4, the right jamb, is kept) and asserts each material's geometry side in all 6 LODs.
- **The recipe's target is a nested row handle.** -> `Building.RowName` sits inside the recipe struct; the scratch tool's text replace missed it. -> Edit it by dotted field path and assert it on read-back.
- **to-legacy adds imports the stock zen map does not have** (cross-package preload arcs: the BP gets the post LD's `TeamComponent` and the mesh's `StaticMeshSocket_6`, the mesh gets the `_Combined` mesh's `StaticMeshSocket_4`), so to-zen maps are stock + those at the tail. -> `doorpost.js` expects exactly the stock map with the two intended swaps plus those tail ids; anything else fails.
- **The read-back cannot name imports into stock packages.** -> `to-legacy` on global + our trio only writes every import into another package as `UnknownExport` / `/Engine/UnknownPackage` (with an extra placeholder outer each), so the read-back BP has more imports than stock (123 vs 93). -> `doorpost.js` checks read-back imports by position (intended name or placeholder, extras only our own packages) and pins the real identities in the Zen import-map diff.
- **to-zen refuses an import of a non-public export inside the same container.** -> "Failed to find export ... staticmeshsocket_6": the BP imports the mesh's socket, which is not `RF_Public`. -> The post mesh marks `StaticMeshSocket_6` `RF_Public`.
- **A BP's `LiteData` carries its own mesh and class.** -> `LD_Door_Frame_A` holds `BlueprintMesh` and `Classes[0]`; reusing it made the completed building the full Door Frame while the ghost (row `Actor`) was right. -> The post has its own `LD_Door_Post_A`; its `TeamComponent` is marked `RF_Public` (the BP imports it, to-zen refuses a non-public export in the same container) and the post mesh's `AssetUserData` (the `CombinedMesh` link) is emptied.
- **Building name/description are `{StringTableID, StringID}` structs, not FText.** -> No literal text; a new name needs a new entry in the locale string table. All building rows use table 22 = `game/buildings`; English is `Localized/enus/Text/Text_enus` (only it holds the ids the owner sees), `Text_en` is a stale base that may be a fallback layer (unproven). -> The post adds ids 90001/90002 to both (one `StringTableBundleSet` export each, `Hash` left unchanged: its meaning is unknown). Other languages show nothing for these ids (unproven what). Any other mod overriding `Text_enus` would clash (one container wins); `build-doorpost.ps1` lists overlaps.
- **A new icon is a new Texture2D package.** -> The row `Icon` is a soft path (no import-map change). `ICO_TS_EXT_Door_Post_A` is cloned from a stock icon JSON: names renamed, mips 1-7 patched inline, mip 0 written as a new `.ubulk` beside the `.uasset` (to-zen makes the `BulkData` chunk; the build checks it equals the authored mip 0). Text and icon packages import only script objects (no package arcs), so `fix-arcs` has nothing to reset for them; `verifyArcs` asserts they have none. A to-zen texture is only structurally verified until the owner's live test.
- **FreeSlope overlaps.** -> `zzGroundedQoL_FreeSlope_P` also writes `Table_AllBuildings` and `Table_Buildings_FortBuilding`; with both installed one table set wins. -> Install one or build a combined pak; the build script warns on any overlapping container.
- **SHAPE_Pillar occupies a whole cell** (Cell 0,0,0 and 0,0,1 plus a floor slot) even for this thin post, so it may block a wall or a second post next to it.

## Crosshair pak

- **Outer-opacity cap.** The stock `UI_Crosshair` ubergraph sets the black outline opacity to MapRange(ReticleOpacity, 0..1 -> 0..0.5), so the outline never exceeds half the inner opacity. The transplant patches that cap constant 0.5 -> 1.0 in place (exactly one occurrence, or it fails).
- **Tint multiplies.** The widget tint multiplies the texture colour, so the inner texture is pre-compensated (27/31, 59/63, 31/31) to show near white under the default cream tint; other themes and hit tints still multiply on top.
- **Default ReticleOpacity is 0.2.** The first versions looked blurry because the inner shape was drawn at 20% and the outline at 10%; raise Reticle Opacity in game from low values.
- **to-zen splits the export bundles of `UI_Crosshair`**, so the asset cannot go through to-zen; it is transplanted from the stock chunk like the player BP (same-size edits only).
- **The pak stub must be the stock 347-byte empty `.pak`**, identical for every container name; the transplant writes it.
- **DXT 4x4 cell constraint.** DXT5 stores binary alpha per texel but one flat colour per 4x4 block, so shapes must be authored in cells that fit. The textures are 128 px and the widget box is 64 px, so 1 screen px = 2x2 texels; authoring every pixel as a 2x2 texel block makes a pixel centre sample two identical texel pairs, which gives hard, exact edges and exact diagonals.
