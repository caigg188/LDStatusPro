<template>
  <div class="search-page">
    <div class="search-shell">
      <div v-if="searchLocked" class="search-login-gate" role="status">
        <p class="search-login-gate__title">登录后才能搜索商品</p>
        <p class="search-login-gate__hint">未登录可以浏览首页与商品详情，搜索需要先登录。</p>
        <router-link class="search-login-gate__action" :to="{ path: '/login', query: { redirect: route.fullPath } }">
          去登录
        </router-link>
      </div>
      <div v-else-if="!keyword" class="explore">
        <section v-if="searchHistory.length" class="past">
          <div class="section-title">
            <History :size="19" aria-hidden="true" />
            <h2>最近搜索</h2>
            <button class="erase" @click="clearHistory"><Trash2 :size="14" aria-hidden="true" />清空</button>
          </div>
          <div class="past-list">
            <div v-for="item in searchHistory" :key="item">
              <button class="truncate" @click="searchFromHistory(item)">{{ item }}</button>
              <button class="remove-one" :aria-label="'删除搜索记录 ' + item" @click="removeHistory(item)">
                <X :size="14" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
        <section class="trending">
          <div class="section-title">
            <TrendingUp :size="19" aria-hidden="true" />
            <h2>{{ hotKeywords.length || hotLoading ? '热门搜索' : '推荐搜索' }}</h2>
          </div>
          <div v-if="hotLoading" class="top-list" aria-label="正在加载热门搜索" role="status">
            <div v-for="n in 8" :key="n" aria-hidden="true"><span class="list-placeholder"></span></div>
          </div>
          <div v-else class="top-list">
            <button v-for="(item, index) in discoveryWords" :key="item" @click="searchFromHistory(item)">
              <span class="rank" :class="{ popular: index < 3 }">{{ index + 1 }}</span>
              <span class="truncate">{{ item }}</span>
            </button>
          </div>
        </section>
      </div>

      <div v-else class="results-section">
        <SearchToolbar
          :key="keyword"
          :total="totalResults"
          :loading="searching"
          :failed="Boolean(searchError && !results.length)"
          :sort="currentSort"
          :stock="inStockOnly"
          :price-min="appliedPriceMin"
          :price-max="appliedPriceMax"
          @sort="handleSortChange"
          @stock="handleToggleInStock"
          @price="applyPriceFilter"
        />
        <div v-if="searchError && !results.length" class="feedback-card error-card">
          <div>
            <strong>搜索失败</strong>
            <p>{{ searchError }}</p>
          </div>
          <button class="feedback-btn" @click="retrySearch">重试</button>
        </div>

        <div v-if="searching" class="products-grid skeleton-shine" aria-hidden="true">
          <div v-for="n in 8" :key="n" class="result-placeholder">
            <div class="list-placeholder cover"></div>
            <div class="placeholder-body">
              <span class="list-placeholder title"></span>
              <span class="list-placeholder details"></span>
              <span class="list-placeholder seller"></span>
              <span class="list-placeholder price"></span>
            </div>
          </div>
        </div>

        <EmptyState
          v-else-if="results.length === 0 && hasSearched && !searchError"
          icon="🔍"
          text="未找到相关物品"
          :hint="emptyHint"
        >
          <template #action>
            <div class="empty-actions">
              <button v-if="hasActiveFilters" class="feedback-btn" @click="clearAllFilters">清空筛选</button>
              <button v-if="hotKeywords.length" class="feedback-btn secondary" @click="fillSuggestedKeyword">试试热门搜索</button>
            </div>
          </template>
        </EmptyState>

        <div v-else-if="results.length > 0" class="results-list">
          <div class="products-grid">
            <ProductCard
              v-for="product in results"
              :key="product.id"
              :product="product"
            />
          </div>
          <LoadMore :has-more="hasMore" :loading="loadingMore" :error="searchError" automatic @load="loadMore" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, nextTick, onActivated, onDeactivated, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { useCatalogStore } from '@/stores/catalog'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'
