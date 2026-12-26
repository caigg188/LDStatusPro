<template>
  <i v-if="symbol" class="catalog-symbol" aria-hidden="true">{{ symbol }}</i>
  <img v-else-if="icon" :src="icon" alt="" aria-hidden="true" />
  <ClipboardList v-else aria-hidden="true" />
</template>
<script setup>
import { computed } from 'vue'
import { ClipboardList } from '@lucide/vue'
// Illustration keys for historical listings only. The catalog supplies selectable categories.
const artworkNames = ['设计创作', '开发调试', '部署运维', '内容翻译', '音视频', '数据处理']
import art0 from '@/assets/buy/0.svg'
import art1 from '@/assets/buy/1.svg'
import art2 from '@/assets/buy/2.svg'
import art3 from '@/assets/buy/3.svg'
import art4 from '@/assets/buy/4.svg'
import art5 from '@/assets/buy/5.svg'
import art6 from '@/assets/buy/6.svg'
const props = defineProps({ category: String, symbol: String })
const icon = computed(() =>
  props.category ? [art1, art2, art3, art4, art5, art6][artworkNames.indexOf(props.category)] : art0
)
</script>
<style scoped>
:where(.catalog-symbol) {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  background: var(--tint);
  border-radius: 12px;
  font: normal 22px/1 sans-serif;
  overflow: hidden;
}
</style>
