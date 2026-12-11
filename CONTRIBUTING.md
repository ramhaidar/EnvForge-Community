# Contributing

## Scope of this fork

EnvHarbor Community is a Windows 11 x64 fork. Pull requests that add macOS or Linux
distribution under the EnvHarbor identity are out of scope; the upstream project still
supports those platforms. Docker must stay optional: no feature may require it.

## Ground rules

1. **Do not weaken a security test to make a build green.** If a test fails, fix the
   code or explain why the test encoded a wrong expectation, in the pull request.
2. **Do not perform a global `FlyEnv` → `EnvHarbor` replacement.** Branding is applied
   through `src/shared/community-branding.ts` and the classification map in
   `scripts/fixtures/branding-classification.ts`. Upstream attribution, official
   licensing text, helper binary names, certificate names, and internal identifiers
   stay as they are.
3. **Do not change official activation, plugin integrity, install tokens,
   safeStorage/DPAPI, archive hardening, redirect policy, or official catalogue
   authorisation.** These are not fork surface.
4. **The project licence is BSD 3-Clause in `LICENSE`, `package.json` and
   `AGENTS.md`; keep the three in agreement.** Changing it is an owner decision,
   tracked in `docs/release/license-inventory.md`.
5. **Keep `release-community/` out of version control** and never commit build
   artifacts, logs, or machine-specific paths.
6. **Add translated strings through the locale files**, then regenerate assets; do
   not add English-only text to a component.

## Before opening a pull request

```bash
yarn test:community         # must pass
yarn test:plugin-policy     # must pass
yarn lint                   # if you touched renderer or main code
yarn build:win:community    # proves the helper and packaging still work
```

If you touch branding, also run:

```bash
yarn test:community-locale-branding   # every shipped locale
yarn test:community-branding-assets   # icon ladder, ICO frames, installer graphics
```

## Commit messages

Short, imperative subject; body explains why. Do not describe a change as "verified"
unless you ran the command in that commit and it passed. `NOT RUN` and `BLOCKED` are
acceptable results; a false `PASS` is not.

## Reporting a defect

Include the artifact name and version, whether you installed or ran the portable exe,
the affected module, the exact steps, and the log excerpt from
`EnvHarbor-Community-Data/logs/`. Redact paths that contain your user name.
