---
id: dk-0c4ac63f
type: task
created: 2026-11-30
status: wip
since: 2026-12-08
area: pak
priority: P2
rank: z
parent:
fixes: []
blocked_by: []
relates: []
---
# Backpack Slice B: 7 station screens to 5 rows

PlayerInventoryGrid/PlayerInventory MaxRows 4 -> 5 in UI_DisplayCase (export 103), UI_GardenInterface (235), UI_ItemProcessingInterface (121), UI_PetHomeInterface (161), UI_ProductionInterface (105), UI_RecycleInterface (85), UI_WaftInterface (147), plus a slot-offset fix only where the 5th row clips. Plan: Grounded root docs/plans/backpack-50.md Slice B. Includes check V7 (each screen shows 5 clean rows, station panels intact). Station screens still show 4 rows after Slice A. Use the same transplant tool as Slice A (tools/pak/transplant-bp.js).

## Notes

### 2026-12-09T05:56:15.637Z · open · agent

station-5row branch: transplant table now covers all 7 stations (Drying Rack = UI_ItemProcessingInterface); --check passes. Not yet built or seen in game; Pet Home overlap unknown.
