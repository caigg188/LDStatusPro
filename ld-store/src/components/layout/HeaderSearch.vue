<template>
  <form class="header-search" role="search" @submit.prevent="submit" @focusout="leave" @keydown.esc="!$event.isComposing && cancel()">
    <input
      ref="input"
      v-model="draft"
      class="search-input"
      :class="{ filled: draft }"
      type="text"
      role="combobox"
      aria-label="搜索商品"
      autocomplete="off"
      enterkeyhint="search"
      aria-autocomplete="list"
      :disabled="searchLocked"
      :placeholder="searchLocked ? '登录后可搜索' : '搜索商品'"
      :aria-expanded="panelVisible"
      :aria-controls="panelVisible ? 'search-panel' : undefined"
      :aria-activedescendant="selected ? `search-suggestion-${index}` : undefined"
      @focus="open"
      @click="open"
      @input="edit"
      @keydown="navigate"
    />
    <button v-if="draft && !searchLocked" type="button" class="clear-btn" aria-label="清空搜索内容" @mousedown.prevent @click="clear">
      <X :size="16" aria-hidden="true" />
    </button>
    <button class="search-btn" aria-label="搜索" :disabled="searchLocked" @mousedown.prevent>
      <Search :size="17" aria-hidden="true" />
    </button>
    <div v-if="panelVisible" id="search-panel" class="search-panel" @mousedown.prevent>
      <template v-if="term">
        <div class="section-title"><Search :size="14" />搜索建议</div>
        <div role="listbox" aria-label="搜索建议">
          <button
            v-for="(item, i) in suggestions"
            :id="`search-suggestion-${i}`"
            :key="item.value"
            type="button"
            role="option"
            class="suggestion"
            :aria-selected="index === i"
            @click="search(item.value)"
          >
            <component :is="item.type === 'history' ? History : Search" :size="16" aria-hidden="true" />
            <span class="label">{{ item.label }}</span>
            <span class="kind">{{ kinds[item.type] || '建议' }}</span>
          </button>
        </div>
      </template>
      <template v-else>
        <section v-if="history.length">
          <div class="section-title"><History :size="15" />最近搜索<button type="button" @click="clearHistory">清空</button></div>
          <div class="tags">
            <button v-for="word in history.slice(0, 8)" :key="word" type="button" @click="search(word)">{{ word }}</button>
          </div>
        </section>
        <section v-if="recommendations.length">
          <div class="section-title"><Compass :size="15" />推荐搜索</div>
          <div class="tags">
            <button v-for="word in recommendations" :key="word" type="button" @click="search(word)">{{ word }}</button>
          </div>
        </section>
      </template>
    </div>
  </form>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { START_LOCATION, useRoute, useRouter } from 'vue-router'
import { Compass, History, Search, X } from '@lucide/vue'
import { useUserStore } from '@/stores/user'
import { storage } from '@/utils/storage'
import { DEFAULT_SEARCH_KEYWORDS, clearSearchHistory, loadSearchHistory } from '@/utils/search'

const router = useRouter()
const route = useRoute()
const user = useUserStore()
const inSearch = computed(() => route.name === 'Search')
const committed = computed(() => inSearch.value ? String(route.query.q || '').trim() : '')
const searchLocked = computed(() => inSearch.value && !user.isLoggedIn)
const input = ref(null)
const draft = ref(committed.value)
const term = computed(() => draft.value.trim())
const expanded = ref(false)
const history = ref([])
const matches = ref([])
const index = ref(-1)
const kinds = { history: '最近搜过', product: '商品', category: '分类', alias: '相关搜索', query: '热门', search: '搜索' }
const panelVisible = computed(() => expanded.value && !searchLocked.value && Boolean(term.value || !inSearch.value || committed.value))
const recommendations = computed(() => {
  const past = new Set(history.value.map(word => word.toLowerCase()))
  return DEFAULT_SEARCH_KEYWORDS.filter(word => !past.has(word.toLowerCase()))
})
const suggestions = computed(() => {
  const q = term.value.toLowerCase()
  const exact = history.value.some(word => word.toLowerCase() === q)
  const items = [{ value: term.value, label: term.value, type: exact ? 'history' : 'search' }]
  const seen = new Set([q])
  const recent = history.value
    .filter(word => word.toLowerCase().includes(q))
    .map(word => ({ value: word, label: word, type: 'history' }))
  for (const item of [...recent, ...matches.value]) {
    const key = item.value.toLowerCase()
    if (!seen.has(key)) items.push(item)
    seen.add(key)
  }
  return items.slice(0, 6)
})
const selected = computed(() => panelVisible.value && term.value && suggestions.value[index.value])

