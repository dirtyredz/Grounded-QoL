# DOORPOST-TEST - owner's solo test of the zzDoorPost_P prototype

What it is: one jamb (weed stem only, no rope) of the grass Door Frame as its own buildable, on the stock pillar
shape (`SHAPE_Pillar`, Cell slot), with the jamb's axis on the actor origin. Tab icon = its own plain stem-pole icon, name "Wooden Post"
(a tile under Structure > Passages), cost 1 Weed Stem, no unlock needed.
Plan: `docs/plans/door-post.md` in the workspace repo. Built by `scripts/pak/build-doorpost.ps1`.

**Result: PASS (owner, solo, Valhalla, 2026-12-01 about 12:05 AM CT, build 51790a1).** Rows 1-5 and 7-9 passed as described (boots, 1 stem and no rope, snaps to corners, stays a post after building and after save/load, collision OK, own name and icon); see docs/TESTING.md. Rows 6 (compare with a stock pillar) was not separately recorded.

## Before (game closed)

1. Use the exact trio from `dist\` and check its SHA256 against `dist\zzDoorPost_P.build.txt`
   (`Get-FileHash dist\zzDoorPost_P.*`). Never rebuild between test and rollout: to-zen output is not deterministic.
2. Make a throwaway copy of the world "Oak Hill, 50 days" and back up the save folder. Never test in the original.
3. UE4SS off: rename `Maine\Binaries\Win64\dwmapi.dll` to `dwmapi.dll.off` (no injector or watcher running).
4. Do not install `zzGroundedQoL_FreeSlope_P` with it (both write `Table_AllBuildings` and
   `Table_Buildings_FortBuilding`; the last one loaded wins and drops the other's rows).
5. Copy `zzDoorPost_P.pak/.ucas/.utoc` into `Maine\Content\Paks`. Write down the files you added.

## In game (solo, the copy world)

| # | Check | Pass when |
|---|---|---|
| 1 | Launch, reach the menu, load the copy | no crash or hang |
| 2 | Structure > Passages: the post tile (own pole icon, name "Wooden Post" with a description line, cost 1 Weed Stem; the ghost label reads WOODEN POST) | ghost shows ONE plain stem jamb, no rope ring, no lintel, no second jamb |
| 3 | Corner snap on a foundation and on a floor: all 4 corners of one tile, then a neighbouring tile | the ghost jumps to the grid corner by itself (no free placement, no nudging) |
| 4 | Rotate (each quarter turn) at one corner | the post stays on the same corner, it does not orbit |
| 5 | Place it and finish building it | the built post sits exactly where the ghost was and stays a post (not a Door Frame) |
| 6 | Compare with a stock stem pillar on the same tile | note where each sits (corner vs inside the tile); note what the post blocks (walls, a door frame next to it, a second post on top) |
| 7 | Close and far away (LODs) | still one jamb, no full frame pops in, no floating lintel shadow |
| 8 | Walk and jump where the lintel and the other jamb would be; bump into the post | you pass through the empty parts; the post itself blocks |
| 9 | Save, quit to desktop, relaunch, load | the post is still there, same spot and look, still a post |

Record per row: pass / fail and one line on what you saw (a screenshot of rows 3, 6 and 7 helps).
If row 3 fails because the post sits in the middle of the tile or off the corner, say where it sat: the fix is one
offset number in `doorpost.js` (see DECISIONS, "DoorPost: origin-centred jamb").

## After (game closed)

1. Remove the three `zzDoorPost_P.*` files from `Paks`.
2. Put `dwmapi.dll` back if you use UE4SS.
3. Keep the copy world; the original world was never loaded with the pak.

Deferred (not part of this test): damage/repair/recycle and support checks, the remove-pak-and-load-the-copy
uninstall test (must pass before the pak stays installed or goes to DUBHCAIT), multiplayer.

## Owner-ask closure (rows of docs/plans/door-post.md)

Full per-row table: workspace `docs/plans/door-post.md` ("Closure evidence") and `dk-f024d475`.
Row 1 PASS, row 2 PASS, row 3 zero-touch PASS and the "reuse an existing name" part AMENDED by the owner to own name "Wooden Post" plus own icon (live-tested here), row 4 copy-world solo PASS.
Still OPEN under row 4: OBSIDIAN install (in progress), multiplayer test (dk-285849a4), remove-pak-and-reload uninstall test (dk-c6e1ef69). DUBHCAIT installed and hash-verified (bad=0, 12:12 AM CT); SKADI not included by owner decision.

Owner decision (relayed via Skippy, 2026-12-01, about 12:2x AM CT, from the owner's own choice card): "Door post: I waive the validator and the uninstall/reload test for this rollout. Record it as my decision and finish the sign-off and push." This waives the independent validator and the plan's remove-pak-and-reload requirement FOR THIS ROLLOUT ONLY. The uninstall/reload test stays OPEN (dk-c6e1ef69, now P2), as do OBSIDIAN install and the multiplayer test (dk-285849a4).
