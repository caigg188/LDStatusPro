<template>
  <div class="messages-page" :class="{ 'buy-messages':activeTab==='buy' }">
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">我的消息</h1>
          <p class="page-subtitle">集中查看系统消息与求购洽谈进展</p>
        </div>
      </div>

      <div class="summary-card">
        <div v-for="item in unreadCounts" :key="item.label" class="summary-item">
          <span class="summary-label">{{ item.label }}</span>
          <span class="summary-value" :class="{ highlight: item.highlight }">
            <template v-if="item.ready">{{ item.value }}</template>
            <template v-else-if="item.failed">—</template>
            <template v-else>
              <span class="sr-only">正在加载</span>
              <span class="list-placeholder" aria-hidden="true"></span>
            </template>
          </span>
        </div>
      </div>

      <LiquidTabs
        :modelValue="activeTab"
        :tabs="messageTabs"
        class="tab-switch"
        layout="equal"
        aria-label="消息分类"
        @update:modelValue="switchTab"
      />

      <section v-if="activeTab === 'system'" class="panel-wrap">
        <div class="toolbar">
          <AppSelect
            v-model="systemFilter.readStatus"
            class="toolbar-select"
            :options="systemReadStatusOptions"
            placeholder="全部状态"
            variant="toolbar"
            @change="loadSystemMessages(true)"
          />
          <div class="toolbar-search">
            <input
              v-model="systemFilter.search"
              type="text"
              class="toolbar-input"
              placeholder="搜索系统消息"
              aria-label="搜索系统消息"
              @keyup.enter="loadSystemMessages(true)"
            />
            <button class="toolbar-search-btn" aria-label="执行系统消息搜索" title="搜索" @click="loadSystemMessages(true)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </button>
            <button v-if="systemFilter.search" class="toolbar-search-clear" aria-label="清空系统消息搜索" title="清空" @click="resetSystemFilter">×</button>
          </div>
          <button
            class="toolbar-link-btn"
            :disabled="markAllSystemLoading || systemUnread <= 0"
            @click="markAllSystemRead"
          >
            {{ markAllSystemLoading ? '处理中...' : '全部已读' }}
          </button>
        </div>

        <div v-if="systemLoading" role="status">
          <span class="sr-only">正在加载系统消息</span>
          <div class="system-list" aria-hidden="true">
            <article v-for="n in 5" :key="n" class="system-card message-placeholder">
              <div class="placeholder-row">
                <span class="list-placeholder heading"></span>
                <span class="list-placeholder stamp"></span>
              </div>
              <span class="list-placeholder excerpt"></span>
              <span class="list-placeholder source"></span>
            </article>
          </div>
        </div>
        <div v-else-if="systemError" class="state-wrap" role="alert">
          {{ systemError }}
          <button class="mini-btn" @click="loadSystemMessages()">重试</button>
        </div>
        <div v-else-if="systemMessages.length === 0" class="state-wrap">
          <EmptyState icon="📭" text="暂无系统消息" hint="你的系统通知会显示在这里" />
        </div>

        <div v-else class="system-list">
          <article
            v-for="item in systemMessages"
            :key="item.id"
            class="system-card"
            :class="{ unread: !item.isRead }"
          >
            <div class="system-top">
              <h3 class="system-title">{{ item.title || '系统消息' }}</h3>
              <div class="system-heading-meta">
                <time
                  class="system-time"
                  :aria-label="formatMessageTime(item.createdAt)"
                  :title="formatMessageTime(item.createdAt)"
                >
                  <span class="system-time-relative">{{ formatRelativeTime(item.createdAt) }}</span>
                  <span class="system-time-exact" aria-hidden="true">· {{ formatStandardDateTime(item.createdAt) }}</span>
                </time>
                <span class="status-pill" :class="item.isRead ? 'read' : 'unread'">
                  {{ item.isRead ? '已读' : '未读' }}
                </span>
              </div>
            </div>

            <ExpandableText
              class="system-content"
              as="p"
              :text="item.content || '-'"
            />

            <div class="system-bottom">
              <span class="system-meta" :title="systemMessageTypeText(item.messageType)">
                {{ systemMessageTypeText(item.messageType) }}
              </span>
              <div class="system-actions">
                <button
                  v-if="!item.isRead"
                  class="mini-btn mark-read-btn"
                  :disabled="markingSystemId === item.id"
                  @click="markSystemMessageRead(item)"
                >
                  {{ markingSystemId === item.id ? '处理中...' : '标记已读' }}
                </button>
                <button v-if="item.link" class="mini-btn primary" @click="openSystemMessage(item)">查看详情</button>
              </div>
            </div>
          </article>
        </div>

        <div v-if="!systemLoading && !systemError && systemPagination.totalPages > 1" class="pager">
          <span class="pager-summary">共 {{ systemPagination.total }} 条，每页 {{ systemPagination.pageSize }} 条</span>
          <button :disabled="systemPagination.page <= 1" @click="goSystemPage(systemPagination.page - 1)">上一页</button>
          <span>{{ systemPagination.page }} / {{ systemPagination.totalPages }}</span>
          <button
            :disabled="systemPagination.page >= systemPagination.totalPages"
            @click="goSystemPage(systemPagination.page + 1)"
          >
            下一页
          </button>
        </div>
      </section>

      <section v-else class="panel-wrap">
        <div class="toolbar">
          <AppSelect
            v-model="buyFilter.role"
            class="toolbar-select"
            :options="buyRoleOptions"
            placeholder="全部身份"
            variant="toolbar"
            @change="loadSessions(true)"
          />
          <AppSelect
            v-model="buyFilter.status"
            class="toolbar-select"
            :options="sessionStatusOptions"
            placeholder="全部状态"
            variant="toolbar"
            @change="loadSessions(true)"
          />
          <div class="toolbar-search">
            <input
              v-model="buyFilter.search"
              type="text"
              class="toolbar-input"
              placeholder="搜索洽谈"
              aria-label="按求购标题或公开账号搜索洽谈"
              @keyup.enter="loadSessions(true)"
            />
            <button class="toolbar-search-btn" aria-label="执行求购洽谈搜索" title="搜索" @click="loadSessions(true)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </button>
            <button v-if="buyFilter.role || buyFilter.status || buyFilter.search" class="toolbar-search-clear" aria-label="清空求购洽谈筛选" title="清空" @click="resetBuyFilter">×</button>
          </div>
        </div>

        <div v-if="buyLoading" role="status">
          <span class="sr-only">正在加载求购洽谈</span>
          <div class="session-list" aria-hidden="true">
            <article v-for="n in 4" :key="n" class="session-card message-placeholder">
              <div class="card-top">
                <div class="top-main">
                  <span class="list-placeholder heading"></span>
                  <span class="list-placeholder request-info"></span>
                </div>
                <span class="list-placeholder stamp"></span>
              </div>
              <span class="list-placeholder owner"></span>
              <div class="preview"><span class="list-placeholder excerpt"></span></div>
              <div class="placeholder-row">
                <span class="list-placeholder source"></span>
                <span class="list-placeholder stamp"></span>
              </div>
            </article>
          </div>
        </div>
        <div v-else-if="buyError" class="state-wrap" role="alert">
          {{ buyError }}
          <button class="mini-btn" @click="loadSessions()">重试</button>
        </div>
        <div v-else-if="sessions.length === 0" class="state-wrap">
          <EmptyState icon="🌱" text="暂无洽谈会话" hint="先去求购广场发起或参与洽谈" />
        </div>

        <div v-else class="session-list">
          <article
            v-for="item in sessions"
            :key="item.conversationId || item.id"
            class="session-card"
            :class="{ 'has-unread': Number(item.unreadCount || 0) > 0 }"
          >
            <div class="card-top">
              <div class="top-main">
                <h3 class="request-title">{{ item.request?.title || '-' }}</h3>
                <p class="request-meta">
                  <span>{{ formatPrice(item.request?.budgetPrice || 0) }} LDC</span>
                  <span>·</span>
                  <span>{{ requestStatusText(item.request?.status) }}</span>
                  <span>·</span>
                  <span>{{ formatRelativeTime(item.lastMessageAt || item.updatedAt || item.createdAt) }}</span>
                </p>
              </div>
              <div class="top-right">
                <span v-if="Number(item.unreadCount || 0) > 0" class="new-msg-pill">新消息</span>
                <span class="role-badge">{{ roleText(item.role) }}</span>
                <span class="status-badge" :class="`status-${item.status}`">{{ item.recovery ? buyLabel(item) : sessionStatusText(item.status) }}</span>
                <span v-if="isDealCompleted(item)" class="deal-badge">已成交</span>
              </div>
            </div>

            <div class="identity-row">
              <span>对方公开账号：{{ item.counterpartyPublicUsername || '-' }}</span>
              <span v-if="item.offer">{{ item.offer.role === 'provider' ? '最新报价' : '买家还价' }} {{ formatPrice(item.offer.cents / 100) }} LDC</span>
            </div>

            <ExpandableText
              v-if="item.latestMessage?.content"
              class="latest-message"
              :text="item.latestMessage.content"
            />
            <div class="latest-message muted" v-else>
              暂无消息
            </div>

            <div class="card-bottom">
              <span class="unread-badge" v-if="item.unreadCount > 0">未读 {{ item.unreadCount }}</span>
              <span class="unread-badge muted" v-else>已读</span>
              <button class="enter-btn" @click="openSession(item)">进入会话</button>
            </div>
          </article>
        </div>

        <div v-if="!buyLoading && !buyError && buyPagination.totalPages > 1" class="pager">
          <span class="pager-summary">共 {{ buyPagination.total }} 条，每页 {{ buyPagination.pageSize }} 条</span>
          <button :disabled="buyPagination.page <= 1" @click="goBuyPage(buyPagination.page - 1)">上一页</button>
          <span>{{ buyPagination.page }} / {{ buyPagination.totalPages }}</span>
          <button :disabled="buyPagination.page >= buyPagination.totalPages" @click="goBuyPage(buyPagination.page + 1)">
            下一页
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { buyLabel } from '@/components/buy/presentation'
import { normalizeResourceId } from '@/utils/resourceId'
import { onMounted, onUnmounted, reactive, ref, computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import {
  fetchSystemMessagesRequest,
  markAllSystemMessagesReadRequest,
  markSystemMessageReadRequest
} from '@/services/shop/messageService'
import { useNotificationSummaryStore } from '@/stores/notificationSummary'
import { useToast } from '@/composables/useToast'
import { formatMessageTime, formatPrice, formatRelativeTime, formatStandardDateTime } from '@/utils/format'
import { fetchMyConversations, resolveConversationPath } from '@/services/shop/conversationService'
import AppSelect from '@/components/common/AppSelect.vue'
import LiquidTabs from '@/components/common/LiquidTabs.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ExpandableText from '@/components/common/ExpandableText.vue'

const router = useRouter()
const toast = useToast()
const notificationSummaryStore = useNotificationSummaryStore()
const {
  lastSuccessfulSyncAt,
  totalUnread,
  systemUnread,
  buyChatUnread
} = storeToRefs(notificationSummaryStore)
const MESSAGE_PAGE_SIZE = 20

const activeTab = ref('system')

const messageTabs = computed(() => [
  { value: 'system', label: `系统消息${systemUnread.value > 0 ? ' ' + unreadDisplay(systemUnread.value) : ''}`, icon: '📬' },
  { value: 'buy', label: `求购洽谈${buyChatUnread.value > 0 ? ' ' + unreadDisplay(buyChatUnread.value) : ''}`, icon: '💬' }
])

// 系统消息
const systemLoading = ref(true)
const systemLoaded = ref(false)
const systemError = ref('')
let systemRequestId = 0
const markAllSystemLoading = ref(false)
const markingSystemId = ref(0)
const systemMessages = ref([])
const systemFilter = reactive({
  readStatus: '',
  search: ''
})
const systemPagination = reactive({
  page: 1,
  pageSize: MESSAGE_PAGE_SIZE,
  total: 0,
  totalPages: 0
})

const systemReadStatusOptions = [
  { value: 'unread', label: '仅未读' },
  { value: 'read', label: '仅已读' }
]

// 求购洽谈
const buyLoading = ref(true)
const buyLoaded = ref(false)
const buyError = ref('')
let buyRequestId = 0
let applyingBuySummary = false
const sessions = ref([])
const buyFilter = reactive({
  role: '',
  status: '',
  search: ''
})
const buyPagination = reactive({
  page: 1,
  pageSize: MESSAGE_PAGE_SIZE,
  total: 0,
  totalPages: 0
})

const unreadCounts = computed(() => {
  const synced = lastSuccessfulSyncAt.value > 0
  const systemReady = synced || systemLoaded.value
  const buyReady = synced || buyLoaded.value
  return [
    { label: '总未读', value: totalUnread.value, ready: systemReady && buyReady, failed: systemError.value || buyError.value, highlight: true },
    { label: '系统未读', value: systemUnread.value, ready: systemReady, failed: systemError.value },
    { label: '洽谈未读', value: buyChatUnread.value, ready: buyReady, failed: buyError.value }
  ]
})

const buyRoleOptions = [
  { value: 'requester', label: '我是求购方' },
  { value: 'provider', label: '我是服务方' }
]

const sessionStatusOptions = [
  { value: 'negotiating', label: '洽谈中' },
  { value: 'paid', label: '已支付' },
  { value: 'closed', label: '已关闭' },
  { value: 'cancelled', label: '已取消' }
]

let unsubscribeRealtime = null
let realtimeRefreshTimer = null
const staleTabs = new Set()

function unreadDisplay(value) {
  const count = Number(value || 0)
  return count > 99 ? '99+' : String(count)
}

function roleText(role) {
  if (role === 'requester') return '求购方'
  if (role === 'provider') return '服务方'
  return role || '未知'
}

function requestStatusText(status) {
  const map = {
    pending_review: '待审核',
    rejected: '审核未通过',
    open: '开放中',
    negotiating: '洽谈中',
    matched: '已匹配',
    closed: '已关闭',
    blocked: '已处理'
  }
  return map[status] || status || '-'
}

function sessionStatusText(status) {
  return sessionStatusOptions.find((item) => item.value === status)?.label || status
}

function systemMessageTypeText(type) {
  const map = {
    system: '系统通知',
    notification: '系统通知',
    seller_pending_delivery: '待发货提醒',
    seller_fulfillment_deadline: '卖家发货时限提醒',
    buyer_fulfillment_deadline: '买家发货保障通知',
    seller_fulfillment_policy: '卖家履约记录通知',
    buyer_refund_processing: '退款处理中',
    seller_refund_processing: '退款处理通知',
    buyer_refund_succeeded: '退款成功通知',
    seller_refund_succeeded: '退款成功通知',
    buyer_refund_failed: '退款异常通知',
    seller_refund_failed: '退款异常通知',
    buyer_refund_unknown: '退款待核对通知',
    seller_refund_unknown: '退款待核对通知',
    buyer_refund_exception: '退款异常通知',
    seller_refund_exception: '退款异常通知',
    refund_reconciled: '退款核对结果',
    refund_refund_appeal_reply_buyer: '售后申诉回复',
    refund_refund_appeal_reply_seller: '售后申诉回复',
    refund_refund_appeal_message_buyer: '卖家回复申诉',
    refund_refund_appeal_message_seller: '买家回复申诉',
    buyer_refund_external_dispute: 'Credit 处理通知',
    seller_refund_external_dispute: 'Credit 处理通知',
    zero_stock_auto_offline: '库存下架提醒',
    product_offline: '物品下架通知',
    product_comment: '商品评论通知',
    comment_reply: '评论回复通知',
    product_restock: '商品补货通知',
    seller_restock_alert: '卖家补货提醒',
    restock_alert: '卖家补货提醒',
    top_service_active: '甄选服务生效通知',
    top_service_expired: '甄选服务到期通知',
    buyer_order_delivered: '物品发货提醒'
  }
  return map[String(type || '').trim()] || '系统通知'
}

function isDealCompleted(session) {
  const paymentStatus = String(session?.paymentOrderStatus || '')
  if (paymentStatus === 'completed' || paymentStatus === 'paid') return true
  return Number(session?.contactUnlockedAt || 0) > 0
}

async function loadSystemMessages(reset = false, background = false) {
  if (reset) systemPagination.page = 1

  const requestId = ++systemRequestId
  const silent = background && systemLoaded.value && !systemLoading.value && !systemError.value
  systemError.value = ''
  systemLoading.value = !silent
  try {
    const result = await fetchSystemMessagesRequest({
      page: systemPagination.page,
      pageSize: systemPagination.pageSize,
      readStatus: systemFilter.readStatus,
      search: systemFilter.search
    })
    if (requestId !== systemRequestId) return
    if (!result.success) throw new Error(result.error || '加载系统消息失败')
    systemLoaded.value = true

    systemMessages.value = result.data?.messages || []
    const pageData = result.data?.pagination || {}
    systemPagination.page = Number(pageData.page || systemPagination.page || 1)
    systemPagination.pageSize = Number(pageData.pageSize || MESSAGE_PAGE_SIZE)
    systemPagination.total = Number(pageData.total || 0)
    systemPagination.totalPages = Number(pageData.totalPages || 0)

    notificationSummaryStore.setSystemUnread(Number(result.data?.summary?.totalUnread || 0))
  } catch (error) {
    if (requestId !== systemRequestId) return
    const message = error.message || '加载系统消息失败'
    if (silent) toast.error(message)
    else systemError.value = message
  } finally {
    if (requestId === systemRequestId) systemLoading.value = false
  }
}

function resetSystemFilter() {
  systemFilter.readStatus = ''
  systemFilter.search = ''
  loadSystemMessages(true)
}

function goSystemPage(page) {
  if (page < 1 || page > systemPagination.totalPages) return
  systemPagination.page = page
  loadSystemMessages()
}

async function markSystemMessageRead(item) {
  const messageId = normalizeResourceId(item?.id || 0)
  if (!messageId || item.isRead || markingSystemId.value === messageId) return

  markingSystemId.value = messageId
  try {
    const result = await markSystemMessageReadRequest(messageId)
    if (!result.success) {
      toast.error(result.error || '标记已读失败')
      return
    }

    item.isRead = true
    item.readAt = Date.now()

    notificationSummaryStore.markSystemRead(1)
  } catch (error) {
    toast.error(error.message || '标记已读失败')
  } finally {
    markingSystemId.value = 0
  }
}

async function markAllSystemRead() {
  if (markAllSystemLoading.value || Number(systemUnread.value || 0) <= 0) return

  markAllSystemLoading.value = true
  try {
    const result = await markAllSystemMessagesReadRequest()
    if (!result.success) {
      toast.error(result.error || '全部标记已读失败')
      return
    }

    notificationSummaryStore.markAllSystemRead()
    await loadSystemMessages()
    toast.success('已全部标记为已读')
  } catch (error) {
    toast.error(error.message || '全部标记已读失败')
  } finally {
    markAllSystemLoading.value = false
  }
}

async function openSystemMessage(item) {
  if (!item) return
  if (!item.isRead) {
    await markSystemMessageRead(item)
  }
  if (item.link) {
    router.push(item.link)
  }
}

async function loadSessions(reset = false, background = false) {
  if (reset) buyPagination.page = 1

  const requestId = ++buyRequestId
  const syncAtStart = lastSuccessfulSyncAt.value
  const silent = background && buyLoaded.value && !buyLoading.value && !buyError.value
  buyError.value = ''
  buyLoading.value = !silent
  try {
    const result = await fetchMyConversations({
      type: 'buy_request',
      page: buyPagination.page,
      pageSize: buyPagination.pageSize,
      status: buyFilter.status,
      role: buyFilter.role,
      search: buyFilter.search.trim()
    })
    if (requestId !== buyRequestId) return
    if (!result.success) throw new Error(result.error || '加载会话失败')
    buyLoaded.value = true

    sessions.value = result.data?.conversations || result.data?.sessions || []
    const pageData = result.data?.pagination || {}
    buyPagination.page = Number(pageData.page || buyPagination.page || 1)
    buyPagination.pageSize = Number(pageData.pageSize || MESSAGE_PAGE_SIZE)
    buyPagination.total = Number(pageData.total || 0)
    buyPagination.totalPages = Number(pageData.totalPages || 0)

    // A filtered page is not the global total. Never undo a newer SSE snapshot.
    if (syncAtStart === lastSuccessfulSyncAt.value && result.data?.summary) {
      applyingBuySummary = true
      try {
        notificationSummaryStore.setBuyChatSummary(result.data.summary)
      } finally {
        applyingBuySummary = false
      }
    }
  } catch (error) {
    if (requestId !== buyRequestId) return
    const message = error.message || '加载会话失败'
    if (silent) toast.error(message)
    else buyError.value = message
  } finally {
    if (requestId === buyRequestId) buyLoading.value = false
  }
}

function resetBuyFilter() {
  buyFilter.role = ''
  buyFilter.status = ''
  buyFilter.search = ''
  loadSessions(true)
}

function goBuyPage(page) {
  if (page < 1 || page > buyPagination.totalPages) return
  buyPagination.page = page
  loadSessions()
}

function openSession(session) {
  const path = resolveConversationPath(session)
  if (!path) return
  router.push(path)
}

function refreshActiveTab() {
  if (!staleTabs.delete(activeTab.value)) return
  if (activeTab.value === 'system') loadSystemMessages(false, true)
  else loadSessions(false, true)
}

function switchTab(tab) {
  activeTab.value = tab
  refreshActiveTab()
}

function invalidateTab(tab) {
  staleTabs.add(tab)
  if (document.visibilityState !== 'visible' || activeTab.value !== tab) return
  clearTimeout(realtimeRefreshTimer)
  realtimeRefreshTimer = setTimeout(refreshActiveTab, 120)
}

function handleRealtimeEvent(event) {
  if (event.type === 'system-message.changed') invalidateTab('system')
  if (event.type === 'buy-message.created') invalidateTab('buy')
}

function resumeInbox() {
  if (document.visibilityState !== 'visible') return
  // Reconnect and foreground transitions can miss changes with no net unread delta.
  invalidateTab('buy')
  if (activeTab.value === 'system') refreshActiveTab()
}

watch(() => notificationSummaryStore.isRealtimeConnected, connected => {
  if (connected) resumeInbox()
})
watch(buyChatUnread, () => {
  if (!applyingBuySummary) invalidateTab('buy')
}, { flush: 'sync' })

onMounted(() => {
  document.addEventListener('visibilitychange', resumeInbox)
  unsubscribeRealtime = notificationSummaryStore.subscribeEvents(handleRealtimeEvent)
  loadSystemMessages(true)
  loadSessions(true)
})

onUnmounted(() => {
  systemRequestId++
  buyRequestId++
  document.removeEventListener('visibilitychange', resumeInbox)
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  if (realtimeRefreshTimer) clearTimeout(realtimeRefreshTimer)
})
</script>

<style scoped>
.messages-page {
  min-height: 100vh;
  background: var(--bg-primary);
}

.page-container {
  max-width: 980px;
  padding-bottom: var(--page-end);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: var(--space-4);
}

.page-title {
  margin: 0;
  font-size: var(--text-display);
  color: var(--text-primary);
}

.page-subtitle {
  margin: var(--space-2) 0 0;
  font-size: 13px;
  color: var(--text-tertiary);
}

.summary-card {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.summary-item {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  isolation: isolate;
}

.summary-label {
  font-size: 12px;
  color: var(--text-tertiary);
}

.summary-value {
  display: flex;
  align-items: center;
  height: 1.5em;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.summary-value .list-placeholder { height: 19px; width: 40px; }

.summary-value.highlight {
  color: var(--color-warning);
}

/* tab-switch via LiquidTabs */
.tab-switch {
  width: 100%;
  margin-bottom: 12px;
}

.panel-wrap {
  background: transparent;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.toolbar-select {
  flex-shrink: 0;
  min-width: 0;
}

.toolbar-search {
  flex: 1;
  position: relative;
  min-width: 0;
  display: flex;
  align-items: center;
}

.toolbar-input {
  width: 100%;
  height: 40px;
  box-sizing: border-box;
  padding: 0 12px;
  padding-right: 40px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 14px;
  transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
}

.toolbar-input:focus {
  outline: none;
  border-color: var(--color-success);
  background: var(--input-focus-bg);
  box-shadow: 0 2px 8px var(--glass-shadow-light);
}

.toolbar-input::placeholder {
  color: var(--text-placeholder);
}

.toolbar-search-btn {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 8px;
  background: var(--glass-bg-heavy);
  color: var(--text-secondary);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: none;
  cursor: pointer;
  transition: opacity 0.2s;
}

.toolbar-search-btn:hover {
  opacity: 0.85;
}

.toolbar-search-clear {
  position: absolute;
  right: 36px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: 50%;
  background: var(--bg-tertiary);
  color: var(--text-tertiary);
  border: none;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}

.toolbar-search-clear:hover {
  background: var(--border-color);
  color: var(--text-secondary);
}

.toolbar-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--palette-rgba-143-163-141-0p25);
  border-radius: 10px;
  background: var(--palette-rgba-143-163-141-0p1);
  backdrop-filter: blur(12px) saturate(180%);
  -webkit-backdrop-filter: blur(12px) saturate(180%);
  color: var(--palette-hex-6b8068);
  font-size: 13px;
  font-weight: 500;
  padding: 0 10px;
  height: 40px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.2s, color 0.2s;
}

.toolbar-link-btn:hover:not(:disabled) {
  border-color: var(--palette-rgba-143-163-141-0p45);
  color: var(--palette-hex-5a7060);
}

.toolbar-link-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.state-wrap:has(.empty-state) {
  padding: 0;
}

.state-wrap :deep(.empty-state) {
  padding: var(--space-6) var(--space-3);
}

.state-wrap {
  padding: 40px 12px;
  text-align: center;
  color: var(--text-tertiary);
}

.system-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.system-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 14px;
  padding: var(--space-4);
  isolation: isolate;
}

.system-card.unread {
  border-color: var(--palette-rgba-220-38-38-0p35);
  box-shadow: 0 10px 28px var(--palette-rgba-220-38-38-0p08);
}

.system-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.system-heading-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

.system-title {
  margin: 0;
  min-width: 0;
  flex: 1 1 auto;
  font-size: 16px;
  line-height: 1.45;
  color: var(--text-primary);
  overflow-wrap: anywhere;
}

.system-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.5;
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.status-pill {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  font-size: 11px;
  line-height: 1.4;
  border-radius: 999px;
  padding: 2px 8px;
  white-space: nowrap;
}

.status-pill.unread {
  color: var(--palette-hex-dc2626);
  background: var(--palette-rgba-220-38-38-0p1);
}

.status-pill.read {
  color: var(--text-tertiary);
  background: var(--bg-tertiary);
}

.system-content {
  margin: var(--space-2) 0 0;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.system-bottom {
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.system-meta {
  min-width: 0;
  font-size: 12px;
  color: var(--text-tertiary);
}

.system-actions {
  display: flex;
  gap: 8px;
}

.mini-btn {
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text-secondary);
  padding: 6px 10px;
  font-size: 12px;
}

.mini-btn.mark-read-btn {
  color: var(--palette-hex-6b8068);
}

.mini-btn.primary {
  color: var(--color-primary);
}

.session-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.session-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 14px;
  padding: var(--space-4);
  isolation: isolate;
}

.session-card.has-unread {
  border-color: var(--buy-edge);
  box-shadow: inset 4px 0 var(--buy-primary);
}

.card-top {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.top-main {
  min-width: 0;
  flex: 1;
}

.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.new-msg-pill {
  font-size: 12px;
  border-radius: 999px;
  padding: 2px 10px;
  background: var(--buy-notice-surface);
  color: var(--buy-notice);
  font-weight: 700;
}

.request-title {
  margin: 0;
  color: var(--text-primary);
  font-size: 17px;
}

.request-meta {
  margin: 6px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-tertiary);
  font-size: 12px;
}

.role-badge {
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--bg-tertiary);
  border: 1px solid var(--border-light);
  border-radius: 999px;
  padding: 2px 10px;
}