watch(() => user.sessionKey, cancel)
watch(router.currentRoute, (_, from) => {
  // The header is interactive while the first lazy route is still loading.
  if (from === START_LOCATION && expanded.value && draft.value && !searchLocked.value) return
  cancel()
})
watch([panelVisible, term, () => user.isLoggedIn], ([visible, query, signedIn], _, onCleanup) => {
  if (!visible) index.value = -1
  matches.value = []
  if (!visible || !query || !signedIn) return
  const controller = new AbortController()
  const timer = setTimeout(async () => {
    try {
      const { fetchSearchSuggestionsRequest } = await import('@/services/shop/discoveryService')
      if (controller.signal.aborted) return
      const result = await fetchSearchSuggestionsRequest(query, 8, controller.signal)
      if (!controller.signal.aborted && result.success) matches.value = result.data.suggestions
    } catch {
      // The local submit option remains usable without suggestions.
    }
  }, 140)
  onCleanup(() => {
    clearTimeout(timer)
    controller.abort()
  })
})

function open() {
  if (!expanded.value) history.value = loadSearchHistory(storage)
  expanded.value = true
}

function edit(event) {
  if (event.isComposing) return
  index.value = -1
  open()
}

function cancel() {
  expanded.value = false
  draft.value = committed.value
}

function leave(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) cancel()
}

function navigate(event) {
  if (event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return
  if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !term.value) return
  event.preventDefault()
  open()
  const count = suggestions.value.length
  const step = event.key === 'ArrowDown' ? 1 : -1
  index.value = index.value < 0 ? (step === 1 ? 0 : count - 1) : (index.value + step + count) % count
  nextTick(() => document.getElementById(`search-suggestion-${index.value}`)?.scrollIntoView?.({ block: 'nearest' }))
}

function submit() {
  if (input.value?.composing) return
  search(selected.value?.value || term.value)
}

async function search(value) {
  if (searchLocked.value) return
  if (!value) return clear()
  expanded.value = false
  draft.value = value
  await router.push({ name: 'Search', query: { q: value } })
  input.value?.blur()
  cancel()
}

function clear() {
  expanded.value = false
  draft.value = ''
  if (inSearch.value && committed.value) router.push({ name: 'Search' })
  input.value?.focus()
}

function clearHistory() {
  clearSearchHistory(storage)
  history.value = []
}
</script>

<style scoped>
.header-search { flex: 1; min-width: 0; height: var(--header-control-size); position: relative; }
.search-input {
  width: 100%;
  height: var(--header-control-size);
  background: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: 11px;
  padding: 0 var(--header-control-size) 0 var(--space-3);
  font-size: 14px;
  color: var(--text-primary);
}
.search-input.filled { padding-right: calc(2 * var(--header-control-size)); background: var(--bg-card); border-color: var(--border-medium); }
.search-input:focus { background: var(--input-focus-bg); border-color: var(--border-interactive); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 14%, transparent); }
.search-input::placeholder { color: var(--text-muted-semantic); }
.search-btn, .clear-btn { position: absolute; top: 0; right: 0; display: grid; place-items: center; color: var(--text-link); border-radius: 10px; }
.search-btn { width: var(--header-control-size); height: var(--header-control-size); }
.clear-btn { right: var(--header-control-size); width: var(--header-control-size); height: 100%; }
.clear-btn svg { background: var(--bg-tertiary); color: var(--text-secondary); padding: 2px; width: 18px; height: 18px; border-radius: 50%; }
button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; }
.search-panel {
  position: absolute;
  top: calc(100% + 9px);
  left: 0;
  width: 100%;
  max-height: min(55dvh, 410px);
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 15px;
  box-shadow: var(--shadow-lg);
  padding: 16px;
  font-size: 14px;
  color: var(--text-muted-semantic);
}
.section-title, .suggestion, .tags { display: flex; align-items: center; }
.section-title { gap: 7px; font-size: 13px; font-weight: 600; margin-bottom: 10px; }
.section-title button { margin-left: auto; font-size: 12px; }
section + section { border-top: 1px solid var(--border-light); margin-top: var(--space-3); padding-top: var(--space-3); }
.tags { gap: 7px; flex-wrap: wrap; }
.tags button { padding: 6px 11px; border-radius: 8px; color: var(--text-secondary); font-size: 13px; background: var(--bg-secondary); overflow-wrap: anywhere; }
.tags button:hover { background: var(--bg-tertiary); }
.suggestion { gap: 10px; padding: 0 7px; width: calc(100% + 12px); margin: 0 -6px; min-height: 41px; border-radius: 8px; text-align: left; }
.suggestion:hover, .suggestion[aria-selected=true] { background: var(--bg-secondary); }
.label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-primary); }
.kind { font-size: 12px; }
@media (max-width: 767px) {
  .tags button, .suggestion { min-height: var(--touch-target); }
  .search-input { font-size: 16px; }
  .search-panel { position: fixed; top: calc(62px + env(safe-area-inset-top, 0px)); left: var(--page-gutter); width: calc(100% - 2 * var(--page-gutter)); }
}
</style>
