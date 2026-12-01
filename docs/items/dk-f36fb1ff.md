---
id: dk-f36fb1ff
type: task
created: 2026-11-29
status: todo
since: 2026-11-29
area: docs
priority: P2
rank: w
parent:
fixes: []
blocked_by: []
relates: []
---
# P2 follow-up batch from the first review

One small commit, then push with its own review: (1) docs/GOTCHAS.md ~79-80: install-paks.ps1 compares each source file with its copy by SHA256, it does not verify against release hashes; reword. (2) scripts/pak/build-groundedqol.ps1:79: Start-Process -ArgumentList array does not quote paths with spaces under PS 5.1; quote each argument. (3) tools/pak/transplant-crosshair.js:35-36: clear error when the stock .utoc has no ContainerHeader line (as transplant-bp.js:34). (4) docs/GOTCHAS.md: never to-zen a parent-class blueprint (BP_BaseBuilding): to-zen splits the single export bundle, every stock child waits on bundle 0, UE dies with "Can't find ClassConstructor ... BP_BaseBuilding_C" at startup; use the chunk transplant. Optional: root STRUCTURE note on switch-to-pak overlap is done.
