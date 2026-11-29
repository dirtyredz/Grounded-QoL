# ARCHITECTURE - how a Grounded pak mod works

For where files live see [../STRUCTURE.md](../STRUCTURE.md).

## The game

Grounded (Steam 962130, build 18247588, 1.4.7.x) is Unreal Engine 4.27 with **IoStore** containers:
each container is a `.pak` stub plus `.ucas` (data) and `.utoc` (index), with a shared
`global.utoc/.ucas`. Base content is `pakchunk0-WindowsNoEditor`. There is no official mod support.

## Pak mods versus script mods

- **Pak mods** (no loader): a container whose assets replace base assets of the same path. It loads
  later than base by name order, so ours are named `zz*_P`. Works for host and client; every player needs
  the same pak.
- **UE4SS Lua mods**: need UE4SS loaded via a `dwmapi.dll` proxy or injection. UE4SS auto-loaded on a
  multiplayer host is known to crash Grounded.

This mod is pak-only, to drop the UE4SS dependency.

## Build pipeline

```
game Paks dir --retoc to-legacy--> legacy .uasset/.uexp --UAssetGUI tojson--> JSON
   JSON --patch-qol.js (edit values / add property / scale map)--> JSON --UAssetGUI fromjson--> legacy assets
   legacy assets --retoc to-zen--> zzGroundedQoL_P.pak/.ucas/.utoc

   stock BP chunk --transplant-bp.js (in-place value edits)--> zzGroundedQoL_BP_P.pak/.ucas/.utoc
   (BP_SurvivalPlayerCharacter is never put through to-zen)
```

- Extract: `retoc to-legacy --version UE4_27 -f <name> "<Paks dir>" <out>` (the Paks **directory** is the
  input; `global.utoc` is required).
- Dump/load: `UAssetGUI tojson|fromjson <in> <out> VER_UE4_27`. No `.usmap` needed: assets use tagged
  (versioned) properties.
- Pack: `retoc to-zen --version UE4_27 <legacy dir> <name>_P.utoc`.
- Transplant: `tools/pak/transplant-bp.js` reads the stock zen chunk of `BP_SurvivalPlayerCharacter`, edits
  three same-size values in place (hauling Capacity, StorageRadius, TypeRestrictedStorageRadius), writes a new
  container header under the new container id, packs it with `retoc pack-raw` and verifies the result.
- A whole-asset override must be regenerated from the current game assets after every game patch, so the build
  is a script (`scripts/pak/build-groundedqol.ps1`), never a hand edit. It checks the stock baseline values
  first and stops if they differ.
- The read-back step runs `to-legacy` + `tojson` on the built `zzGroundedQoL_P` and asserts every patched value.
