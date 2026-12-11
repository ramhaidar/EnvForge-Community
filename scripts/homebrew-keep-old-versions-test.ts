// Focused coverage for the v4.21.2 Homebrew "keep or clean old versions" choice: which Cellar
// the operation may touch, and what the runner is told. Platform-native paths so it also runs on
// Windows, where the older admission fixture uses POSIX paths.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HomebrewOperationCoordinator } from '../src/main/core/HomebrewOperationCoordinator'
import type { BrewFormulaSnapshot } from '../src/fork/module/Brew/UpgradeTypes'

const root = mkdtempSync(join(tmpdir(), 'eh-brew-keep-'))
const cellar = join(root, 'Cellar')
const rack = join(cellar, 'php')
const otherRack = join(cellar, 'php@8.3')

const service = (version: string, directory: string) => ({
  module: 'php',
  item: {
    bin: join(directory, version, 'bin', 'php'),
    path: join(directory, version),
    version,
    enable: true,
    run: true,
    running: false,
    num: 85,
    typeFlag: 'php' as const,
    pid: version === '8.5.7' ? '123' : '456'
  }
})

const snapshot = (): BrewFormulaSnapshot =>
  ({
    identity: { bin: join(root, 'bin', 'brew'), prefix: root, cellar, arch: 'arm64' },
    formula: 'homebrew/core/php',
    fingerprint: 'v1',
    affectedRacks: [rack],
    kegs: [join(rack, '8.5.7')],
    eligible: true
  }) as BrewFormulaSnapshot

type Call = { action: string; keepOldVersions: boolean | undefined; racks: string[] }

function harness(running: ReturnType<typeof service>[]) {
  const calls: Call[] = []
  const coordinator = new HomebrewOperationCoordinator({
    inspect: async () => snapshot(),
    running: () => structuredClone(running),
    idle: async () => {},
    run: async (id, action, plan, _progress, keepOldVersions) => {
      calls.push({ action, keepOldVersions, racks: [...plan.affectedRacks] })
      return { operationId: id, action, outcome: 'succeeded', logs: '' }
    }
  })
  return { coordinator, calls }
}

const close = (a: string, b: string) => join(a) === join(b)

// Keeping old versions: the operation stays scoped to the formula's own rack.
{
  const running = [service('8.5.7', rack)]
  const { coordinator, calls } = harness(running)
  const preview = await coordinator.prepareUpgrade('php', 'homebrew/core/php')
  assert.equal(preview.targets.length, 1)
  const begun = await coordinator.beginUpgrade(preview.previewId)
  assert.deepEqual(
    begun.targets.map((target) => target.module),
    ['php']
  )
  running.length = 0
  const result = await coordinator.execute(begun.operationId)
  assert.equal(result.outcome, 'succeeded')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].keepOldVersions, true)
  assert.ok(calls[0].racks.every((entry) => close(entry, rack)), 'the rack set is unchanged')
}

// Cleaning old versions: the operation may reach the whole Cellar, so it needs it idle.
{
  const running = [service('8.5.7', rack), service('8.3.1', otherRack)]
  const { coordinator, calls } = harness(running)
  const preview = await coordinator.prepareUpgrade('php', 'homebrew/core/php')
  assert.equal(preview.targets.length, 1, 'only the formula rack service is a stop target')
  await assert.rejects(
    coordinator.beginUpgrade(preview.previewId, false),
    /Stop other running Homebrew services before allowing automatic cleanup/
  )
  running.length = 1
  const begun = await coordinator.beginUpgrade(preview.previewId, false)
  running.length = 0
  const result = await coordinator.execute(begun.operationId)
  assert.equal(result.outcome, 'succeeded')
  assert.equal(calls.length, 1, 'the rejected attempt ran nothing')
  assert.equal(calls[0].keepOldVersions, false)
  assert.ok(
    calls[0].racks.some((entry) => close(entry, cellar)),
    'the cleanup operation is scoped to the Cellar'
  )
}

console.log('homebrew keep-old-versions: ok')
