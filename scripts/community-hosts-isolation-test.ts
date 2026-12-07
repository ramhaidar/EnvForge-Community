import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatSystemHostsBlock,
  reconcileSystemHostsBlock,
  removeSystemHostsBlock
} from '../src/fork/module/Host/SystemHostsBlock'

test('community hosts block preserves official FlyEnv block and unmanaged entries in both orders', () => {
  const officialBlock = formatSystemHostsBlock(['127.0.0.1     official.test'], 'official')
  const communityBlock = formatSystemHostsBlock(['127.0.0.1     community.test'], 'community')

  // Unmanaged + official first, then community added
  const initial1 = `# user comment\n127.0.0.1 localhost\n${officialBlock}\n`
  const merged1 = reconcileSystemHostsBlock(initial1, communityBlock, 'community')
  assert.equal(merged1.changed, true)
  assert.match(merged1.content, /# user comment/)
  assert.match(merged1.content, /#X-HOSTS-BEGIN#[\s\S]*official\.test[\s\S]*#X-HOSTS-END#/)
  assert.match(merged1.content, /#ENVFORGE-COMMUNITY-HOSTS-BEGIN#[\s\S]*community\.test[\s\S]*#ENVFORGE-COMMUNITY-HOSTS-END#/)

  // Community exit removes only community block, leaving official block intact
  const afterExit1 = removeSystemHostsBlock(merged1.content, 'community')
  assert.equal(afterExit1.changed, true)
  assert.match(afterExit1.content, /#X-HOSTS-BEGIN#[\s\S]*official\.test[\s\S]*#X-HOSTS-END#/)
  assert.doesNotMatch(afterExit1.content, /#ENVFORGE-COMMUNITY-HOSTS-BEGIN#/)

  // Community first, then official added, then official updated
  const initial2 = `${communityBlock}\n# trailing entry\n`
  const merged2 = reconcileSystemHostsBlock(initial2, officialBlock, 'official')
  assert.equal(merged2.changed, true)
  assert.match(merged2.content, /#ENVFORGE-COMMUNITY-HOSTS-BEGIN#[\s\S]*community\.test[\s\S]*#ENVFORGE-COMMUNITY-HOSTS-END#/)
  assert.match(merged2.content, /#X-HOSTS-BEGIN#[\s\S]*official\.test[\s\S]*#X-HOSTS-END#/)
  assert.match(merged2.content, /# trailing entry/)
})

test('empty community list removes community block without touching official block', () => {
  const officialBlock = formatSystemHostsBlock(['127.0.0.1     official.test'], 'official')
  const communityBlock = formatSystemHostsBlock(['127.0.0.1     community.test'], 'community')
  const content = `${officialBlock}\n${communityBlock}`

  const cleared = reconcileSystemHostsBlock(content, '', 'community')
  assert.equal(cleared.changed, true)
  assert.match(cleared.content, /#X-HOSTS-BEGIN#[\s\S]*official\.test[\s\S]*#X-HOSTS-END#/)
  assert.doesNotMatch(cleared.content, /community\.test/)

  // Idempotent when community block already absent
  const again = reconcileSystemHostsBlock(cleared.content, '', 'community')
  assert.equal(again.changed, false)
})

test('malformed unclosed blocks are not truncated during cleanup', () => {
  const malformed = `# user line\n#ENVFORGE-COMMUNITY-HOSTS-BEGIN#\n127.0.0.1 orphan.test\n# keep me\n`
  const removed = removeSystemHostsBlock(malformed, 'community')
  assert.equal(removed.changed, false)
  assert.equal(removed.content, malformed)
})
