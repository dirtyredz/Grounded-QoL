# Releasing Grounded QoL

**Not released yet.** This file records how a release will be cut; nothing here has been done.

## Why there is no pak download in the repo

The paks are whole-asset overrides derived from the game's own assets. A release must not ship game data in
the source repository. Two options, to be decided before the first release:

1. **Source-only releases:** users build the paks from their own install (current method, see the README).
2. **Binary release on a mod site or GitHub Releases:** only after checking that the built paks may be shared;
   the decision goes in [docs/DECISIONS.md](docs/DECISIONS.md).

## Steps for a release

1. Run the build against a stock-only Paks folder, on the current Steam build. Note the build id.
2. Run `scripts\test\solo-test.ps1` and the checks in [docs/TESTING.md](docs/TESTING.md) (host plus client).
3. Update [CHANGELOG.md](CHANGELOG.md) (one entry per version) and the build id in the README.
4. Tag `vX.Y.Z` on `main` and push. Pushing is always a separate, deliberate step.
5. If a binary release is allowed: zip `dist\zzGroundedQoL_P.*`, `dist\zzGroundedQoL_BP_P.*` and
   `scripts\install\install-paks.ps1`, and record SHA256 hashes in the release notes.
6. A game update means a rebuild and a patch release, never an old pak on a new build.

Repository: <https://github.com/dirtyredz/Grounded-QoL>