.status-badge {
  font-size: 12px;
  border-radius: 999px;
  padding: 2px 10px;
}

.status-negotiating {
  background: var(--color-info-bg);
  color: var(--color-info);
}

.status-paid_pending_confirm {
  background: var(--buy-notice-surface);
  color: var(--buy-notice);
}

.status-paid {
  background: var(--buy-surface);
  color: var(--buy-emphasis);
}

.status-closed,
.status-cancelled {
  background: var(--bg-tertiary);
  color: var(--text-tertiary);
}

.deal-badge {
  font-size: 12px;
  border-radius: 999px;
  padding: 2px 10px;
  background: var(--buy-surface);
  color: var(--buy-emphasis);
  font-weight: 600;
}

.identity-row {
  margin-top: var(--space-2);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  font-size: 12px;
  color: var(--text-tertiary);
}

.latest-message {
  margin-top: 10px;
  border: 1px solid var(--border-light);
  background: var(--bg-tertiary);
  border-radius: 10px;
  padding: 10px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}

.latest-message.muted {
  color: var(--text-tertiary);
}

.card-bottom {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.unread-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  background: var(--buy-notice-surface);
  color: var(--buy-notice);
}

.unread-badge.muted {
  background: var(--bg-tertiary);
  color: var(--text-tertiary);
}

