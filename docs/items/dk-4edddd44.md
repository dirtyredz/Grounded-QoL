---
id: dk-4edddd44
type: task
created: 2026-12-01
status: todo
since: 2026-12-01
area: build
priority: P2
rank: zzzt
parent:
fixes: []
blocked_by: []
relates: []
---
# Shared pak-build helper under scripts/lib/ for UAssetGUI/step/JSON-dump duplication

Structure review (abstraction lens): scripts/pak/build-doorpost.ps1 (~line 98) duplicates UAssetGUI invocation, step handling and JSON dumping from scripts/pak/build-groundedqol.ps1 (~line 77). Extract a parameterized pak-build helper under scripts/lib/; leave asset-specific orchestration in each builder. Validate with -DryRun on both; do not rebuild shipped paks.
