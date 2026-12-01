---
id: dk-ebfe7dc2
type: task
created: 2026-11-30
status: todo
since: 2026-11-30
area: tools
priority: P2
rank: zy
parent:
fixes: []
blocked_by: []
relates: []
---
# Extract shared zen-transplant mechanics into tools/pak/zen-transplant.js

Extract shared zen-transplant mechanics (parseZen, storeEntries, mkHeader, container-id pass, verify) from transplant-bp.js and transplant-crosshair.js into tools/pak/zen-transplant.js; the copies have drifted (u64 sort of header ids and offs=0 for empty imports exist only in the crosshair copy). Do before the next transplant pak.
