# Community data migration (EnvForge → EnvHarbor)

The community edition stores its data in a directory named after the product, so the EnvHarbor build starts from an empty root and does not read an EnvForge-era root automatically:

| Build | Installed | Portable |
| --- | --- | --- |
| EnvForge Community (builds 15–21) | `%APPDATA%\EnvForge-Community` | `EnvForge-Community-Data\` beside the exe |
| EnvHarbor Community (build 22+) | `%APPDATA%\EnvHarbor-Community` | `EnvHarbor-Community-Data\` beside the exe |

Nothing migrates on its own. This page is the supported offline procedure: an opt-in copy, a verification checklist, and a one-step rollback. The copy is deliberately conservative — it never moves, never merges, and refuses anything that is not the exact documented case.

## Before you start

1. Close the EnvForge build **and** the EnvHarbor build, including the tray icon and any running services they started. A running process keeps writing to the old root.
2. Back up the old root by copying it somewhere else (`EnvForge-Community` → `EnvForge-Community.backup`). The migration tool never modifies the source, but a backup is still the first step.
3. Decide the destination. It must be a **new or empty** directory that is neither the source nor inside it. The tool refuses to merge into an existing populated root, because merging two settings trees silently produces a broken configuration.
4. If you set `ENVFORGE_COMMUNITY_DATA_ROOT` or `ENVHARBOR_COMMUNITY_DATA_ROOT`, remove the override or make sure it does not point at either directory involved in the copy: the tool refuses to read from or write into a configured root.

## Procedure

The tool is `scripts/community-data-migration.ts`. It is developer/repository tooling, not part of the application: the packaged app never calls it, and nothing runs it automatically.

Dry run first. It validates the case and prints what would be copied, writing nothing:

```bash
corepack yarn migrate:community-data --from "%APPDATA%\EnvForge-Community" --to "%APPDATA%\EnvHarbor-Community"
```

Portable install: use the two sibling directories instead.

```bash
corepack yarn migrate:community-data --from "D:\Portable\EnvForge\EnvForge-Community-Data" --to "D:\Portable\EnvHarbor\EnvHarbor-Community-Data"
```

If the dry run is accepted, run it again with `--apply`:

```bash
corepack yarn migrate:community-data --from "%APPDATA%\EnvForge-Community" --to "%APPDATA%\EnvHarbor-Community" --apply
```

What `--apply` does:

1. Copies every file to the destination, recreating the directory structure.
2. Re-reads every copied file and compares its SHA-256 and size with the source. A mismatch aborts with the failing path.
3. Writes `MIGRATION.json` in the destination: schema `envharbor-data-migration/v1`, source and target paths, timestamp, file count, total bytes, and a per-file hash list. Keep it; it is the record of what was copied.
4. Leaves the source exactly as it was.

It does **not** rewrite absolute paths stored inside the copied settings. If your site roots, language-project paths, or downloaded runtimes pointed inside the old root, update them in the UI after the first start (see the caveat in [portable.md](portable.md)).

## Verification checklist

Run the EnvHarbor build, then confirm:

- [ ] The window opens and the module list matches the old install; no first-run module picker appears.
- [ ] Settings you had changed are present (theme, ports, module visibility).
- [ ] Sites, hosts entries and language projects are listed and start; the diagnostics pane shows the config path under the **new** root.
- [ ] Services start on their configured ports. Redis regenerates its config for the new root on start.
- [ ] `MIGRATION.json` exists in the new root and its `files` count matches the destination file count.
- [ ] Logs from the old install are readable in the new `logs` directory.

Not carried over, by design:

- Plugin install state that the community plugin policy must re-verify. Re-install plugins through the UI so provenance and admission checks run against the new root.
- Windows trust-store certificates and hosts entries. Those are per-machine actions, not data-root files; re-add them explicitly if you need them.
- Anything that was outside the data root (external site directories, downloaded archives you moved elsewhere).

## Rollback

The destination is a copy, so rollback is deletion:

1. Close the EnvHarbor build.
2. Delete the destination directory created by the migration.
3. Start the EnvForge build again. Its root was never touched and still works.

If you already started EnvHarbor and it created files in the destination, deleting the destination discards only those new files; the old root remains the authoritative copy until you delete it yourself.

## Refused cases (fail closed)

The tool stops with a message instead of guessing when:

- `--from` is not named `EnvForge-Community` or `EnvForge-Community-Data`, so a `Documents` folder is never copied.
- `--from` does not contain at least one of `config`, `logs`, `server`, `plugins`, `env`, so an unrelated folder is never copied.
- `--from` is empty, is not a directory, or is a relative path.
- `--to` is an official or legacy root: `FlyEnv`, `FlyEnv-Data`, `PhpWebStudy`, `PhpWebStudy-Data`, `EnvForge-Community`, `EnvForge-Community-Data`.
- `--from` and `--to` are the same path, or one is inside the other.
- `--to` already contains files. There is no merge mode.
- Either path coincides with, contains, or sits inside `%APPDATA%\FlyEnv`, `%APPDATA%\PhpWebStudy`, or a configured `ENVHARBOR_COMMUNITY_DATA_ROOT` / `ENVFORGE_COMMUNITY_DATA_ROOT`.

## Evidence status

The procedure and its refusals are covered by `scripts/community-data-migration-test.ts` (`corepack yarn test:community-migration`), which runs entirely on disposable temporary directories: a dry run writes nothing, an apply reproduces every source byte, the source is unchanged afterwards, rollback by deletion is safe, and each refusal above is asserted.

That is a test of the tool, not an acceptance run of a packaged EnvHarbor build. Migrating a real installation with real services is still part of the build-22 acceptance matrix and is recorded there as not yet executed.
