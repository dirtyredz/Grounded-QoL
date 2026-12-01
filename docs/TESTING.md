# TESTING - zzGroundedQoL_P + zzGroundedQoL_BP_P

Steps for a host + client in-game test. The build script already proves all patch rows read back from the
built pak (`scripts/pak/build-groundedqol.ps1`); this checks they work in game.

## Prerequisites (host and client PC)

1. Build: `powershell -File scripts\pak\build-groundedqol.ps1 -GameDir <stock-only game folder>` (ends OK).
   Output: `dist\zzGroundedQoL_P.*` and `dist\zzGroundedQoL_BP_P.*` (both sets for every player; built from the
   Steam build named in `dist\zzGroundedQoL_P.build.txt`; rebuild after any game patch).
2. **UE4SS off on both PCs**, or a script mod that sets the same values masks the result: rename
   `Maine\Binaries\Win64\dwmapi.dll` to `dwmapi.dll.off`. Do not inject late.
3. Other pak-only mods that do not touch the same assets can stay installed.
4. Install both pak sets on **every** PC: `scripts\install\install-paks.ps1 -GameDir <GameDir>` (`-DryRun`
   first). Both PCs must be on the same game build.

## Run

One PC hosts a new test world, another joins. Fully quit and relaunch between attempts. On the client:

| Value | Check | Pass |
|---|---|---|
| Inventory and crafting | Open the inventory and the crafting window | Inventory opens with items; crafting lists recipes |
| Build click | Click a build that pulls items from nearby chests | No crash |
| Hauling 5 to 20 | Pick up stacked items (grass planks/stems) and carry | Carry 20 at once (more with the mutation bonus) |
| Plank storage 24 to 40 | Build a Grass Plank storage and fill it | Accepts 40 |
| Stem storage 21 to 40 | Build a Weed Stem storage and fill it | Accepts 40 |
| Large plank / stem pallet 60 to 200 | Fill each | Accepts 200 |
| StorageRadius 2000 to 20000 | Put materials in a chest far away, craft nearby | Craft from a chest well beyond 2000 units |
| Pallet build radius 4000 to 20000 | Build a pallet pulling from a distant chest | Works well beyond 4000 units |
| Coziness 2000 to 4000 | Stand about 3000 units from a cozy build | Cozy applies from about 4000 |
| Stack sizes x4 | Check a Resource stack (stock 10) and ammo (stock 30) | 40 and 120; gear (Single) still 1 |
| No crash | Host, let the client join, play 10 minutes | No crash on either PC |

The pallet may still look like it holds the default amount (display only; see `docs/items/dk-ac534b7a.md`).
Check hauling on both players.

## Restore

Run `scripts\install\install-paks.ps1 -GameDir <GameDir> -Undo` (removes the six pak files), and put
`dwmapi.dll` back if you renamed it.

## Solo smoke (automated)

`powershell -File scripts\test\solo-test.ps1 [-DryRun] [-MaxMinutes 4]` installs both pak sets with UE4SS off,
launches Grounded, checks the game holds `zzGroundedQoL_P.ucas` open (shipping Grounded writes no `Maine.log`,
so a locked `.ucas` is the mount signal) and that nothing crashes, closes the game and restores. It does not
check values.

Launching the game from a non-interactive session (ssh, service) runs it in session 0, where it GPU-crashes;
use an interactive session or scheduled task.

## Wooden Post (`zzDoorPost_P`)

Own checklist: [DOORPOST-TEST.md](DOORPOST-TEST.md) (9 rows, solo, copy world, UE4SS off).

**Result 2026-12-01 about 12:05 AM CT (owner, solo, Valhalla, copy world, UE4SS off, branch `door-post` @ 51790a1): PASS.** Boots; recipe 1 Weed Stem (no rope); no rope ring; snaps to corners; stays a post after building and after save/load; collision OK; own name "Wooden Post" and own icon. Trio SHA256 in `dist\zzDoorPost_P.build.txt` and Docket `dk-f024d475`. Earlier failed runs (startup spin from to-zen arcs, built piece reverting to a Door Frame) are in GOTCHAS.

Not yet tested: remove-pak-and-load uninstall (`dk-c6e1ef69`, gate for keeping it installed), multiplayer (`dk-285849a4`), damage/repair/support (`dk-d0539efa`), recycle hook (`dk-1039207a`), non-English names (`dk-d03a197b`), FreeSlope coexistence (`dk-b5c11102`).