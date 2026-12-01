---
id: dk-53ffe3df
type: task
created: 2026-12-01
status: todo
since: 2026-12-01
area: doorpost
priority: P2
rank: zzz
parent:
fixes: []
blocked_by: []
relates: []
---
# Split doorpost.js: move Zen inspection/repair into its own module

Structure review (componentization lens): tools/pak/doorpost/doorpost.js is ~724 lines mixing DoorPost asset semantics/orchestration with Zen binary parsing, import-map inspection, arc repair, process execution and CLI dispatch. Extract the Zen inspection/repair operations (fix-arcs, import-map and arc checks) into one container module; doorpost.js keeps the asset spec and orchestration. Do not rebuild the shipped pak as part of this: output is non-deterministic; verify with the existing verify step on the shipped trio.
