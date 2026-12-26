<template>
  <div class="resultsbar">
    <div class="result-size" role="status">
      <template v-if="loading">
        <span class="sr-only">正在加载商品</span>
        <span class="list-placeholder" aria-hidden="true"></span>
      </template>
      <span v-else-if="!failed"><strong>{{ total }}</strong> 件商品</span>
      <span v-else>搜索结果</span>
    </div>
    <div class="sortline" role="group" aria-label="结果排序">
      <button
        v-for="tab in sortTabs"
        :key="tab.label"
        :aria-pressed="tab.icon ? sort.startsWith('price_') : tab.value === sort"
        :aria-label="tab.icon ? (sort === 'price_asc' ? '价格，从低到高' : sort === 'price_desc' ? '价格，从高到低' : '价格') : undefined"
        @click="emit('sort', tab.value)"
      >
        {{ tab.label }}<component :is="tab.icon" v-if="tab.icon" :size="14" aria-hidden="true" />
      </button>
    </div>
    <label class="stock">
      <input type="checkbox" :checked="stock" @change="emit('stock')" />
      只看有货
    </label>
    <div ref="popover" class="filter" @keydown.esc="dismiss" @focusout="leave">
      <button ref="trigger" class="toggle" :aria-expanded="open" :title="priceLabel" @click="toggle">
        <SlidersHorizontal :size="15" aria-hidden="true" />
        <span>{{ priceLabel || '筛选' }}</span>
        <ChevronDown :size="14" aria-hidden="true" />
      </button>
      <form v-if="open" class="range" aria-label="筛选折后价" @submit.prevent="apply">
        <strong>折后价（LDC）</strong>
        <div class="bounds">
          <input ref="first" v-model="low" aria-label="最低折后价" type="number" step="0.01" min="0" inputmode="decimal" placeholder="最低价" />
          <span>–</span>
          <input v-model="high" aria-label="最高折后价" type="number" step="0.01" min="0" inputmode="decimal" placeholder="最高价" />
        </div>
        <div class="actions">
          <button type="button" @click="reset">重置</button>
          <button class="apply" type="submit">应用</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch, onDeactivated } from 'vue'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, SlidersHorizontal } from '@lucide/vue'
import { normalizePriceFilterRange } from '@/utils/catalogFilters'

const props = defineProps({
  total: { type: Number, required: true },
  loading: Boolean,
  failed: Boolean,
  sort: { type: String, required: true },
  stock: Boolean,
  priceMin: { type: Number, default: null },
  priceMax: { type: Number, default: null }
})
const emit = defineEmits(['price', 'stock', 'sort'])
const sortTabs = computed(() => [
  { label: '默认', value: 'default' },
  { label: '最新', value: 'newest' },
  {
    label: '价格',
    value: props.sort === 'price_asc' ? 'price_desc' : 'price_asc',
    icon: props.sort === 'price_asc' ? ArrowUp : props.sort === 'price_desc' ? ArrowDown : ArrowUpDown
  },
  { label: '销量', value: 'sales' }
])
const priceLabel = computed(() => {
  const { priceMin: min, priceMax: max } = props
  if (min !== null && max !== null) return `${min} – ${max} LDC`
  if (min !== null) return `≥ ${min} LDC`
  if (max !== null) return `≤ ${max} LDC`
  return ''
})
const open = ref(false)
const low = ref('')
const high = ref('')
const trigger = ref(null)
const first = ref(null)
const popover = ref(null)

function toggle() {
  open.value = !open.value
  if (!open.value) return
  low.value = props.priceMin ?? ''
  high.value = props.priceMax ?? ''
  nextTick(() => first.value?.focus({ preventScroll: true }))
}

function dismiss() {
  open.value = false
  trigger.value?.focus({ preventScroll: true })
}

function leave(event) {
  if (event.relatedTarget && !popover.value?.contains(event.relatedTarget)) open.value = false
}

