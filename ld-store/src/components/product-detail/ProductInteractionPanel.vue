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
button { display: inline-flex; min-height: var(--touch-target); justify-content: center; align-items: center; gap: var(--space-1); padding: var(--space-2) var(--space-3); border-radius: var(--radius-pill); cursor: pointer; font-size: 13px; line-height: 1.2; transition: background-color 0.2s, border-color 0.2s, color 0.2s; }
button:disabled { cursor: not-allowed; opacity: 0.65; }
button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.nav-favorite-btn { color: var(--palette-hex-b16472); background: var(--palette-hex-fff4f6); border: 1px solid var(--palette-hex-e4cad0); }
.nav-favorite-btn:hover:not(:disabled) { background: var(--palette-hex-feecef); border-color: var(--palette-hex-dbaab5); }
.nav-favorite-btn.active, .nav-favorite-btn.active:hover:not(:disabled) { color: var(--palette-hex-9f4258); background: var(--palette-hex-fce5ea); border-color: var(--palette-hex-d98f9f); }
.nav-block-btn { color: var(--text-tertiary); background: var(--bg-card); border: 1px solid var(--border-color); }
.nav-block-btn:hover:not(:disabled) { color: var(--color-danger); background: color-mix(in srgb, var(--palette-hex-dc2626) 8%, var(--bg-primary)); border-color: var(--palette-rgba-220-38-38-0p3); }
.nav-report-btn { color: var(--palette-hex-8a6500); background: color-mix(in srgb, var(--palette-hex-facc15) 16%, var(--bg-primary)); border: 1px solid var(--palette-rgba-234-179-8-0p35); }
.nav-report-btn:hover:not(:disabled) { color: var(--palette-hex-6f5200); background: color-mix(in srgb, var(--palette-hex-facc15) 24%, var(--bg-primary)); border-color: var(--palette-rgba-234-179-8-0p5); }
:global(html.dark .product-interactions .nav-report-btn),
:global(html.dark .product-interactions .nav-report-btn:hover:not(:disabled)) { color: var(--status-warning); }
@media (max-width: 639px) {
  button { width: var(--touch-target); padding: 0; }
  /* 手机端仅展示图标，文字改用 sr-only 保留给屏幕阅读器 */
  button span { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
}
</style>
