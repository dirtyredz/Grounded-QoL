# Grounded QoL

A pak-only quality-of-life mod for **Grounded** (Steam app 962130, Unreal Engine 4.27). No UE4SS, no script
extender: two IoStore paks that change a handful of default values.

| Change | Stock | With this mod |
|---|---|---|
| Hauling capacity (carry slots) | 5 | 20 |
| Backpack (main inventory and chest backpack panel) | 40 slots, 4 rows | 50 slots, 5 rows (death pack 60) |
| Grass Plank / Weed Stem storage | 24 / 21 | 40 / 40 |
| Large Plank / Stem Pallet | 60 / 60 | 200 / 200 |
| Storage radius (craft from nearby chests) | 2000 | 20000 |
| Pallet build radius | 4000 | 20000 |
| Coziness check radius | 2000 | 4000 |
| Item stack sizes (all tiers except Single) | 1x | 4x (Single stays 1) |

Tested on **Steam build 18247588** in multiplayer (host and client), including the 4x stack sizes.

## What you get

Two pak sets, three files each (`.pak`, `.ucas`, `.utoc`):

- `zzGroundedQoL_P`: the four storage blueprints, coziness range and item stack sizes.
- `zzGroundedQoL_BP_P`: hauling capacity, the two radii and the 50-slot backpack (5 rows; the death pack holds 60),
  as patched copies of the stock player blueprint, death pack and backpack UI chunks.

Every player in a multiplayer game must install the same two sets. This matters most for the backpack: the slot count (MaxSize) is read per player and is not synced from the host, so a player without the paks stays at 40 slots and 4 rows.

## Install

The paks are not distributed as files in this repository. They are built from **your own** installed game, so
nothing from the game is redistributed. See [docs/TOOLS.md](docs/TOOLS.md) for the two tools you need
(retoc, UAssetGUI) and Node.js, then:

```powershell
# Needs a Paks folder with no zz*/Hauling* paks: point -GameDir at a stock-only copy (see docs/GOTCHAS.md).
powershell -File scripts\pak\build-groundedqol.ps1 -GameDir "<GameDir>"
powershell -File scripts\install\install-paks.ps1 -GameDir "<GameDir>"
```

`<GameDir>` is your Grounded install folder, for example `C:\Program Files (x86)\Steam\steamapps\common\Grounded`.
Add `-DryRun` to either script to see the plan without changing anything. `install-paks.ps1` copies the six pak
files into `<GameDir>\Maine\Content\Paks` and verifies each by SHA256.

## Uninstall

```powershell
powershell -File scripts\install\install-paks.ps1 -GameDir "<GameDir>" -Undo
```

This deletes exactly the six `zzGroundedQoL*` files from `Paks`. (From a repo checkout, `scripts\install\install-paks.ps1 -Undo` is the same command; add `-DryRun` to preview.)

**Before uninstalling, empty backpack slots 41-50 into a chest.** The stock game has 40 slots; what happens to
items left in 41-50 after removal is not yet measured (check V6, see [docs/BACKPACK-TEST.md](docs/BACKPACK-TEST.md); the result goes here). All players
remove the mod together.

## Optional: turn off depth of field and motion blur (per PC)

The in-game graphics menu only offers low/medium/high for depth of field (no Off), so distant or close objects
can look blurry. This is the community-known `Engine.ini` method; it is **not** carried in the paks and it only
affects the PC it is run on. With Grounded closed:

```powershell
powershell -File scripts\install\install-paks.ps1 -NoDepthOfField            # add -DryRun to preview
powershell -File scripts\install\install-paks.ps1 -NoDepthOfField -Undo      # remove exactly what it added
```

It adds `r.DepthOfFieldQuality=0` and `r.DefaultFeature.MotionBlur=0` under `[/script/engine.renderersettings]`
in `%LOCALAPPDATA%\Maine\Saved\Config\WindowsNoEditor\Engine.ini` (override with `-EngineIni <path>`), after
saving `Engine.ini.bak-nodof` next to it. No pak files or game folder are needed, running it twice changes nothing,
and the reticle and every other graphics setting are left alone. It refuses if either key is already set (merge by hand).

## Optional: triangle crosshair (per PC)

