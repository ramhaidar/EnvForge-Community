# Verification checklist

- [ ] Packaged app ignores all smoke-only controls; normal authorization and HTTPS rules intact.
- [ ] Smoke install/verify both use the same owned temporary runtime root; all derived paths confirmed.
- [ ] No unrelated Electron process killed.
- [ ] Exact source URL used by both smoke install and legacy update fallback.
- [ ] Electron package resolves to existing v39.8.10 local executable.
- [ ] Immediate useful failure when launch fails; no needless 90-second timeout.
- [ ] All original lifecycle checkpoints pass; full stdout/stderr and exit code recorded.
- [ ] Current Windows community artifact built and inspected.
- [ ] Packaged node-pty terminal command and close verified.
- [ ] Packaged Sharp actual compression path and output verified.
- [ ] Native Redis module init/start/PING/stop/PID exit/logs verified without Docker.
- [ ] Concurrent official/community data paths verified or explicitly blocked.
- [ ] Relevant regressions rerun; `git diff --check` passes.
- [ ] No unauthorized commits or unrelated changes; all outstanding technical and legal gates reported.
