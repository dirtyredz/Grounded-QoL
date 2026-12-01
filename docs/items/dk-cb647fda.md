---
id: dk-cb647fda
type: task
created: 2026-12-01
status: todo
since: 2026-12-01
area: doorpost
priority: P2
rank: zzzn
parent:
fixes: []
blocked_by: []
relates: []
---
# Split text-icon.js: string-table vs texture-package modules

Structure review (componentization lens): tools/pak/doorpost/text-icon.js combines string-table editing (makeText/verifyText) and Texture2D package construction (makeIcon/verifyIcon) only because both give the building its identity. Split into two modules composed by doorpost.js. Behaviour-preserving; do not rebuild the shipped pak.
