<template>
  <div class="buy-flow b-page b-stack">
    <router-link class="b-back" to="/?section=buy"><ArrowLeft :size="16" />求购广场</router-link>
    <div class="b-row spread ordertop">
      <h1>我的求购与订单</h1>
      <router-link class="b-btn primary" to="/buy-requests/new"><Plus :size="16" />发布求购</router-link>
    </div>
    <nav aria-label="求购视图">
      <button v-for="(name, id) in tabs" :key="id" :aria-pressed="id === tab" @click="switchTab(id)">
        {{ name }}
      </button>
    </nav>
    <form class="search" @submit.prevent="load(1)">
      <input
        type="search"
        v-model="search"
        @search="!search && load(1)"
        :placeholder="isOrders ? '搜索求购订单号或标题' : '搜索求购标题'"
        aria-label="搜索"
      />
      <select
        v-if="tab === 'mine' || tab === 'orders'"
        v-model="status"
        aria-label="筛选状态"
        @change="load(1)"
      >
        <option value="">全部状态</option>
        <option
          v-for="s in tab === 'orders'
            ? ['pending', 'paid', 'completed', 'expired', 'cancelled']
            : ['pending_review', 'open', 'negotiating', 'matched', 'rejected', 'blocked', 'closed']"
          :key="s"
          :value="s"
        >
          {{ buyLabel({ status: s }) }}
        </option>
      </select>
      <button class="b-btn"><Search :size="16" />搜索</button>
    </form>
    <div v-if="loading" role="status" class="b-empty">正在加载…</div>
    <div v-else-if="error" role="alert" class="b-empty">
      {{ error }} <button class="b-btn" @click="load(page)">重试</button>
    </div>
    <BuyEmpty
      v-else-if="!items.length"
      :filtered="filtered"
      :title="filtered ? '没有符合条件的记录' : emptyTitles[tab]"
    >
      <button v-if="filtered" class="b-btn light" @click="reset">清除筛选</button>
      <router-link v-else-if="tab === 'mine'" class="b-btn light" to="/buy-requests/new"
        ><Plus :size="16" />发布求购</router-link
      >
      <router-link v-else class="b-btn light" to="/?section=buy">逛逛求购广场</router-link>
    </BuyEmpty>
    <div v-else class="rows b-panel">
      <div v-for="item in items" :key="item.orderNo || item.id" class="entry request-card">
        <BuyArt
          class="icon"
          :category="item.category || item.request?.category || '其他'"
          :symbol="item.categoryIcon || item.request?.categoryIcon"
        />
        <div>
          <div class="b-row">
            <h3 class="request-title">{{ item.title || item.requestTitle || item.request?.title }}</h3>
            <span class="b-tag" :data-tone="buyTone(item)">{{ buyLabel(item) }}</span>
          </div>
          <p class="b-muted">
            <template v-if="isOrders"
              >{{ item.myRole === 'requester' ? '我购买的' : '我提供的' }} · {{ item.orderNo }}</template
            >
            <template v-else-if="tab === 'mine'"
              >{{ item.sessionCount || 0 }} 人洽谈 · {{ item.quoteCount || 0 }} 份有效报价</template
            >
            <template v-else
              >{{ item.counterpartyPublicUsername }} · {{ item.unreadCount || 0 }} 条未读</template
            >
            · {{ formatRelativeTime(item.updatedAt || item.createdAt) }}
          </p>
          <p v-if="item.reviewReason" class="b-note" data-tone="notice">审核反馈 · {{ item.reviewReason }}</p>
        </div>
        <strong
          >{{
            item.amount ??
            (item.offer ? item.offer.cents / 100 : item.budgetPrice || item.request?.budgetPrice)
          }}
          <small>LDC</small></strong
        >
        <div class="b-row">
          <router-link
            v-if="tab === 'mine' && ['rejected', 'closed'].includes(item.status)"
            class="b-btn light"
            :to="{ path: '/buy-requests/new', query: { edit: item.id } }"
            ><PencilLine :size="15" />修改重提</router-link
          >
          <router-link class="b-btn" :to="target(item)"
            >{{ isOrders ? '查看订单' : item.sessionCount || tab === 'joined' ? '查看洽谈' : '查看详情'
            }}<ChevronRight :size="15"
          /></router-link>
        </div>
      </div>
    </div>
    <div v-if="pages > 1" class="b-pager">
      <button class="b-btn" :disabled="loading || page === 1" @click="load(page - 1)">上一页</button
      >{{ page }} / {{ pages
      }}<button class="b-btn" :disabled="loading || page === pages" @click="load(page + 1)">下一页</button>
    </div>
  </div>
</template>
<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PencilLine, Plus, ArrowLeft, Search, ChevronRight } from '@lucide/vue'
import BuyEmpty from '@/components/buy/BuyEmpty.vue'
import BuyArt from '@/components/buy/BuyArt.vue'
import { buyLabel, buyTone } from '@/components/buy/presentation'
import '@/components/buy/buy.css'
import { formatRelativeTime } from '@/utils/format'
import { fetchMyBuyRequestsRequest } from '@/services/shop/buyRequestService'
import { fetchMyConversations, resolveConversationPath } from '@/services/shop/conversationService'
import { fetchMyBuyOrdersRequest } from '@/services/shop/orderService'
const route = useRoute(),
  router = useRouter()
