# Build 20 — one consolidated request, not yet authorized

Build 20 is **NOT RUN**. This document is the request, nothing more; it does not authorize a build, a
commit, a push, a tag, a CI dispatch, an upload or a publication.

## 1. Why a build is needed

Row 4.8 (live packaged Redis port-collision UX) is the only Redis row still open, and it is open on packaged
evidence alone. Build 19 could not produce that evidence because of two source defects, both now fixed and
proven below the GUI:

1. A start that worked was reported as failed. Five of seven build-19 start attempts logged `failed to start`
   with `exit code: 0` while the service was listening and answering.
2. A real collision was refused but the message never named the port, so the notification, the Open
   Configuration path and the recovery flow could not be exercised.

## 2. What the build must contain

- `src/fork/module/Redis/RedisWindowsStart.ts` — `startWindowsRedisService`, the evidence-based coordinator.
- `src/fork/util/ServiceStart.ts` — the opt-in `deferExitOutcome` launcher outcome.
- `src/fork/module/Redis/RedisProcessOwnership.ts` — launch record requires PID and, when recorded, creation time;
  the record is cleared before each launch.
- `src/fork/module/Redis/RedisStartError.ts` — effective `port` directive, explicit-only collisions including the
  native Windows wording, occupancy corroboration for the generic MSYS2 message, bounded diagnostics.
- `src/fork/module/Redis/index.ts` — Windows delegation and record clearing.
- `scripts/redis-start-host-proof.ts` and the unit suites registered by the previous pass
  (`test:redis-windows-start`, `test:redis-port-collision`, `test:service-start-diagnostics`), already in both
  community workflows' Windows sweep.

The tree carrying these changes is uncommitted at `HEAD 5db15714922d5c8230f376bbf3cc899f0c9317ab`. A build from it
must record the exact revision it used, and a commit requires the owner's explicit word first.

## 3. What the build is for

Row 4.8's packaged re-test, nothing else:

1. Collision with an unrelated listener holding the port, in the GUI: the notification renders, names the port,
   and Open Configuration navigates.
2. Recovery: after freeing the port, a managed start succeeds and serves.
3. Lifecycle confirmation on the new binary: start, `PING`/`SET`/`SAVE`/`GET`, stop with no surviving process, and
   restart serving the same key, for MSYS2 8.12.2 and 7.4.11, plus a relocated root with spaces and non-ASCII.

## 4. What the request does not ask for

No Electron change, no `yarn.lock` change, no dependency change, no workflow redesign, no publication. The fifteen
mandatory suites already pass at this tree; the host proof already proves the runtime behaviour. The build exists
only to put the same code in front of the packaged GUI.

## 5. Decision requested

One consolidated answer:

- `BUILD_20=YES` — run one packaging build from the recorded revision, verify the artifacts and drive row 4.8's
  packaged re-test; or
- `BUILD_20=NO` — keep row 4.8 PARTIAL and the verdict BLOCKED, with the source fix recorded as proven below the GUI.

Every other gate (`PUSH`, `PL_ENDPOINT`, `HOST_VIRTUALIZATION`, `CI_DISPATCH`, `TAG`, `LEGAL_CLEARANCE`,
`K7_RELEASE_ENVIRONMENT`, `PUBLICATION_AUTHORIZED`) stays as the owner packet records it and is not implied by this
request.
