---
id: dk-ac534b7a
type: task
created: 2026-11-29
status: todo
since: 2026-11-29
area:
priority: P2
rank: n
parent:
fixes: []
blocked_by: []
relates: []
---
# Pallet visuals match raised capacity (add Storage sockets)

Goal: make the pallet show as many planks/stems as its raised capacity. Finding: visible stack = named sockets Storage0000.. on the pallet static meshes (Art/Items/Buildings/Storage_Haulable), matching stock capacity 24/21/60/60; Capacity-only pak probably leaves the visual capped. PARTIAL pak-feasible: add StaticMeshSocket exports + Sockets array + name-map entries on the 4 meshes (maybe *_Combined too); Tier3 at 200 needs a wider layout. Estimate 0.5-1 day plus a solo in-game pass. FIRST STEP: install the Capacity-only pak and fill a plank pallet past 24 to see what items 25+ do; that decides if the socket edit is needed.