const tabs = { mine: '我发布的', joined: '我参与的', matched: '我达成的', orders: '求购订单' }
const tab = computed(() => (Object.hasOwn(tabs, route.query.tab) ? route.query.tab : 'mine'))
const isOrders = computed(() => ['orders', 'matched'].includes(tab.value))
const items = ref([]),
  page = ref(1),
  pages = ref(0),
  search = ref(''),
  status = ref(''),
  loading = ref(false),
  error = ref('')
const filtered = ref(false)
const emptyTitles = {
  mine: '还没有发布过求购',
  joined: '还没有参与过洽谈',
  matched: '还没有达成的求购',
  orders: '还没有求购订单'
}
let controller
function reset() {
  status.value = ''
  search.value = ''
  load(1)
}
function switchTab(id) {
  router.replace({ query: { tab: id } })
}
function target(item) {
  if (isOrders.value) return '/user/buy-orders/' + encodeURIComponent(item.orderNo)
  return tab.value === 'joined' ? resolveConversationPath(item) : '/buy-request/' + item.id
}
async function load(n) {
  controller?.abort()
  const active = (controller = new AbortController())
  loading.value = true
  error.value = ''
  const options = { page: n, pageSize: 20, status: status.value, search: search.value, signal: active.signal }
  try {
    const result = await (tab.value === 'mine'
      ? fetchMyBuyRequestsRequest(options)
      : tab.value === 'joined'
        ? fetchMyConversations({ ...options, role: 'provider' })
        : fetchMyBuyOrdersRequest({ ...options, status: tab.value === 'matched' ? 'matched' : status.value }))
    if (active.signal.aborted) return
    if (!result.success) throw new Error(result.error || '加载失败')
    filtered.value = Boolean(options.search.trim() || options.status)
    const data = result.data
    items.value = data.requests || data.conversations || data.sessions || data.orders || []
    page.value = n
    pages.value = data.pagination.totalPages
  } catch (e) {
    if (!active.signal.aborted) error.value = e.message
  } finally {
    if (active === controller) loading.value = false
  }
}
watch(
  tab,
  () => {
    reset()
  },
  { immediate: true }
)
onUnmounted(() => controller?.abort())
</script>
<style scoped>
.ordertop h1 {
  margin: 0;
  font-size: var(--text-display);
  font-weight: 700;
  line-height: 1.2;
}
nav {
  display: flex;
  gap: 32px;
  overflow: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--line);
}
nav button {
  background: none;
  border: 0;
  border-bottom: 3px solid transparent;
  color: var(--muted);
  font-weight: 600;
  font-size: 15px;
  padding: 8px 2px;
  white-space: nowrap;
  cursor: pointer;
  min-height: 46px;
}
nav button:focus-visible {
  outline-offset: -3px;
}
nav button:hover,
nav button[aria-pressed='true'] {
  color: var(--accent);
}
nav button[aria-pressed='true'] {
  border-color: var(--buy-primary);
}
.search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
}
.search:has(select) {
  grid-template-columns: minmax(0, 1fr) 154px auto;
}
.b-panel.rows {
  padding: 0 24px;
}
.entry {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto auto;
  gap: 18px;
  align-items: center;
  padding: 20px 0;
}
.entry + .entry {
  border-top: 1px solid var(--line);
}
.entry .icon {
  width: 44px;
  height: 44px;
  color: var(--accent);
  border-radius: 12px;
  background: var(--tint);
}
.entry svg.icon {
  padding: 10px;
}
.entry strong {
  color: var(--accent);
  font-size: 17px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-align: right;
}
.entry strong small {
  font-size: 12px;
}
.entry p {
  margin-top: 6px;
}
.entry > div:last-child {
  min-width: 226px;
  justify-content: flex-end;
  gap: 10px;
}
.entry .b-btn {
  padding: 8px 12px;
  font-size: 13px;
}
@media (max-width: 1023px) {
  .entry {
    grid-template-columns: 40px minmax(0, 1fr) auto;
    gap: 10px;
  }
  .entry .icon {
    width: 40px;
    height: 40px;
  }
  .entry > div:last-child {
    grid-column: 2/-1;
    min-width: 0;
  }
}
@media (max-width: 767px) {
  nav {
    gap: 14px;
  }
  nav button {
    font-size: 14px;
  }
  .b-panel.rows {
    padding: 0 14px;
  }
  .entry {
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 16px 0;
    gap: 12px 6px;
  }
  .entry > div:first-of-type {
    grid-column: 1/-1;
  }
  .entry .icon {
    display: none;
  }
  .entry strong {
    text-align: left;
    font-size: 15px;
  }
  .entry h3 {
    font-size: 15px;
  }
  .entry > div:last-child {
    gap: 6px;
  }
  .entry .b-btn {
    font-size: 12px;
    gap: 3px;
    padding: 8px;
  }
  .search {
    gap: 6px;
  }
  .search:has(select) {
    grid-template-columns: minmax(0, 1fr) 107px auto;
  }
  .search select {
    font-size: 13px;
    padding: 5px;
  }
  .search button {
    padding-inline: 9px;
  }
  .search input::placeholder {
    font-size: 13px;
  }
}
@media (max-width: 639px) {
  .entry > div:last-child:has(> :nth-child(2)) {
    grid-column: 1/-1;
  }
  .entry .b-btn {
    flex: 1;
    font-size: 13px;
    padding-inline: 12px;
  }
  .search:has(select) {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .search input {
    grid-column: 1/-1;
  }
  .ordertop h1 {
    font-size: 20px;
  }
}
</style>