.enter-btn {
  border: none;
  border-radius: 10px;
  background: var(--buy-primary);
  color: var(--buy-on-primary);
  font-size: 13px;
  padding: 8px 14px;
}

.pager {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
  color: var(--text-tertiary);
  font-size: 13px;
}

.pager-summary {
  margin-right: auto;
}

.pager button {
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text-secondary);
  padding: 6px 10px;
}

.pager button:disabled {
  opacity: 0.55;
}

.message-placeholder {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  pointer-events: none;
}

.message-placeholder:nth-child(2) { opacity: .79; }
.message-placeholder:nth-child(3) { opacity: .58; }
.message-placeholder:nth-child(n+4) { opacity: .42; }
.system-card.message-placeholder { min-height: 128px; }
.session-card.message-placeholder { min-height: 207px; }
.placeholder-row { display: flex; align-items: center; justify-content: space-between; }
.message-placeholder .list-placeholder { background: var(--skeleton-base); height: 10px; border-radius: 10px; }
.message-placeholder .heading { width: min(192px, 58%); height: 13px; background: color-mix(in srgb, var(--skeleton-base) 94%, var(--text-primary)); }
.message-placeholder:nth-child(even) .heading { width: min(134px, 45%); }
.message-placeholder .stamp { width: 62px; }
.message-placeholder .excerpt { width: 65%; }
.message-placeholder:nth-child(even) .excerpt { width: 78%; }
.message-placeholder .source { width: 68px; }
.message-placeholder .request-info { margin-top: 12px; width: 116px; }
.message-placeholder .owner { width: 136px; }
.message-placeholder .preview { padding: 13px 10px; border-radius: 9px; background: var(--bg-secondary); }
.message-placeholder .preview .excerpt { background: color-mix(in srgb, var(--text-primary) 8%, var(--bg-secondary)); }