import { storage } from '@/utils/storage'
import { DEFAULT_SEARCH_KEYWORDS, loadSearchHistory, saveSearchHistory, removeSearchHistory, clearSearchHistory as clearStoredSearchHistory } from '@/utils/search'
import { fetchSearchSuggestionsRequest, recordSearchOutcome } from '@/services/shop/discoveryService'
import ProductCard from '@/components/product/ProductCard.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import SearchToolbar from '@/components/product/SearchToolbar.vue'
import LoadMore from '@/components/common/LoadMore.vue'
import { History, Trash2, TrendingUp, X } from '@lucide/vue'

defineOptions({ name: 'SearchResults' })

const route = useRoute()
const router = useRouter()
const shopStore = useCatalogStore()
const userStore = useUserStore()
// 搜索对未登录关闭（后端同样返回 401 AUTH_REQUIRED）
const searchLocked = computed(() => !userStore.isLoggedIn)
const toast = useToast()

const keyword = ref('')
const searching = ref(false)
const hasSearched = ref(false)
const results = ref([])
const totalResults = ref(0)
const hasMore = ref(false)
const loadingMore = ref(false)
const searchHistory = ref([])
const currentSort = ref('default')
const appliedPriceMin = ref(null)
const appliedPriceMax = ref(null)
const searchError = ref('')
const page = ref(1)
const pageSize = 20
const inStockOnly = computed(() => shopStore.inStockOnly)

const hotKeywords = ref([])
const hotLoading = ref(false)
const discoveryWords = computed(() => hotKeywords.value.length ? hotKeywords.value : DEFAULT_SEARCH_KEYWORDS)
const hasActivePriceFilter = computed(() => appliedPriceMin.value !== null || appliedPriceMax.value !== null)
const hasActiveFilters = computed(() => inStockOnly.value || hasActivePriceFilter.value || currentSort.value !== 'default')
const activePriceFilterLabel = computed(() => {
  if (appliedPriceMin.value !== null && appliedPriceMax.value !== null) {
    return `价格 ${appliedPriceMin.value} - ${appliedPriceMax.value} LDC`
  }
  if (appliedPriceMin.value !== null) return `价格 ≥ ${appliedPriceMin.value} LDC`
  if (appliedPriceMax.value !== null) return `价格 ≤ ${appliedPriceMax.value} LDC`
  return ''
})
const emptyHint = computed(() => {
  const currentKeyword = keyword.value.trim()
  if (!currentKeyword) return '换个关键词试试'
  const summaries = [`没有找到与“${currentKeyword}”相关的物品`]
  if (hasActivePriceFilter.value) {
    summaries.push(activePriceFilterLabel.value)
  }
  if (inStockOnly.value) {
    summaries.push('当前仅显示有库存物品')
  }
  return summaries.join('，')
})

let latestSearchRequestId = 0
let lastCompletedQuery = ''
let failedAppend = false
let interruptedInitial = false
let savedScrollPosition = 0
let activeRequest = null
const viewActive = ref(true)

function loadHistory() {
  searchHistory.value = loadSearchHistory(storage)
}

function saveHistory(searchKeyword) {
  searchHistory.value = saveSearchHistory(storage, searchKeyword)
}

function removeHistory(item) {
  searchHistory.value = removeSearchHistory(storage, item)
}

function clearHistory() {
  searchHistory.value = []
  clearStoredSearchHistory(storage)
}

function resetSearchState() {
  latestSearchRequestId++
  activeRequest?.abort()
  searching.value = false
  loadingMore.value = false
  results.value = []
  totalResults.value = 0
  hasMore.value = false
  searchError.value = ''
  hasSearched.value = false
  page.value = 1
}

