---
id: dk-7df9ca04
type: feature
created: 2026-11-30
status: done
since: 2026-11-30
area: pak
priority: P2
rank: y
parent:
fixes: []
blocked_by: []
relates: []
---
# Backpack 50 slots, 5 rows (Slice A: main inventory + chest panel)

﻿Backpack 40 -> 50 slots (5 rows of 10) on the main inventory and the shared chest backpack panel; death pack 60. Slice A of docs plan backpack-50 (Grounded root repo docs/plans/backpack-50.md).

Evidence record:
- Build/installed SHA: mod commit 2d711a2 (branch backpack-50, fast-forwarded into main), Steam build 18247588, built 2026-11-30 20:01.
- Symptom reproduced (baseline): stock game = 40 slots / 4 rows on the main inventory and the chest backpack panel.
- Paks (SHA256), dist\ of the build:
  zzGroundedQoL_P.pak 75E7144577253917F6DA7312EF5E585B12FB728226A22B0938323751A6B555CD
  zzGroundedQoL_P.ucas C6030A1420FAD9F0FBC74F36E19646FA926C9B2ADE4F50F29172B87E92FD2282
  zzGroundedQoL_P.utoc CF72BFF7C6737103A84F8610EAE6A5D9AAD6545163D3C3B83C119E8E6DB10E6A
  zzGroundedQoL_BP_P.pak 75E7144577253917F6DA7312EF5E585B12FB728226A22B0938323751A6B555CD
  zzGroundedQoL_BP_P.ucas 74B2801D9640CA347FC2EBF643433BEE5C27ABA6950F77662C8ED1563ECF03FA
  zzGroundedQoL_BP_P.utoc DCF0188C448CB63320F6B0764E4D9A275FA5BD65DBC707C0CE32DD3C299E37D9
- Verified in game (owner, solo, Valhalla, 2026-11-30): main inventory shows 5 rows, chest shows 5 rows, chest description blocks fixed ("works and looks good, lets finalize it").
- NOT verified: V4 save/reload and full restart with items in 41-50, V5 death/recover with 50 items, V6 uninstall behaviour, station screens (Slice B), V8 multiplayer.
- Delivery: implemented + owner-verified (partial, see above); installed on Valhalla (hashes match dist\); DUBHCAIT, SKADI and OBSIDIAN pending (kids' PCs sync from DUBHCAIT via scripts/install/sync-kids-paks.ps1); not pushed, not released.
- Installed-hash note: every player must have the paks (MaxSize is per player, not synced).
