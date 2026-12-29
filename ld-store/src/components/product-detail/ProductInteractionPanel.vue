<template>
  <div class="product-interactions">
    <button class="nav-favorite-btn" :aria-pressed="favorited" :class="{ active: favorited }" :disabled="busy" @click="emit('favorite')">
      <Heart :size="16" :fill="favorited ? 'currentColor' : 'none'" aria-hidden="true" />
      <span>{{ favorited ? '已收藏' : '收藏' }}</span>
    </button>
    <button class="nav-block-btn" :disabled="busy" title="以后不再向我展示这件商品" aria-label="将这件商品标记为不感兴趣" @click="emit('block')">
      <EyeOff :size="16" aria-hidden="true" /><span>不感兴趣</span>
    </button>
    <button class="nav-report-btn" :disabled="reporting" @click="emit('report')"><Flag :size="16" aria-hidden="true" /><span>举报</span></button>
  </div>
</template>

<script setup lang="ts">
import { EyeOff, Flag, Heart } from '@lucide/vue'
defineProps<{ favorited: boolean; busy: boolean; reporting: boolean }>()
const emit = defineEmits<{ favorite: []; block: []; report: [] }>()
</script>

<style scoped>
.product-interactions { display: contents; }
button { display: inline-flex; min-height: var(--touch-target); justify-content: center; align-items: center; gap: var(--space-1); padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); color: var(--text-secondary); background: var(--bg-card); border: 1px solid var(--border-light); cursor: pointer; font-size: 13px; line-height: 1.2; transition: background-color 0.2s, border-color 0.2s, color 0.2s; }
button:disabled { cursor: not-allowed; opacity: 0.65; }
button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
button:hover:not(:disabled) { color: var(--text-primary); background: var(--surface-subtle); }
.nav-favorite-btn.active, .nav-favorite-btn.active:hover:not(:disabled) {
  color: var(--status-danger);
  background: var(--status-danger-surface);
  border-color: color-mix(in srgb, var(--status-danger) 28%, transparent);
}
.nav-block-btn:hover:not(:disabled), .nav-report-btn:hover:not(:disabled) { color: var(--status-danger); }
@media (max-width: 639px) {
  button { width: var(--touch-target); padding: 0; }
  /* 手机端仅展示图标，文字改用 sr-only 保留给屏幕阅读器 */
  button span { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
}
</style>