async function doSearch(options = {}) {
  const trimmedKeyword = keyword.value.trim()
  if (!trimmedKeyword) {
    resetSearchState()
    return
  }
  if (searchLocked.value) {
    resetSearchState()
    return
  }

  const requestPage = Number.isFinite(Number(options.page)) ? Number(options.page) : 1
  const append = options.append === true && requestPage > 1

  if (options.saveHistory !== false && !append) {
    saveHistory(trimmedKeyword)
  }

  const requestId = ++latestSearchRequestId
  activeRequest?.abort()
  activeRequest = new AbortController()
  failedAppend = false
  searchError.value = ''
  hasSearched.value = true

  if (append) {
    loadingMore.value = true
  } else {
    searching.value = true
    loadingMore.value = false
    page.value = 1
  }

  try {
    const result = await fetchSearchResults(trimmedKeyword, requestPage)
    if (requestId !== latestSearchRequestId || !result) return

    const nextResults = Array.isArray(result.products) ? result.products : []
    const effectiveAppend = append && !result.cursorRestarted
    results.value = effectiveAppend ? [...results.value, ...nextResults] : nextResults
    totalResults.value = Number(result.total || nextResults.length)
    hasMore.value = Boolean(result.hasMore)
    page.value = Number(result.page || requestPage)

    if (!append) {
      const reformulation = Boolean(lastCompletedQuery && lastCompletedQuery !== trimmedKeyword)
      recordSearchOutcome({
        query: trimmedKeyword,
        products: nextResults,
        searchToken: result.searchToken,
        zeroResult: nextResults.length === 0,
        reformulation
      })
      lastCompletedQuery = trimmedKeyword
    }

  } catch (error) {
    if (requestId !== latestSearchRequestId) return
    console.error('Search error:', error)
    failedAppend = append
    searchError.value = error.message || '搜索失败，请稍后重试'
    if (!append) {
      results.value = []
      totalResults.value = 0
      hasMore.value = false
    }
    toast.error(searchError.value)
  } finally {
    if (requestId === latestSearchRequestId) {
      searching.value = false
      loadingMore.value = false
    }
  }
}

async function fetchSearchResults(searchKeyword, requestPage = 1) {
  const result = await shopStore.searchProducts(searchKeyword, {
    sort: currentSort.value,
    inStockOnly: inStockOnly.value,
    page: requestPage,
    pageSize,
    priceMin: appliedPriceMin.value,
    priceMax: appliedPriceMax.value,
    signal: activeRequest.signal
  })

  if (result.aborted) return null
  if (!result.success) throw new Error(result.error || '搜索失败，请稍后重试')
  const pagination = result.data.pagination

  return {
    products: result.data.products || [],
    searchToken: result.data.rankingContext?.searchToken,
    total: pagination.total || 0,
    hasMore: typeof pagination.hasMore === 'boolean'
      ? pagination.hasMore
      : requestPage * pagination.pageSize < pagination.total,
    page: Number(result.data.cursorRestarted ? 1 : (pagination.page || requestPage)),
    cursorRestarted: result.data.cursorRestarted === true
  }
}

function searchFromHistory(item) {
  router.push({ name: 'Search', query: { q: item } })
}

function handleSortChange(sort) {
  if (currentSort.value === sort) return
  currentSort.value = sort
  if (keyword.value.trim()) {
    doSearch({ saveHistory: false })
  }
}

function handleToggleInStock() {
  shopStore.setInStockOnly(!inStockOnly.value)
  if (keyword.value.trim()) {
    doSearch({ saveHistory: false })
  }
}

function applyPriceFilter({ priceMin, priceMax }) {
  if (appliedPriceMin.value === priceMin && appliedPriceMax.value === priceMax) return
  appliedPriceMin.value = priceMin
  appliedPriceMax.value = priceMax
  doSearch({ saveHistory: false })
}

function clearAllFilters() {
  currentSort.value = 'default'
  if (inStockOnly.value) {
    shopStore.setInStockOnly(false)
  }
  appliedPriceMin.value = null
  appliedPriceMax.value = null
  if (keyword.value.trim()) {
    doSearch({ saveHistory: false })
  }
}

