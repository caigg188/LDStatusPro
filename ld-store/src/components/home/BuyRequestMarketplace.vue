<template>
  <section
    id="home-panel-buy"
    class="section-content buy-flow"
    role="tabpanel"
    aria-labelledby="home-tab-buy"
    tabindex="0"
  >
    <div class="market-hero">
      <div class="copy">
        <h1>
          求购广场<svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
          >
            <path d="m3 10 3-7m4 10 7-7m-3 13 7-1" />
          </svg>
        </h1>
        <p>没找到想要的服务？发个求购，让能帮忙的人来找你。</p>
      </div>
      <BuyArt class="illustration" />
      <div class="actions">
        <router-link class="b-btn mine" to="/user/buy-requests"
          ><ClipboardList :size="17" />我的求购</router-link
        >
        <router-link class="b-btn primary" to="/buy-requests/new"
          ><Plus :size="18" />发布求购</router-link
        >
      </div>
    </div>

    <form class="tools" role="search" @submit.prevent="loadRequests()">
      <div class="lookup">
        <button aria-label="搜索求购"><Search :size="19" /></button
        ><input
          type="search"
          v-model="keyword"
          @input="typeSearch"
          aria-label="搜索求购标题或内容"
          placeholder="搜索求购…"
          maxlength="100"
        />
      </div>
      <button
        v-for="[id, text, icon] in shortcuts"
        :key="id"
        type="button"
        class="b-btn"
        :aria-pressed="quick.includes(id)"
        @click="toggle(id)"
      >
        <component :is="icon" :size="16" />{{ text }}
      </button>
      <select v-model="sort" aria-label="排序方式" @change="loadRequests()">
        <option value="latest">最新发布</option>
        <option value="batch">随机推荐</option>
        <option value="budget">预算从高到低</option>
        <option value="deadline">最早截止</option>
      </select>
    </form>
    <div class="categories">
      <CategoryFilter
        :categories="categories"
        :current-category="category"
        aria-label="求购分类"
        @select="chooseCategory"
      />
      <button v-if="catalog.categoriesError" type="button" class="shuffle" @click="catalog.fetchCategories(true)">
        重试加载分类
      </button>
      <div v-if="initialLoading" class="summary-placeholder" aria-hidden="true">
        <span class="list-placeholder"></span>
        <div class="list-placeholder"></div>
      </div>
      <span v-else-if="items.length || !error" class="b-muted">
        可接单 <b>{{ pagination.total }}</b> 条
      </span>
      <button
        v-if="pagination.total > 1"
        type="button"
        :disabled="loading"
        @click="refreshBatch"
        class="shuffle"
      >
        <Shuffle :size="14" />换一批
      </button>
    </div>
    <div v-if="initialLoading" role="status" aria-label="正在加载求购">
      <div class="cards skeleton-shine" aria-hidden="true">
        <div v-for="n in 8" :key="n" class="market-item buy-placeholder">
          <span class="stamp list-placeholder"></span>
          <div class="meta">
            <span class="list-placeholder"></span>
            <span class="list-placeholder"></span>
          </div>
          <span class="placeholder-title list-placeholder"></span>
          <div class="placeholder-details">
            <span class="list-placeholder"></span>
            <span class="list-placeholder"></span>
          </div>
          <span class="placeholder-price list-placeholder"></span>
          <span class="quotes list-placeholder"></span>
          <footer><span class="list-placeholder"></span></footer>
        </div>
      </div>
    </div>
    <div v-else-if="!items.length && error" role="alert" class="b-empty">
      {{ error }} <button class="b-btn" @click="loadRequests()">重试</button>
    </div>
    <BuyEmpty
      v-else-if="!items.length"
      :filtered="filtered"
      :title="!filtered ? '暂时还没有公开的求购' : savedOnly ? '还没有可接单的收藏' : '没有符合条件的求购'"
      :hint="
        !filtered
          ? '有想用积分兑换的服务？发布后，审核通过就会展示在这里。'
          : savedOnly
            ? '收藏你感兴趣的求购，下次可以在这里找到。'
            : '换个关键词，或清除筛选看看其他需求。'
      "
    >
      <button v-if="filtered" class="b-btn light" @click="reset"><RotateCcw :size="16" />清除筛选</button>
      <router-link v-else class="b-btn light" to="/buy-requests/new"><Plus :size="16" />发布求购</router-link>
    </BuyEmpty>
    <div v-else class="cards" :aria-busy="loading">
      <article v-for="item in items" :key="item.id" class="market-item buy-card">
        <router-link
          :to="`/buy-request/${item.id}`"
          class="buy-card-link"
          :aria-label="`查看求购：${item.title}`"
        >
          <BuyArt
            :category="item.category || '其他'"
            :symbol="item.categoryIcon"
            class="stamp"
          />
          <div class="meta">
            <b>{{ item.category }}</b
            ><small>{{ formatRelativeTime(item.createdAt) }}</small>
          </div>
          <h3 class="buy-card-title">{{ item.title }}</h3>
          <p>{{ item.details }}</p>
          <strong class="b-price">{{ item.budgetPrice }} <small>LDC</small></strong>
          <span class="quotes" :class="{ 'soon-mobile': item.deadline && item.deadline - now < 86400000 }"
            >{{ item.quoteCount ? item.quoteCount + ' 份报价' : '暂无报价'
            }}<span> · {{ remaining(item.deadline, now) }}</span></span
          >
          <footer :class="{ soon: item.deadline && item.deadline - now < 86400000 }">
            <Clock3 :size="14" />{{ remaining(item.deadline, now) }}<em>查看需求</em
            ><ArrowUpRight :size="15" />
          </footer>
        </router-link>
        <button
          class="save"
          :aria-pressed="saved.includes(String(item.id))"
          :aria-label="(saved.includes(String(item.id)) ? '取消收藏 ' : '收藏 ') + item.title"
          @click="bookmark(String(item.id))"
        >
          <Bookmark :size="17" />
        </button>
      </article>
    </div>
    <LoadMore
      v-if="items.length"
      class="catalog-pagination"
      :has-more="pagination.hasMore"
      :loading="loading"
      :error="error"
      automatic
      @load="loadMore"
    >
      <template #loading><CatalogLoadingCards label="正在加载求购" /></template>
    </LoadMore>
  </section>
