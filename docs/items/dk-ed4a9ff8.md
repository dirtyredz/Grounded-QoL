---
id: dk-ed4a9ff8
type: task
created: 2026-12-01
status: todo
since: 2026-12-01
area: doorpost
priority: P3
rank: zn
parent:
fixes: []
blocked_by: []
relates: []
---
# Door post: rebuilds are non-deterministic, ship the tested trio


retoc to-zen output differs between rebuilds of identical inputs. The live-tested trio (hashes in the Wooden Post outcome item and dist\zzDoorPost_P.build.txt) is the only thing to test further and ship; keep a copy outside dist (which is ignored and overwritten by any rebuild), record hashes in the release notes, and have install-paks verify against them if the post joins the install set. A rebuild means a new live test.