function fillSuggestedKeyword() {
  const suggested = hotKeywords.value[0] || ''
  if (!suggested) return
  searchFromHistory(suggested)
}

function retrySearch() {
  if (!keyword.value.trim()) return
  if (failedAppend) return loadMore()
  doSearch({ saveHistory: false })
}

async function loadMore() {
  if (searching.value || loadingMore.value || !hasMore.value || !keyword.value.trim()) return
  await doSearch({ saveHistory: false, page: page.value + 1, append: true })
}

// Keep the committed query in the URL. Typing in the header only changes its draft.
watch([() => route.name, () => route.query.q, viewActive], ([name, q, active]) => {
  if (!active || name !== 'Search') return
  const next = String(q || '').trim()
  if (next !== keyword.value) {
    savedScrollPosition = 0
    keyword.value = next
    interruptedInitial = false
    if (next) doSearch()
    else resetSearchState()
  } else if (interruptedInitial) {
    interruptedInitial = false
    doSearch({ saveHistory: false })
  }
  if (!next) loadHistory()
}, { immediate: true })

watch(() => viewActive.value && route.name === 'Search' && !searchLocked.value && (
  !keyword.value || (hasSearched.value && !searching.value && !searchError.value && !results.value.length)
), async (needed, _, onCleanup) => {
  if (!needed || hotKeywords.value.length) return
  const controller = new AbortController()
  hotLoading.value = true
  onCleanup(() => {
    controller.abort()
    hotLoading.value = false
  })
  try {
    const result = await fetchSearchSuggestionsRequest('', 8, controller.signal)
    if (!controller.signal.aborted && result.success) {
      hotKeywords.value = [...new Set(result.data.suggestions.map(item => item.label || item.value).filter(Boolean))].slice(0, 8)
    }
  } catch {
    // Show the local recommendations if the hot list is unavailable.
  } finally {
    if (!controller.signal.aborted) hotLoading.value = false
  }
}, { immediate: true })

onBeforeRouteLeave(() => { savedScrollPosition = window.scrollY })

onActivated(async () => {
  viewActive.value = true
  await nextTick()
  window.scrollTo(0, savedScrollPosition)
})

function stopSearch() {
  viewActive.value = false
  interruptedInitial = searching.value
  latestSearchRequestId++
  activeRequest?.abort()
  searching.value = false
  loadingMore.value = false
}
onDeactivated(stopSearch)
onBeforeUnmount(stopSearch)
</script>

<style scoped>
.search-login-gate {
  max-width: 1200px;
  margin: 16px auto 0;
  padding: 18px 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  border: 1px solid var(--border-medium);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  box-shadow: var(--elevation-sm);
}

.search-login-gate__title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 600;
  color: var(--text-primary);
}

.search-login-gate__hint {
  margin: 0;
  flex: 1 1 260px;
  font-size: var(--text-secondary-size, 13px);
  color: var(--text-secondary);
}

.search-login-gate__action {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 16px;
  border-radius: var(--radius-md);
  background: var(--action-primary);
  color: var(--text-inverse);
  font-size: var(--text-secondary-size, 13px);
  font-weight: 500;
  text-decoration: none;
}

.search-login-gate__action:hover {
  background: var(--action-primary-hover, var(--action-primary));
}

.search-login-gate__action:focus-visible {
  outline: 3px solid var(--focus-ring);
  outline-offset: 2px;
}

.search-page {
  min-height: 100vh;
}

.search-shell {
  max-width: var(--page-max);
  margin: 0 auto;
  padding: var(--page-gutter) var(--page-gutter) var(--page-end);
}

.feedback-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 14px;
}