watch(open, (visible, _, onCleanup) => {
  if (!visible) return
  function outside(event) {
    if (!popover.value?.contains(event.target)) open.value = false
  }
  document.addEventListener('pointerdown', outside)
  onCleanup(() => document.removeEventListener('pointerdown', outside))
})
onDeactivated(() => { open.value = false })

function apply() {
  emit('price', normalizePriceFilterRange(low.value, high.value))
  dismiss()
}

function reset() {
  low.value = high.value = ''
  apply()
}
</script>

<style scoped>
.resultsbar, .result-size, .sortline, .stock, .bounds, .actions, .sortline button, .toggle { display: flex; align-items: center; }
.resultsbar {
  position: relative;
  z-index: 2;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  margin-bottom: 16px;
  line-height: 1.5;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 15px;
  box-shadow: var(--elevation-sm);
  color: var(--text-secondary);
  font-size: 13px;
}
.result-size { height: 28px; gap: var(--space-4); white-space: nowrap; }
.result-size::after { content: ''; height: 21px; width: 1px; background: var(--border-medium); }
.result-size strong { vertical-align: middle; font-size: 20px; font-weight: 650; color: var(--text-primary); font-variant-numeric: tabular-nums; }
.result-size .list-placeholder { width: 72px; height: 18px; }
.sortline { gap: 4px; }
.sortline button { gap: var(--space-1); font-size: 14px; white-space: nowrap; justify-content: center; min-height: 34px; padding: 0 var(--space-4); border-radius: 9px; }
.sortline button[aria-pressed=true] { color: var(--text-link); font-weight: 650; background: var(--bg-secondary); }
.sortline button:hover, .stock:hover { color: var(--text-primary); }
.stock { margin-left: auto; cursor: pointer; gap: 7px; height: 34px; white-space: nowrap; }
.stock input { width: 16px; height: 16px; accent-color: var(--action-primary); cursor: pointer; }
.filter { min-width: 0; }
.toggle { max-width: 100%; gap: 7px; color: var(--text-primary); border: 1px solid var(--border-medium); border-radius: 10px; padding: 0 11px; min-height: 34px; }
.toggle span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.toggle svg { flex-shrink: 0; }
.toggle[aria-expanded=true], .toggle:hover { background: var(--bg-secondary); }
.range {
  display: grid;
  gap: 16px;
  position: absolute;
  right: 0;
  top: calc(100% + 7px);
  width: min(322px, 100%);
  padding: var(--space-4);
  border-radius: 15px;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-lg);
}
.range strong { font-size: 14px; color: var(--text-primary); }
.bounds, .actions { gap: 8px; }
.range input, .range button { min-width: 0; width: 0; height: 38px; flex: 1; padding: 0 10px; border: 1px solid var(--border-medium); border-radius: 9px; }
.range input::placeholder { color: var(--text-muted-semantic); }
.range .apply { background: var(--action-primary); color: var(--action-primary-text); font-weight: 550; }
button:focus-visible, input:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
@media (max-width: 1023px) {
  .sortline button { padding: 0 8px; }
  .resultsbar { gap: 12px; }
}
@media (max-width: 767px) {
  .resultsbar { display: grid; grid-template-columns: auto 1fr minmax(0, max-content); gap: var(--space-2); margin-bottom: 12px; padding: var(--space-2) var(--space-3) var(--space-1); }
  .result-size::after, .toggle svg:last-child { display: none; }
  .result-size strong { font-size: 18px; }
  .filter { max-width: 31vw; }
  .sortline { grid-column: 1 / -1; grid-row: 2; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 4px 0; border-top: 1px solid var(--border-light); }
  .sortline button { font-size: 13px; padding: 0; min-height: var(--touch-target); }
  .toggle { gap: var(--space-1); padding: 0 var(--space-2); min-height: var(--touch-target); }
  .stock, .range input, .range button { height: var(--touch-target); }
  .range input { font-size: 16px; }
}
</style>