.toolbar-search:has(.toolbar-search-clear) .toolbar-input {
  padding-right: 72px;
}

@media (max-width: 767px) {
  .toolbar-select :deep(.select-trigger),
  .toolbar-input,
  .toolbar-link-btn {
    height: var(--touch-target);
  }

  .toolbar-input {
    padding-right: var(--touch-target);
  }

  .toolbar-search:has(.toolbar-search-clear) .toolbar-input {
    padding-right: calc(2 * var(--touch-target) + var(--space-2));
  }

  .toolbar-search-btn,
  .toolbar-search-clear {
    width: var(--touch-target);
    height: var(--touch-target);
    background: transparent;
  }

  .toolbar-search-btn { right: 0; }
  .toolbar-search-clear { right: var(--touch-target); }
}

@media (max-width: 639px) {
  .system-card.message-placeholder { min-height: 101px; }
  .session-card.message-placeholder { min-height: 194px; }

  .page-title {
    font-size: 20px;
  }

  .page-subtitle {
    font-size: 12px;
  }

  .summary-card {
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-2);
  }

  .summary-item {
    padding: 8px;
    border-radius: 10px;
  }

  .summary-label {
    font-size: 11px;
  }

  .summary-value {
    font-size: 18px;
  }

  .toolbar-select {
    flex-shrink: 0;
  }

  .toolbar-select :deep(.select-trigger) {
    height: var(--touch-target);
    box-sizing: border-box;
    min-height: unset;
    min-width: unset;
    width: auto;
    padding: 0 24px 0 8px;
    font-size: 12px;
  }

  .toolbar-select :deep(.select-arrow) {
    right: 6px;
    width: 14px;
    height: 14px;
  }

  .toolbar-search {
    flex: 1;
    min-width: 0;
    flex-basis: 100%;
    order: 1;
  }

  .toolbar-input {
    padding: 0 8px;
    padding-right: var(--touch-target);
    font-size: 13px;
  }

  .toolbar-search-clear {
    font-size: 18px;
  }

  .toolbar-link-btn {
    box-sizing: border-box;
    padding: 0 8px;
    font-size: 12px;
    border-radius: 8px;
    flex-shrink: 0;
    margin-left: auto;
  }

  /* compact system-card */
  .system-card {
    padding: var(--space-3);
    border-radius: 12px;
  }

  .system-heading-meta {
    gap: 6px;
  }

  .system-title {
    font-size: 14px;
  }

  .system-time {
    font-size: 11px;
  }

  .system-time-exact {
    display: none;
  }

  .system-content {
    font-size: 12px;
    line-height: 1.5;
  }

  .system-bottom {
    margin-top: 8px;
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .system-meta {
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .system-actions {
    width: auto;
    margin-left: auto;
    flex: 0 0 auto;
    justify-content: flex-end;
  }

  .mini-btn {
    padding: 4px 8px;
    font-size: 11px;
    min-height: var(--touch-target);
  }

  /* compact session-card */
  .session-card {
    padding: var(--space-3);
    border-radius: 12px;
  }

  .card-top {
    flex-direction: column;
    gap: 6px;
  }

  .top-right {
    justify-content: flex-start;
    flex-wrap: wrap;
    gap: 6px;
  }

  .request-title {
    font-size: 15px;
  }

  .request-meta {
    margin-top: 4px;
    font-size: 11px;
  }

  .new-msg-pill,
  .role-badge,
  .status-badge,
  .deal-badge {
    font-size: 11px;
    padding: 1px 8px;
  }

  .identity-row {
    margin-top: var(--space-2);
    gap: var(--space-2);
    font-size: 11px;
  }

  .latest-message {
    margin-top: 6px;
    padding: 8px;
    font-size: 12px;
  }

  .card-bottom {
    margin-top: 8px;
  }

  .enter-btn {
    font-size: 12px;
    padding: 6px 12px;
    min-height: var(--touch-target);
  }

  .pager {
    font-size: 12px;
    gap: 8px;
  }

  .pager button {
    padding: 4px 8px;
    font-size: 12px;
  }
}

@media (max-width: 359px) {
  .toolbar {
    flex-wrap: wrap;
  }

  .toolbar-search {
    order: 2;
    flex: 1 0 100%;
  }
}
.buy-messages {
  --liquid-tab-active-text: var(--buy-emphasis);
  --liquid-indicator-bg: var(--buy-surface);
  --liquid-indicator-border: var(--buy-edge);
}
.buy-messages .session-card { overflow-wrap:anywhere; }
.buy-messages .request-meta span:first-child { color:var(--buy-emphasis); font-weight:600; }
.buy-messages :is(.enter-btn,.toolbar-search-btn,.pager button) { min-height:44px; }
.buy-messages .toolbar-input { height:44px; }
.buy-messages .enter-btn:hover { background:var(--buy-primary-hover); }
.buy-messages :focus-visible { outline:2px solid var(--buy-focus); outline-offset:2px; }
</style>