.feedback-card p {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.error-card {
  border-color: var(--palette-rgba-239-68-68-0p2);
  background: var(--palette-rgba-239-68-68-0p06);
}

.feedback-btn {
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: var(--color-primary);
  color: var(--palette-hex-ffffff);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.feedback-btn:hover {
  opacity: 0.92;
}

.feedback-btn.secondary {
  background: var(--bg-tertiary);
  color: var(--text-secondary);
}

.empty-actions {
  margin-top: 16px;
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}

.explore { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); max-width: 1000px; gap: var(--space-4); margin: 0 auto; }
.explore section { padding: var(--space-6); background: var(--bg-card); border: 1px solid var(--border-light); border-radius: 18px; box-shadow: var(--elevation-sm); }
.trending:only-child { grid-column: 1 / -1; }
.section-title, .erase, .past-list, .past-list div, .top-list > * { display: flex; align-items: center; }
.section-title { gap: 8px; margin-bottom: var(--space-4); color: var(--text-link); }
.section-title h2 { font-size: 17px; font-weight: 650; color: var(--text-primary); }
.trending .section-title > svg { color: var(--color-warning); }
.erase { margin-left: auto; color: var(--text-muted-semantic); gap: var(--space-1); font-size: 13px; }
.past-list { flex-wrap: wrap; gap: var(--space-2); }
.past-list div { max-width: 100%; border-radius: 24px; border: 1px solid var(--border-medium); padding: 0 0 0 var(--space-3); }
.past-list button { height: 35px; font-size: 14px; }
.past-list .remove-one { width: 29px; flex-shrink: 0; display: grid; place-items: center; color: var(--text-muted-semantic); }
.erase:hover, .past-list .remove-one:hover { color: var(--color-danger); }
.past-list div:hover, .top-list button:hover { background: var(--bg-tertiary); }
.top-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(4, auto); grid-auto-flow: column; gap: 2px 28px; }
.top-list > * { min-height: 45px; gap: 12px; font-size: 15px; border-bottom: 1px solid var(--border-light); }
.top-list > :nth-child(4n) { border-bottom: 0; }
.top-list .list-placeholder { width: 65%; }
.rank { font-weight: 600; color: var(--text-muted-semantic); width: 20px; flex: none; }
.rank.popular { color: var(--color-warning); font-weight: 750; }
button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.products-grid { --result-body-height: 154px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--grid-gap); }
.result-placeholder { border: 1px solid var(--border-light); border-radius: var(--card-radius); background: var(--bg-card); overflow: hidden; box-shadow: var(--elevation-sm); }
.result-placeholder .cover { height: var(--card-cover-h); border-radius: 0; background: var(--skeleton-base); }
.placeholder-body, .products-grid :deep(.product-body) { min-height: var(--result-body-height); }
.placeholder-body { padding: var(--card-pad); display: flex; flex-direction: column; gap: 15px; }
.placeholder-body .title { margin-top: 5px; height: 13px; width: 72%; }
.placeholder-body .details { margin-top: auto; width: 45%; }
.placeholder-body .seller { width: 58%; }
.placeholder-body .price { width: 40%; height: 16px; margin-bottom: 4px; }
@media (max-width: 1023px) {
  .products-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .past-list button, .erase { min-height: var(--touch-target); }
  .past-list .remove-one { width: var(--touch-target); }
  .explore { grid-template-columns: minmax(0, 1fr); margin-top: 0; gap: 12px; }
  .explore section { padding: var(--space-4); }
  .products-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 639px) {
  .products-grid { --card-cover-h: 95px; --result-body-height: 145px; }
  .products-grid :deep(.product-meta) { gap: 4px; font-size: 10px; flex-wrap: nowrap; }
  .products-grid :deep(.product-time) { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-width: 0; font-size: 10px; }
  .products-grid :deep(.product-footer) { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; }
  .products-grid :deep(.product-price) { font-size: 15px; }
  .products-grid :deep(.product-seller) { font-size: 11px; }
  .products-grid :deep(.seller-name) { flex: 1; min-width: 0; }
  .products-grid :deep(.product-stock) { flex-shrink: 0; }
}
@media (max-width: 359px) {
  .products-grid { grid-template-columns: minmax(0, 1fr); --card-cover-h: 142px; }
}
</style>
