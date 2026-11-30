# Backpack 50 - owner checklist (solo, Valhalla)

Use a copied or throwaway world. UE4SS must be off (`dwmapi.dll` is not installed on Valhalla now; keep it that way). Close Grounded before every script run. The script never launches the game: you start it from Steam. Screenshots are optional.

Script: `C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\scripts\test\backpack-solo.ps1`

Each install first backs up `Saved Games\Grounded` and your currently installed zz paks to `.tmp\backpack-backups\<stamp>\` (the path is printed). Steam Cloud may re-sync saves on launch, so do not use your real world.

## Probe (chest rows only)

1. Close the game, run:
   `powershell -File C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\scripts\test\backpack-solo.ps1 -Probe`
   Must end `OK (exit 0)`. Start the game from Steam, load the throwaway world.
2. Open a chest. Expect the backpack panel to show 5 rows and the main inventory to still show 4 rows. Screenshot the open chest.
3. Quit the game, then run `-Undo` (command below) before the full test.

## Full (Slice A)

4. Run the same command with `-Full` instead of `-Probe`, start the game, load the throwaway world. Open the main inventory: expect 5 clean rows of 10 slots, no overlapping or clipped cells. Screenshot it.
5. Put an item into slot 50 (last cell), pick it back up, move it between slots. Use the sort button: expect all items sorted with nothing lost or duplicated.
6. Open Lost & Found, the Resource Analyzer, the Duplicator and the Enhancement station: each should show 5 rows. Open one crafting station: no crash, items appear normally.
7. Fill slots 41-50 with distinct items, save, quit to the menu, reload the world: slots 41-50 still hold the same items. Then die with 50 items plus full gear: recover the pack at the death spot and confirm all 50 items and gear come back.
8. Quit the game and run `-Undo`. If anything looks wrong (lost items, corrupt world), also run `-RestoreSaves` with the backup path printed in step 1.

## Commands (copy-paste)

```
powershell -File C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\scripts\test\backpack-solo.ps1 -Probe
powershell -File C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\scripts\test\backpack-solo.ps1 -Full
powershell -File C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\scripts\test\backpack-solo.ps1 -Undo
powershell -File C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\scripts\test\backpack-solo.ps1 -RestoreSaves C:\Users\dirty\projects\.worktrees\GroundedQoL\backpack-50\.tmp\backpack-backups\<stamp>
```

Add `-DryRun` to any of them to see the plan without changing anything. `-Undo` puts your original paks back and never touches saves; `-RestoreSaves` keeps the current saves as `Grounded.pre-restore-<stamp>` before copying the backup in.
