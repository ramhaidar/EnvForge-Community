# Upstream synchronization record and procedure

Canonical, machine-readable checkpoint for the FlyEnv upstream that EnvHarbor Community is based on. `docs/development/upstream-sync.json` is the single mutable record; `scripts/check-upstream-sync.mjs` validates it. Read this before any upstream update, provenance investigation or release tied to an upstream update, together with `.codex/skills/envharbor-upstream-sync/SKILL.md`.

`docs/development/upstream-dev-guide.md` describes how to work on upstream code; it is not this procedure.

## Why a separate record exists

`package.json.version` says which EnvHarbor release this is. It does not say which upstream commits are inside it, and it has been wrong before: the fork shipped `4.21.1` while its history already contained 43 upstream commits past the `v4.21.1` tag. The record is version-controlled and self-contained, so provenance never depends on a local ref, a Git config, an agent's memory or a machine path.

## Record schema (schemaVersion 1)

| Field | Meaning |
| --- | --- |
| `upstreamRepository` | Fixed official URL, `https://github.com/xpf0000/FlyEnv.git`. A different URL is a finding, not a setting. |
| `integratedThrough` | The last verified checkpoint: `tag`, full 40-hex `commit`, `integrationMode` (`merge`, `reviewed-patches` or `baseline`), `integratedAt` (UTC), `envharborVersion`, `integrationCommits`. |
| `history` | Append-only entries. Each one records `previousUpstreamCommit`, `targetUpstreamTag`, `targetUpstreamCommit`, `integrationMode`, `integratedAt`, `recordedAt`, `envharborVersion`, `integrationCommits`, `dispositions` and the exception ids it relies on. |
| `dispositions` | `accepted`, `equivalent`, `adapted`, `deferred`, `excluded`. Every material upstream change lands in exactly one. |
| `exceptions` | Top-level list with `id`, `scope`, `subject`, `reason`, `disposition`, `followUp`. A history entry may only cite an id that exists here. |

Rules the validator enforces:

1. `schemaVersion` is `1` and `upstreamRepository` is the canonical URL.
2. Every commit is a full 40-character lowercase SHA. Abbreviated SHAs, tag-object hashes and branch names are rejected.
3. The first history entry has `previousUpstreamCommit: null`; every later entry's `previousUpstreamCommit` equals the previous entry's `targetUpstreamCommit`.
4. The last history entry's tag and commit equal `integratedThrough.tag` and `integratedThrough.commit`.
5. The numeric part of `integratedThrough.tag` and the last entry's `envharborVersion` equal the `package.json` version. A version-only bump therefore fails until a matching integration record exists. A `-community.<n>` suffix does not change the upstream base.
6. Every cited exception id exists and has a non-empty reason.
7. `--verify-git` additionally proves, from local objects only, that each recorded commit exists, that a recorded target descends from its predecessor and that a `merge` target is an ancestor of its `integrationCommits`. Missing objects are reported as unverified, never as verified — a shallow checkout must not pass.
8. `--require-tag <tag>` fails unless `integratedThrough.tag` equals it; the release workflow passes `v<version>` so release admission needs the matching upstream base.

## Running an update

```bash
git ls-remote upstream 'refs/tags/v<tag>' 'refs/tags/v<tag>^{}'
git fetch --no-tags upstream refs/tags/v<tag>:refs/upstream-releases/flyenv/v<tag>
git rev-parse 'refs/upstream-releases/flyenv/v<tag>^{commit}'
git merge-base --is-ancestor <recorded-sha> <target-sha>
git log --oneline <recorded-sha>..<target-sha>
git diff --stat <recorded-sha> <target-sha>
```

Then integrate on a separate branch (`integration/flyenv-v<tag>`), review every change against the module and failure boundaries, run the owning suites, append one history entry, set `integratedThrough` in a metadata commit after the content commit, and validate:

```bash
corepack yarn check:upstream-sync --verify-git --require-tag v<tag>
corepack yarn test:upstream-sync
```

The upstream tag is never imported into this repository's release namespace and is never pushed. The EnvHarbor release tag points at EnvHarbor's reviewed commit.

## What is not an integrated checkpoint

A fetched ref, a pending merge, an open conflict, a version bump, a green CI run or a release tag is not an integration. If a material upstream change is excluded or deferred, the checkpoint stays where it is and the attempt is recorded in the existing handoff. Intentional fork adaptations and equivalent changes may still be verified; undocumented missing changes may not.

## Deferred changes stay deferred until the lockfile says otherwise

A recorded exception is a commitment, not a footnote. `dependency-bumps-deferred` carries an `inventory` of every dependency the checkpoint passed over (resolved version in this tree, version upstream asked for, reason, advisory status, compatibility risk, required future action) and an `observations` list of vulnerable packages that are *not* part of the upstream delta, so a later reader cannot mistake one for the other.

Rules for a later sync:

1. Read the inventory before planning the update. A deferred entry does not expire because the checkpoint advanced; it expires only when `yarn.lock` records the fixed version.
2. Never mark the entry resolved because a newer upstream release moved past it. Check the resolved version, not the tag.
3. If the entry records `security.applicable: true`, treat it as an open release blocker until the resolved version is at or above `security.patchedIn`, and say so in the release documents rather than in a commit message only.
4. When the deferred work is finally done, supersede the entry in the same commit that regenerates `yarn.lock`: set `disposition: "resolved"` and add a `resolution` block (`resolvedAt`, `audit`, `rangeChanges`, `after`, `residual`). Keep the original `reason`, `followUp` and `inventory` — they are the history of why the deferral existed. Do not delete the entry, and do not advance `integratedThrough`: this is fork-local work.
5. A `resolved` disposition is only valid with evidence. The validator requires one `after` entry per closed package with the version the lockfile now resolves and the advisory count left on it, rejects the entry when any count is above zero, and requires `residual` for everything that stays open. `test:upstream-sync` re-reads the committed record against the committed `yarn.lock` and `package.json`, so a resolved entry cannot drift from the graph it claims.
6. `package.json` `resolutions` are not a way to close a deferral in this toolchain. The installed Yarn Classic ignores them here: isolated probes asked for a forced downgrade and an exact-match override and both resolved to the newest version inside the requesting range anyway. Close a gap by changing a declared range or by upgrading the consumer package, and prove it in the lockfile.

2026-12-11 state: the deferred work landed. `tar` ^8.0.2 resolves 8.1.7, `vite` ^6.4.5 resolves 6.4.6, `engines.node` is `^22.17.0 || >=24.2.0`, and `js-yaml` 3.15.3/4.3.3 and `ip-address` 10.7.7 were re-resolved from ranges that already allowed the patch. Still open, and listed under `resolution.residual`: `tar` 7.5.24 inside `electron-builder` and `node-gyp` (22 advisories; no reachable consumer takes tar 8), `brace-expansion` 1.1.22/2.1.8/5.0.9 (fixed only from 5.0.10, which needs `minimatch` 11 and `glob` 14), `electron` 39.8.10 (12 advisories, no 39.x fix), and the inherited advisories on `shell-quote`, `@xmldom/xmldom`, `dompurify`, `zod`, `minimatch`, `glob`, `css-what`, `uuid`, `compression`, `@vue/server-renderer`, `extract-zip`, `ip`, `private-ip` and `postcss-selector-parser`.

## Registry notes

`refs/upstream-releases/flyenv/*` are local-only refs created by the fetch above. They are not pushed and are not part of the release namespace. The repository also still carries the historical lightweight upstream tags inherited from the original clone (`v4.8.*` through `v4.21.2`); `v4.21.2` there points at FlyEnv's commit, not at an EnvHarbor release. A future EnvHarbor release tag with the same name would have to replace it deliberately, with owner authority.