</template>
<script setup>
import BuyEmpty from '@/components/buy/BuyEmpty.vue'
import { computed, ref, watch, onActivated, onDeactivated, onMounted, onUnmounted } from 'vue'
import {
  RotateCcw,
  Shuffle,
  Bookmark,
  ClipboardList,
  Plus,
  Search,
  Timer,
  MessageCircle,
  Clock3,
  ArrowUpRight
} from '@lucide/vue'
import { formatRelativeTime } from '@/utils/format'
import { fetchMarketplaceBuyRequests } from '@/services/homeMarketplaceService'
import BuyArt from '@/components/buy/BuyArt.vue'
import LoadMore from '@/components/common/LoadMore.vue'
import CatalogLoadingCards from './CatalogLoadingCards.vue'
import CategoryFilter from '@/components/product/CategoryFilter.vue'
import { marketCategoriesFor } from '@/utils/catalogFilters'
import { useCatalogStore } from '@/stores/catalog'
import { useUserStore } from '@/stores/user'
import { remaining } from '@/components/buy/presentation'
import '@/components/buy/buy.css'
defineOptions({ name: 'BuyRequestMarketplace' })
const catalog = useCatalogStore()
const user = useUserStore()
const categories = computed(() => marketCategoriesFor(catalog.categories))
const items = ref([]),
  pagination = ref({ page: 0, total: 0, hasMore: false }),
  keyword = ref(''),
  category = ref(''),
  sort = ref('latest')
const selectedCategory = computed(() => categories.value.find(item => item.id === category.value))
const loading = ref(true),
  error = ref(''),
  quick = ref([]),
  saved = ref([]),
  now = ref(Date.now())
const initialLoading = computed(() => loading.value && !items.value.length)
const shortcuts = [
  ['soon', '即将截止', Timer],
  ['empty', '暂无报价', MessageCircle],
  ['saved', '已收藏', Bookmark]
]
const filtered = computed(() =>
  Boolean(keyword.value.trim() || quick.value.length || category.value !== '')
)
const savedOnly = computed(
  () =>
    !keyword.value.trim() &&
    category.value === '' &&
    quick.value.length === 1 &&
    quick.value[0] === 'saved'
)
const key = 'ld-store:buy-bookmarks'
function syncBookmarks() {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    if (!Array.isArray(list)) return
    const next = list.slice(0, 100).map(String)
    if (next.join(',') !== saved.value.join(',')) {
      saved.value = next
      if (quick.value.includes('saved')) last = 0
    }
  } catch {
    /* private browsing */
  }
}
function bookmark(id) {
  saved.value = saved.value.includes(id)
    ? saved.value.filter((v) => v !== id)
    : [id, ...saved.value].slice(0, 100)
  try {
    localStorage.setItem(key, JSON.stringify(saved.value))
  } catch {
    /* memory only */
  }
  if (quick.value.includes('saved')) loadRequests()
}
function toggle(id) {
  quick.value = quick.value.includes(id) ? quick.value.filter((v) => v !== id) : [...quick.value, id]
  loadRequests()
}
function reset() {
  keyword.value = ''
  quick.value = []
  category.value = ''
  loadRequests()
}
let sortSeed = crypto.randomUUID()
function refreshBatch() {
  sortSeed = crypto.randomUUID()
  sort.value = 'batch'
  loadRequests()
}
let controller,
  timer,
  searchTimer,
  last = 0
