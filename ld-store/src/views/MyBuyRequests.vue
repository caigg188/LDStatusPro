<template>
  <div class="buy-flow b-page b-stack">
    <router-link class="b-back" to="/?section=buy"><ArrowLeft :size="16" />求购广场</router-link>
    <div class="b-row spread">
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
        :placeholder="isOrders ? '搜索求购订单号或标题' : '搜索求购标题'"
        aria-label="搜索"
      />
      <select v-if="tab === 'mine' || tab === 'orders'" v-model="status" aria-label="筛选状态" @change="load(1)">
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
    <div v-else-if="!items.length" class="b-empty">
      暂无相关记录　<router-link to="/?section=buy">逛逛求购广场</router-link>
    </div>
    <div v-else class="rows b-panel">
      <div v-for="item in items" :key="item.orderNo || item.id" class="entry request-card">
        <BuyArt class="icon" :category="item.category || item.request?.category || '其他'" />
        <div>
          <div class="b-row">
            <h3 class="request-title">{{ item.title || item.requestTitle || item.request?.title }}</h3>
            <span class="b-tag">{{ buyLabel(item) }}</span>
          </div>
          <p class="b-muted">
            <template v-if="isOrders"
              >{{ item.myRole === 'requester' ? '我购买的' : '我提供的' }} · {{ item.orderNo }}</template
            >
            <template v-else-if="tab === 'mine'"
              >{{ item.sessionCount || 0 }} 人洽谈 · {{ item.quoteCount || 0 }} 份有效报价</template
            >
            <template v-else>{{ item.counterpartyPublicUsername }} · {{ item.unreadCount || 0 }} 条未读</template>
            · {{ formatRelativeTime(item.updatedAt || item.createdAt) }}
          </p>
          <p v-if="item.reviewReason" class="b-note">审核反馈 · {{ item.reviewReason }}</p>
        </div>
        <strong
          >{{
            item.amount ?? (item.offer ? item.offer.cents / 100 : item.budgetPrice || item.request?.budgetPrice)
          }}
          LDC</strong
        >
        <div class="b-row">
          <router-link
            v-if="tab === 'mine' && ['rejected', 'closed'].includes(item.status)"
            class="b-btn primary"
            :to="{ path: '/buy-requests/new', query: { edit: item.id } }"
            >修改重提</router-link
          >
          <router-link class="b-btn" :to="target(item)"
            >{{ isOrders ? '查看订单' : item.sessionCount || tab === 'joined' ? '查看洽谈' : '查看详情'
            }}<ChevronRight :size="15"
          /></router-link>
        </div>
      </div>
    </div>
    <div v-if="pages > 1" class="b-pager">
      <button class="b-btn" :disabled="loading || page === 1" @click="load(page - 1)">上一页</button>{{ page }} /
      {{ pages
      }}<button class="b-btn" :disabled="loading || page === pages" @click="load(page + 1)">下一页</button>
    </div>
  </div>
</template>
<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, ArrowLeft, Search, ChevronRight } from '@lucide/vue'
import BuyArt from '@/components/buy/BuyArt.vue'
import { buyLabel } from '@/components/buy/presentation'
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
let controller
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
    search.value = ''
    status.value = ''
    load(1)
  },
  { immediate: true }
)
onUnmounted(() => controller?.abort())
</script>
<style scoped>
nav {
  display: flex;
  gap: 24px;
  overflow: auto;
  border-bottom: 1px solid var(--line);
}
nav button {
  background: none;
  border: none;
  color: var(--muted);
  font-weight: 600;
  padding: 12px 0;
  white-space: nowrap;
  cursor: pointer;
  min-height: 44px;
}
nav button[aria-pressed='true'] {
  color: var(--ink);
  border-bottom: 3px solid var(--accent);
}
.search {
  display: flex;
  gap: 10px;
}
.search input {
  flex: 1;
}
.rows {
  padding: 0 20px;
}
.entry {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  gap: 20px;
  align-items: center;
  padding: 20px 0;
}
.entry + .entry {
  border-top: 1px solid var(--line);
}
.entry .icon {
  width: 44px;
  height: 44px;
}
.entry p {
  margin-top: 6px;
}
@media (max-width: 767px) {
  nav {
    gap: 16px;
  }
  .entry {
    grid-template-columns: 1fr auto;
    gap: 12px;
  }
  .entry > div:first-of-type {
    grid-column: 1/-1;
  }
  .entry .icon {
    display: none;
  }
  .entry h3 {
    font-size: 15px;
  }
  .search {
    gap: 6px;
  }
  .search select {
    width: 100px;
  }
}
</style>
