import assert from 'node:assert/strict'
import { test } from 'node:test'
import PluginManager from '../../src/main/plugins/PluginManager'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

test('legacy diagnostics are sanitized and expose only pluginId and reason', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'legacy-diagnostics-'))
  try {
    const pluginDir = path.join(dir, 'plugins', 'legacy-fixture', '1.0.0')
    await mkdir(pluginDir, { recursive: true })
    await writeFile(path.join(pluginDir, 'plugin.json'), JSON.stringify({ apiVersion: 1, id: 'legacy-fixture', name: 'Legacy', version: '1.0.0', module: { typeFlag: 'legacy-fixture', moduleType: 'other', label: 'Legacy' }, entry: { render: 'render.mjs', fork: 'fork.mjs' } }))
    await writeFile(path.join(pluginDir, 'render.mjs'), 'export default {}')
    await writeFile(path.join(pluginDir, 'fork.mjs'), 'export default {}')
    await writeFile(path.join(dir, 'plugins.json'), JSON.stringify({ version: 1, plugins: { 'legacy-fixture': { enabled: true, activeVersion: '1.0.0' } }, sources: [] }))
    const manager = new PluginManager({ pluginsRoot: path.join(dir, 'plugins'), statePath: path.join(dir, 'plugins.json'), isPackaged: false })
    await manager.refresh()
    const safe = manager.getSafeDiagnostics()
    assert.ok(safe.some((item) => item.pluginId === 'legacy-fixture'))
    assert.ok(safe.every((item) => Object.keys(item).sort().join(',') === 'pluginId,reason'))
    assert.ok(!JSON.stringify(safe).match(/[A-Za-z]:\\\\|\\\\\\\\|stack|token|secret/i))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('Plugin Market controller exposes dismissible legacy reinstall notice', async () => {
  const source = await import('node:fs/promises').then((fs) => fs.readFile('src/render/components/Setup/Plugins/controller.ts', 'utf8'))
  assert.match(source, /app-plugin:diagnostics/)
  assert.match(source, /dismissLegacyDiagnostics/)
})
