<template>
  <div class="plant-title">{{ $t('base.autoUpdate') }}</div>
  <div v-if="communityEdition" class="main reset-pass">
    Community updates are published separately.
  </div>
  <div v-else class="main reset-pass">
    <el-switch v-model="value"></el-switch>
  </div>
</template>

<script lang="ts" setup>
  import { computed } from 'vue'
  import { AppStore } from '@/store/app'
  import { isCommunityEdition } from '@shared/build-edition'
  const store = AppStore()
  const communityEdition = isCommunityEdition()
  const value = computed({
    get() {
      return store.config.setup.autoCheck
    },
    set(v) {
      store.config.setup.autoCheck = v
      store.saveConfig()
    }
  })
</script>
