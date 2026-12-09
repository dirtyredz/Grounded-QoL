# Backpack 50 - owner checklist (solo, Valhalla)

Use a copied or throwaway world. UE4SS must be off (`dwmapi.dll` is not installed on Valhalla now; keep it that way). Close Grounded before every script run. The script never launches the game: you start it from Steam. Screenshots are optional.

Script: `scripts\test\backpack-solo.ps1`

Each install first backs up `Saved Games\Grounded` and your currently installed zz paks to `.tmp\backpack-backups\<stamp>\` (the path is printed). Steam Cloud may re-sync saves on launch, so do not use your real world.

## Full (Slice A)

1. Close the game, run `powershell -File scripts\test\backpack-solo.ps1 -Full` (must end `OK (exit 0)`; it prints the backup path), start the game, load the throwaway world. Open the main inventory: expect 5 clean rows of 10 slots, no overlapping or clipped cells. Screenshot it.
2. Put an item into slot 50 (last cell), pick it back up, move it between slots. Use the sort button: expect all items sorted with nothing lost or duplicated.
3. Open Lost & Found, the Resource Analyzer, the Duplicator and the Enhancement station: each should show 5 rows. Open one crafting station: no crash, items appear normally.
4. Fill slots 41-50 with distinct items, save, quit to the menu, reload the world: slots 41-50 still hold the same items. Then die with 50 items plus full gear: recover the pack at the death spot and confirm all 50 items and gear come back.
5. Quit the game and run `-Undo`. If anything looks wrong (lost items, corrupt world), also run `-RestoreSaves` with the backup path printed in step 1.

## Station screens (dk-0c4ac63f, dk-9b20806d)

Pre-check without a build: `node toolspak	ransplant-bp.js --check --out .tmpcheck` must end `OK check: 22 packages`. In game, per screen check 5 rows, a background behind all of them, nothing overlapped, and an item in slot 41-50 can be selected: Drying Rack (header, background, Take All/Process/Close buttons below), Display Case (Gear label/slots, description), Garden (status banner shown), Pet Home (details vs bottom buttons, unknown), Production (Ingredients), Recycle (long item description fits), Waft (name/faction/rage). Gamepad focus into row 5 is untested.

## Commands (copy-paste)

```
powershell -File scripts\test\backpack-solo.ps1 -Full
powershell -File scripts\test\backpack-solo.ps1 -Undo
powershell -File scripts\test\backpack-solo.ps1 -RestoreSaves .tmp\backpack-backups\<stamp>
```

Add `-DryRun` to any of them to see the plan without changing anything. `-Undo` puts your original paks back and never touches saves; `-RestoreSaves` keeps the current saves as `Grounded.pre-restore-<stamp>` before copying the backup in.

## Results

- 2026-11-30, Valhalla, solo, build 2d711a2 (owner): main inventory 5 rows and chest 5 rows with the description blocks fixed. Passed.
- Not yet verified: slots 41-50 across save/reload and restart (step 4, V4), death recovery with 50 items (V5), station screens (Docket dk-0c4ac63f), uninstall behaviour (V6). Open items: dk-74a3c381, multiplayer dk-3829ea9f.
- The test backups from this round are in .tmp\backpack-backups (three stamped folders).