function typeSearch(event) {
  if (event.isComposing) return
  clearTimeout(searchTimer)
  controller?.abort()
  clearResults()
  loading.value = true
  searchTimer = setTimeout(() => loadRequests(), 250)
}
function chooseCategory(id) {
  if (category.value === id) return
  category.value = id
  loadRequests()
}
function clearResults() {
  items.value = []
  pagination.value = { page: 0, total: 0, hasMore: false }
  error.value = ''
  last = 0
}
function loadMore() {
  if (!active || loading.value || !pagination.value.hasMore) return
  loadRequests(pagination.value.page + 1)
}
async function loadRequests(page = 1) {
  clearTimeout(searchTimer)
  controller?.abort()
  if (page === 1) clearResults()
  const current = (controller = new AbortController())
  loading.value = true
  error.value = ''
  try {
    const result = await fetchMarketplaceBuyRequests({
      page,
      pageSize: 20,
      search: keyword.value.trim(),
      category: selectedCategory.value?.name || '',
      sort: sort.value,
      sortSeed,
      quick: quick.value.join(','),
      saved: quick.value.includes('saved') ? saved.value.join(',') : '',
      signal: current.signal
    })
    if (current.signal.aborted) return
    if (!result.success) throw new Error(result.error || '暂时无法加载求购')
    const { requests, pagination: next } = result.data
    // New listings can shift the boundary between two offset-based pages.
    const byId = new Map(items.value.map(item => [String(item.id), item]))
    for (const item of requests) byId.set(String(item.id), item)
    items.value = [...byId.values()]
    pagination.value = {
      page,
      total: next.total,
      hasMore: requests.length > 0 && page < next.totalPages && next.hasMore !== false
    }
    last = Date.now()
  } catch (e) {
    if (!current.signal.aborted) error.value = e.message || '暂时无法加载求购'
  } finally {
    if (controller === current && !current.signal.aborted) loading.value = false
  }
}
watch([() => user.sessionKey, () => user.trustLevel], () => {
  stop()
  category.value = ''
  clearResults()
  if (active) start()
})
watch(categories, (_, previous) => {
  if (!category.value) return
  const oldName = previous.find(item => item.id === category.value)?.name
  if (oldName === selectedCategory.value?.name) return
  if (!selectedCategory.value) category.value = ''
  last = 0
  if (active) loadRequests()
})
let active = false
function start() {
  if (timer) return
  active = true
  syncBookmarks()
  catalog.fetchCategories()
  if (!last || Date.now() - last > 30000) loadRequests()
  timer ??= setInterval(() => {
    now.value = Date.now()
  }, 60000)
}
function stop() {
  clearTimeout(searchTimer)
  controller?.abort()
  loading.value = false
  clearInterval(timer)
  timer = null
}
onMounted(start)
onActivated(start)
onDeactivated(() => {
  active = false
  stop()
})
onUnmounted(stop)
</script>
<style scoped>
.market-hero {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  overflow: hidden;
  padding: 26px 36px;
  min-height: 166px;
  border-radius: 20px;
  background: var(--buy-banner);
  border: 1px solid color-mix(in srgb, var(--buy-edge) 60%, var(--paper));
}
.market-hero h1 {
  display: flex;
  font-size: 29px;
  font-weight: 700;
  letter-spacing: 0.025em;
  color: var(--buy-heading);
}
.market-hero h1 svg {
  width: 20px;
  height: 20px;
  transform: translate(3px, -2px);
  color: var(--buy-peach);
}
.market-hero p {
  margin-top: 9px;
  color: var(--buy-heading);
}
.market-hero:before,
.market-hero:after {
  position: absolute;
  content: '';
  z-index: -2;
  border-radius: 50%;
  pointer-events: none;
}
.market-hero:before {
  background: var(--paper);
  opacity: 0.4;
  width: 67%;
  height: 115%;
  left: -15%;
  bottom: -90%;
  transform: rotate(7deg);
}
.market-hero:after {
  background: var(--buy-edge);
  opacity: 0.33;
  width: 62%;
  height: 148%;
  right: -12%;
  bottom: -110%;
  transform: rotate(-7deg);
}
.illustration {
  position: absolute;
  z-index: -1;
  width: min(32%, 350px);
  left: 55%;
  top: 50%;
  transform: translate(-50%, -50%);
}
.actions {
  display: flex;
  gap: 12px;
}
.market-hero .mine {
  color: var(--accent);
  background: color-mix(in srgb, var(--paper) 86%, transparent);
  border-color: var(--buy-edge);
}
.tools {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(3, auto) 150px;
  gap: 12px;
  margin: 24px 0 12px;
}
.lookup {
  position: relative;
  min-width: 0;
}
.lookup input {
  width: 100%;
  padding-left: 46px;
  height: 100%;
}
.lookup button,
.categories .shuffle,
.save {
  background: transparent;
  border: 0;
  color: var(--muted);
  cursor: pointer;
  display: grid;
  place-items: center;
}
.lookup button {
  position: absolute;
  height: 100%;
  width: 44px;
}
.lookup button:hover,
.save:hover,
.save[aria-pressed='true'] {
  color: var(--accent);
}
.categories {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  white-space: nowrap;
}
.categories .category-filter {
  min-width: 0;
  flex: 1;
}
.summary-placeholder {
  display: flex;
  gap: 12px;
}
.summary-placeholder .list-placeholder {
  width: 74px;
}
.categories .shuffle:focus-visible,
.save:focus-visible {
  outline-offset: -3px;
}
.categories b,
.categories .shuffle {
  color: var(--accent);
}
.categories .shuffle {
  display: flex;
  gap: 5px;
  padding: 0 8px;
  min-height: 44px;
  font-size: 13px;
}
.categories .shuffle:hover {
  background: var(--tint);
  border-radius: 12px;
}
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.market-item {
  position: relative;
  min-width: 0;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 16px;
  transition: transform 0.16s ease;
}
.market-item:hover {
  transform: translateY(-2px);
  border-color: var(--buy-edge);
}
.buy-card-link,
.buy-placeholder {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0 10px;
  padding: 20px;
  grid-template-rows: 44px auto 1fr auto auto;
}
.buy-card-link {
  text-decoration: none;
  color: inherit;
  height: 100%;
  border-radius: inherit;
}
.buy-card-link:focus-visible {
  outline: 2px solid var(--buy-focus);
}
.stamp {
  width: 42px;
  height: 42px;
}
.meta {
  display: grid;
  font-size: 13px;
  grid-column: 2/-1;
  padding-right: 32px;
}
.meta small,
.quotes,
footer {
  font-size: 12px;
  color: var(--muted);
}
.market-item h3,
.market-item p {
  grid-column: 1/-1;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
  -webkit-line-clamp: 2;
}
.market-item h3 {
  margin: 16px 0 5px;
}
.market-item p {
  align-self: start;
  color: var(--muted);
  min-height: 46px;
  margin-bottom: 20px;
}
.market-item .b-price {
  grid-column: 1/3;
  font-size: 21px;
}
.quotes {
  text-align: right;
}
.quotes span {
  display: none;
}
footer {
  grid-column: 1/-1;
  display: flex;
  gap: 5px;
  align-items: center;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
footer em {
  margin-left: auto;
  font-style: normal;
  font-weight: 600;
}
footer em,
footer svg:last-child {
  color: var(--accent);
}
.soon {
  color: var(--buy-notice);
}
.save {
  position: absolute;
  top: 16px;
  right: 8px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
}
.save[aria-pressed='true'] svg {
  fill: currentColor;
}
.buy-placeholder {
  pointer-events: none;
}
.buy-placeholder .stamp {
  border-radius: 12px;
}
.buy-placeholder .meta,
.placeholder-details {
  gap: 9px;
}
.buy-placeholder .meta span:first-child {
  width: 56%;
}
.buy-placeholder .meta span:last-child,
.placeholder-details span:last-child {
  width: 76%;
}
.placeholder-title {
  grid-column: 1/-1;
  width: 88%;
  height: 16px;
  margin: 21px 0 10px;
}
.placeholder-details {
  grid-column: 1/-1;
  display: grid;
  margin: 6px 0 30px;
}
.placeholder-price {
  grid-column: 1/3;
  width: min(96px, 85%);
  height: 18px;
  margin-block: 5px;
}
.buy-placeholder .quotes {
  width: 56px;
}
.buy-placeholder footer span {
  width: 46%;
  margin-block: 4px;
}
@media (max-width: 1023px) {
  .illustration {
    width: 25%;
    left: 51%;
  }
  .copy p {
    max-width: 248px;
  }
  .market-hero {
    padding: 20px;
  }
  .cards {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .tools {
    gap: 6px;
    grid-template-columns: minmax(0, 1fr) repeat(3, auto) 120px;
  }
  .tools .b-btn {
    padding-inline: 9px;
  }
  .buy-placeholder:nth-child(n + 7) {
    display: none;
  }
  .placeholder-price {
    margin-block: 3px;
  }
  .buy-card-link,
  .buy-placeholder {
    padding: 16px;
  }
  .market-item .b-price {
    font-size: 18px;
  }
}
@media (max-width: 767px) {
  .market-hero {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 16px;
    min-height: 120px;
    border-radius: 17px;
  }
  .market-hero h1 {
    font-size: 21px;
  }
  .market-hero h1 svg {
    width: 16px;
    height: 16px;
  }
  .illustration {
    left: auto;
    right: 0;
    width: min(45%, calc(100% - 204px), 224px);
    transform: translateY(-50%);
  }
  .actions {
    gap: 7px;
  }
  .actions .b-btn {
    padding: 7px 9px;
    gap: 4px;
    font-size: 13px;
  }
  .market-hero p,
  .mine svg,
  .meta,
  .placeholder-details,
  .market-item p,
  footer,
  .categories span {
    display: none;
  }
  .market-hero .mine {
    border: 0;
  }
  .tools {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: 12px 0 6px;
  }
  .lookup {
    grid-column: 1/3;
  }
  .tools select {
    grid-column: 3;
    grid-row: 1;
    font-size: 13px;
    padding: 5px;
  }
  .tools .b-btn {
    font-size: 12px;
    padding: 6px 3px;
    gap: 4px;
  }
  .categories {
    margin-bottom: 10px;
    gap: 0;
  }
  .categories .shuffle {
    padding: 0 4px;
  }
  .summary-placeholder {
    padding-inline: 8px;
  }
  .summary-placeholder .list-placeholder {
    width: 50px;
  }
  .cards {
    display: block;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid var(--line);
  }
  .market-item {
    border: none;
    border-radius: 0;
  }
  .market-item + .market-item {
    border-top: 1px solid var(--line);
  }
  .market-item:hover {
    transform: none;
  }
  .buy-card-link:focus-visible {
    outline-offset: -2px;
  }
  .buy-card-link,
  .buy-placeholder {
    grid-template-columns: 36px minmax(0, 1fr) auto;
    gap: 4px 8px;
    padding: 14px 12px;
    min-height: 86px;
    grid-template-rows: auto auto;
  }
  .stamp {
    grid-row: 1/3;
    width: 36px;
    height: 36px;
  }
  .market-item .b-price {
    grid-column: 3;
    grid-row: 2;
    font-size: 16px;
    white-space: nowrap;
  }
  .b-price small {
    font-size: 10px;
  }
  .market-item h3 {
    grid-column: 2;
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .placeholder-title {
    grid-column: 2;
    height: 14px;
    margin: 0;
  }
  .placeholder-price {
    grid-column: 3;
    grid-row: 2;
    width: 62px;
    height: 15px;
    margin: 0;
  }
  .buy-placeholder .quotes {
    width: 72%;
  }
  .quotes {
    grid-column: 2;
    text-align: left;
  }
  .soon-mobile span {color:var(--buy-notice)}
  .quotes span {
    display: inline;
  }
  .save {
    top: 2px;
    right: 2px;
  }
}
@media (max-width: 359px) {
  .market-hero {
    padding-inline: 12px;
  }
  .actions .b-btn {
    padding-inline: 7px;
    font-size: 12px;
  }
  .illustration {
    width: calc(100% - 182px);
  }
  .market-item .b-price {
    font-size: 14px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .market-item {
    transition: none;
  }
  .market-item:hover { transform: none; }
}
</style>
