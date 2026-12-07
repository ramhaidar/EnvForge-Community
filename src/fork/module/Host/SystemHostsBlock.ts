export type HostsBlockOwner = 'official' | 'community'

const HOSTS_MARKERS: Record<HostsBlockOwner, { begin: string; end: string }> = {
  official: {
    begin: '#X-HOSTS-BEGIN#',
    end: '#X-HOSTS-END#'
  },
  community: {
    begin: '#ENVFORGE-COMMUNITY-HOSTS-BEGIN#',
    end: '#ENVFORGE-COMMUNITY-HOSTS-END#'
  }
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const managedBlockPatternFor = (owner: HostsBlockOwner) => {
  const { begin, end } = HOSTS_MARKERS[owner]
  return new RegExp(`(${escapeRegExp(begin)})([\\s\\S]*?)(${escapeRegExp(end)})`, 'g')
}

export const formatSystemHostsBlock = (
  lines: string[],
  owner: HostsBlockOwner = 'official'
): string => {
  if (!lines.length) return ''
  const { begin, end } = HOSTS_MARKERS[owner]
  return `${begin}\n${lines.join('\n')}\n${end}`
}

export const removeSystemHostsBlock = (
  content: string,
  owner: HostsBlockOwner = 'official'
) => reconcileSystemHostsBlock(content, '', owner)

export const reconcileSystemHostsBlock = (
  content: string,
  desiredBlock: string,
  owner: HostsBlockOwner = 'official'
) => {
  const pattern = managedBlockPatternFor(owner)
  const blocks = content.match(pattern) ?? []
  if (!desiredBlock && blocks.length === 0) {
    return { content, changed: false }
  }
  if (desiredBlock && blocks.length === 1 && blocks[0] === desiredBlock) {
    return { content, changed: false }
  }

  const withoutManagedBlocks = content.replace(pattern, '')
  const separator =
    desiredBlock && withoutManagedBlocks.length > 0 && !withoutManagedBlocks.endsWith('\n')
      ? '\n'
      : ''
  const nextContent = desiredBlock
    ? `${withoutManagedBlocks}${separator}${desiredBlock}`
    : withoutManagedBlocks

  return { content: nextContent, changed: nextContent !== content }
}
