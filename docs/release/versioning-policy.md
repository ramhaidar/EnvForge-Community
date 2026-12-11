# Versioning Policy — Proposal

Status: **proposal, not applied**. The suffix scheme below is not adopted; version bumps need the
owner's approval. The numeric base is no longer inferred from `package.json` alone: the verified
upstream commit for it lives in `docs/development/upstream-sync.json`, and a version bump that does
not advance that record fails `corepack yarn check:upstream-sync`.

## The problem

EnvForge Community is a fork of FlyEnv `4.21.1`. Two numbers matter and they are not
the same number:

1. which upstream source the fork is based on, and
2. which EnvForge release this is.

If the fork reuses the upstream number alone, `4.21.1` cannot distinguish "the first
EnvForge release" from "the third rebuild of the same base". If the fork invents its
own number, users cannot tell which upstream base it tracks.

## Proposed scheme

```
<upstream-base> [-community.<n>]
```

| Case | Version | Tag | Example |
| --- | --- | --- | --- |
| First EnvForge release on upstream `4.21.1` | `4.21.1` | `v4.21.1` | this candidate |
| Fork-only fix on the same upstream base | `4.21.1-community.2` | `v4.21.1-community.2` | a branding fix |
| New upstream base | `4.22.0` | `v4.22.0` | upstream ships 4.22.0 |

Rules:

1. The numeric prefix always equals the upstream base version, so the base is readable
   from the version alone.
2. The first release on a new base carries no suffix; later rebuilds of the same base
   add `-community.<n>` with `n` starting at 2.
3. `package.json.version` is the single source of truth. `electron-builder`
   `buildVersion` is inherited from the production config and must not diverge.
4. Artifact names follow `EnvForge-Community-{Setup,Portable}-<version>.exe`.
5. Tags are `v<version>`, created only by the gated release workflow, only with the
   owner's approval.
6. Every release note names the upstream base commit or tag it was built from.

## Consequences to accept

- A semver pre-release suffix (`-community.2`) sorts **below** the plain version, and
  some tools treat it as a beta. That is deliberate: a fork revision is not a new
  upstream release.
- Windows file-version resources will show the suffixed string; the About page shows
  `app.getVersion()`, so it will match.
- Upstream compatibility claims must be stated per base version, never as
  "EnvForge is FlyEnv 4.x".

## What must change to adopt this

1. Owner approves the scheme.
2. `package.json.version` stays `4.21.1` for the first release (no change needed).
3. For the next release, bump `package.json.version` to the agreed string; the release
   workflow already refuses to build when its `version` input does not match
   `package.json`.
4. Record the upstream base in the release note template.

Nothing here changes how the app behaves at runtime.