A separate pak, `zzGroundedQoL_Crosshair_P`, replaces the reticle with a white upward triangle with a 4 px black
outline, its tip on the aim point. It is a client-side cosmetic: each player chooses for their own PC, and it is
never part of the main install. It works with the in-game **Reticle Size** and **Reticle Opacity** options (the stock
default opacity of 0.2 is very faint; raise it from low values). It changes only texture pixels plus in-place edits of
`UI_Crosshair`, and it also changes the look of the turret reticle.

```powershell
powershell -File scripts\pak\build-crosshair.ps1 -GameDir "<GameDir>"                  # stock-only Paks copy, like the main build
powershell -File scripts\install\install-paks.ps1 -Crosshair -GameDir "<GameDir>"        # add -DryRun to preview
powershell -File scripts\install\install-paks.ps1 -Crosshair -Undo -GameDir "<GameDir>"  # removes only the crosshair pak
```

## Optional: free placement (experimental, per PC)

A separate pak, `zzGroundedQoL_FreePlace_P`, loosens the terrain-penetration limits for buildables that inherit the
default, so they can be placed more freely. It is experimental and may do nothing for pieces that carry their own
settings, such as ladders. It is never part of the main install; the pak files are not in this repo yet (the tooling
is not promoted), so they are provided separately: put them in `dist\` or pass `-PakDir`. To compare on and off, close
the game, then run one of:

```powershell
powershell -File scripts\install\install-paks.ps1 -FreePlace          # on (add -DryRun to preview)
powershell -File scripts\install\install-paks.ps1 -FreePlace -Undo    # off: removes only the free placement files
```

## Optional: Wooden Post (experimental, every player)

A separate pak, `zzDoorPost_P`, adds a "Wooden Post" building (one door-frame jamb, 1 Weed Stem, Structure > Passages) that snaps to corners like a pillar. Live-tested solo only; not part of the main install, not released, and it conflicts with `zzGroundedQoL_FreeSlope_P` (both write the building tables). Build with `scripts\pak\build-doorpost.ps1` (stock-only Paks copy); test steps in [docs/DOORPOST-TEST.md](docs/DOORPOST-TEST.md). Every player in multiplayer would need it, and the uninstall behaviour with a placed post is not yet tested.

## Optional: free slope (experimental, per PC)

A separate pak, `zzGroundedQoL_FreeSlope_P`, raises `MaxSlope` from 20 to 360 in 7 building tables, so the Too Steep
block no longer stops placement on steep ground. Tested in game. The host probably re-checks placement, so install it
on every PC in a multiplayer session. Ladder ground-snap (Ctrl+Z) is native code and not possible pak-only. It is never
part of the main install; the pak files are provided separately (put them in `dist` or pass `-PakDir`). Close the
game, then run one of:

```powershell
powershell -File scriptsinstallinstall-paks.ps1 -FreeSlope          # on (add -DryRun to preview)
powershell -File scriptsinstallinstall-paks.ps1 -FreeSlope -Undo    # off: removes only the free slope files
```

## Compatibility

- **UE4SS and other mods that set the same values** (for example an orax-style QoL script): disable them while
  testing, or they mask whether these paks work.
- **Hauling_P** and any other pak that overrides `BP_SurvivalPlayerCharacter` conflicts with
  `zzGroundedQoL_BP_P`; do not install both. Hauling_P also crashed on world load with this game build.
- **Game patches:** the paks override whole assets. After any Grounded update, rebuild them; the build script
  refuses to run if the stock values are not what it expects.
- Pak-only mods such as AutoPickUp and Achievement Enabler load alongside without issue.

## Documentation

[STRUCTURE.md](STRUCTURE.md) (where things live) | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (how a Grounded pak mod
is built) | [docs/GOTCHAS.md](docs/GOTCHAS.md) | [docs/TESTING.md](docs/TESTING.md) | [docs/DOORPOST-TEST.md](docs/DOORPOST-TEST.md) | [docs/DECISIONS.md](docs/DECISIONS.md) |
[docs/ROADMAP.md](docs/ROADMAP.md) | [CHANGELOG.md](CHANGELOG.md) | [RELEASING.md](RELEASING.md)

## License

MIT, see [LICENSE](LICENSE). Repository: <https://github.com/dirtyredz/Grounded-QoL>. Grounded is a trademark of its
owners; this project is unofficial and contains no game assets.
