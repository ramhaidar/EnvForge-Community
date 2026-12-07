import { defineAsyncComponent } from 'vue'
import type { AppModuleItem } from '@/core/type'
import { communityMcpServerLabel } from '@shared/community-branding'

const module: AppModuleItem = {
  moduleType: 'ai',
  typeFlag: 'mcp',
  label: communityMcpServerLabel(),
  icon: import('@/svg/mcp.svg?raw'),
  iconPadding: 3,
  index: defineAsyncComponent(() => import('./Index.vue')),
  aside: defineAsyncComponent(() => import('./aside.vue')),
  asideIndex: 106,
  isService: true,
  isTray: true
}
export default module
