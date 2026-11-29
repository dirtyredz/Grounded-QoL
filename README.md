# Grounded QoL

A pak-only quality-of-life mod for **Grounded** (Steam app 962130, Unreal Engine 4.27). No UE4SS, no script
extender: two IoStore paks that change a handful of default values.

| Change | Stock | With this mod |
|---|---|---|
| Hauling capacity (carry slots) | 5 | 20 |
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
- `zzGroundedQoL_BP_P`: hauling capacity and the two radii (a patched copy of the player blueprint chunk).

Every player in a multiplayer game must install the same two sets.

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

This deletes exactly the six `zzGroundedQoL*` files from `Paks`.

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
is built) | [docs/GOTCHAS.md](docs/GOTCHAS.md) | [docs/TESTING.md](docs/TESTING.md) | [docs/DECISIONS.md](docs/DECISIONS.md) |
[docs/ROADMAP.md](docs/ROADMAP.md) | [CHANGELOG.md](CHANGELOG.md) | [RELEASING.md](RELEASING.md)

## License

MIT, see [LICENSE](LICENSE). Repository: <https://github.com/dirtyredz/Grounded-QoL>. Grounded is a trademark of its
owners; this project is unofficial and contains no game assets.
