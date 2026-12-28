<template>
  <div class="buy-flow b-page b-stack">
    <router-link class="b-back" :to="viewerRole === 'requester' ? '/user/buy-requests' : '/?section=buy'"
      ><ArrowLeft :size="16" />{{ viewerRole === 'requester' ? '我发布的' : '求购广场' }}</router-link
    >
    <div v-if="loading" class="b-empty">加载中…</div>
    <div v-else-if="!requestData" class="b-empty">这条求购暂时不可见或已结束</div>
    <template v-else>
      <BuyRequestSummary :key="requestData.id" :item="requestData" :session="activeSession"
        :compact="!!getPreferredSessionId()" :now="now" @jump="jumpToChat">
        <button v-if="!isLoggedIn" class="b-btn primary" @click="goLogin">登录后洽谈</button>
        <button
          v-else-if="canStartSession && !activeSession"
          class="b-btn primary"
          :disabled="startingSession"
          @click="startSession"
        >
          发起洽谈与报价
        </button>
        <button :aria-pressed="saved" :aria-label="saved ? '取消收藏' : '收藏求购'"
          class="b-btn bookmark" v-if="viewerRole !== 'requester'" @click="bookmark">
          <Bookmark :size="17" :fill="saved ? 'currentColor' : 'none'"/><span>{{ saved ? '取消收藏' : '收藏求购' }}</span>
        </button>
        <router-link
          v-if="requestDetailState.canEdit"
          class="b-btn"
          :to="{ path: '/buy-requests/new', query: { edit: requestData.id } }"
          >编辑并重新送审</router-link
        >
        <button
          v-if="requestDetailState.canClose"
          class="b-btn"
          :disabled="updatingRequestStatus"
          @click="updateRequestStatus('closed')"
        >
          关闭求购
        </button>
      </BuyRequestSummary>
      <div v-if="missingSession" class="b-panel b-stack" role="status">
        <p>无法打开指定会话，请重新选择洽谈</p>
        <button v-for="s in sessions" :key="s.id" class="b-btn" @click="selectSession(s.id)">
          {{ s.counterpartyPublicUsername }} · {{ buyLabel(s) }}
        </button>
      </div>
      <div v-else-if="activeSession" ref="room" class="room" tabindex="-1">
        <button
          v-if="viewerRole === 'provider' && sessions.length > 1 && activeSessionId !== sessions[0].id"
          class="b-btn"
          @click="selectSession(sessions[0].id)"
        >当前为历史会话，查看最新洽谈</button>
        <aside v-if="viewerRole === 'requester'" class="roster b-panel">
          <div class="b-row spread">
            <h3>服务方洽谈</h3>
            <button v-if="canCompare" :aria-pressed="compare" class="b-btn light" @click="compare = !compare">{{ compare ? '收起对比' : '对比报价' }}</button>
          </div>
          <div class="choices" ref="choices">
            <button
              v-for="s in sessions"
              :key="s.id"
              :aria-pressed="s.id === activeSessionId"
              @click="selectSession(s.id)"
            >
              <strong>{{ s.counterpartyPublicUsername }}</strong
              ><span>{{ s.offer ? s.offer.cents / 100 + ' LDC' : buyLabel(s) }}</span>
              <small v-if="s.offer"
                >{{ s.offer.role === 'provider' ? '报价' : '还价' }} · {{ s.offer.days }} 天交付</small
              >
            </button>
          </div>
          <div v-if="compare && canCompare" class="compare b-stack">
            <div v-for="s in comparable" :key="s.id">
              <b>{{ s.counterpartyPublicUsername }} · {{ s.offer.cents / 100 }} LDC</b>
              <p>{{ s.offer.days }} 天 · {{ s.offer.scope }}</p>
              <p>验收 · {{ s.offer.acceptance }}</p>
              <small>{{ s.offer.role === 'requester' ? '待服务方确认' : remaining(s.offer.expiresAt) }}</small>
            </div>
            <span v-if="!sessions.some((s) => s.offer)">暂无报价</span>
          </div>
        </aside>
        <section class="thread b-panel">
          <header class="b-row spread">
            <b>
              <span class="counterparty" :title="activeSession.counterpartyPublicUsername">
                {{ activeSession.counterpartyPublicUsername }}
              </span>
              <span class="b-tag">{{ viewerRole === 'requester' ? '服务方' : '买家' }}</span>
            </b>
            <router-link
              class="b-btn"
              v-if="activeSession.paymentOrderNo && ['pending', 'paid', 'completed'].includes(activeSession.paymentOrderStatus)"
              :to="'/user/buy-orders/' + activeSession.paymentOrderNo"
              >查看订单</router-link
            >
            <button
              v-else-if="activeSession.canSendMessage"
              class="b-btn end"
              :disabled="actionLoading"
              @click="closeSession"
            >
              结束洽谈
            </button>
          </header>
          <div ref="chatMessageListRef" class="history" @scroll.passive="acknowledgeVisibleMessages" role="log" aria-label="私聊记录">
            <button
              v-if="hasOlderMessages"
              class="b-btn"
              :disabled="loadingOlderMessages"
              @click="loadOlderMessages"
            >
              查看更早消息
            </button>
            <div v-for="(m, i) in visibleMessages" :key="m.id" class="bubble" :class="messageClass(m)">
              <time :title="formatMessageTime(m.createdAt)">{{ formatRelativeTime(m.createdAt) }}</time>
              <small v-if="m.messageType === 'offer' && (!activeSession.offer || i < lastRevision)" class="past">历史报价 · 仅供参考</small>
              <p class="b-text">{{ m.content }}</p>
            </div>
            <BuyQuote
              v-if="canNegotiate(requestData, activeSession)"
              :key="[activeSession.id, activeSession.roundVersion].join('/')"
              :session="activeSession"
              :request="requestData"
              :saving="actionLoading"
              @sync="loadMessages(false)"
              @order="createPaymentOrder"
            />
            <div class="b-note" v-if="activeSession.paymentOrderNo">
              订单 {{ activeSession.paymentOrderNo }} ·
              {{ buyLabel({ ...activeSession, status: activeSession.paymentOrderStatus }) }}　<router-link
                :to="'/user/buy-orders/' + activeSession.paymentOrderNo"
                >打开订单</router-link
              >
            </div>
          </div>
          <footer class="b-stack">
            <div class="b-row" v-if="activeSession.contactUnlockedAt && activeSession.counterpartyContactLink">
              <a :href="activeSession.counterpartyContactLink" target="_blank" rel="noopener noreferrer"
                >查看历史订单已解锁的联系方式</a
              >
            </div>
            <button
              v-if="
                requestData.flowVersion === 1 &&
                !activeSession.offer &&
                activeSession.canCreatePayment &&
                !requestData.reserved &&
                canNegotiate(requestData, activeSession)
              "
              class="b-btn"
              @click="createPaymentOrder(null)"
            >
              按原求购预算下单
            </button>
            <form v-if="activeSession.canSendMessage" class="composer" @submit.prevent="sendMessage">
              <input
                v-model="messageInput"
                maxlength="500"
                autocomplete="off"
                aria-label="私聊消息"
                aria-describedby="chat-safety"
                :aria-invalid="warning ? 'true' : undefined"
                placeholder="输入消息…"
              />
              <button class="b-btn primary" :disabled="sendingMessage || !messageInput.trim() || !!warning">
                <Send :size="16" />发送
              </button>
            </form>
            <BuySessionRecovery v-else :session="activeSession" :now="now" :busy="actionLoading" @act="recoverSession" />
            <small v-if="activeSession.canSendMessage" id="chat-safety" role="status" :class="warning ? 'safety-error' : 'b-muted'">
              {{ warning || '请在士多内沟通，请勿发送联系方式或站外收款链接' }}
            </small>
          </footer>
        </section>
      </div>
    </template>
  </div>
</template>
<script setup>
import { ArrowLeft, Bookmark, Send } from '@lucide/vue'
import { buyLabel, canNegotiate, remaining, chatWarning } from '@/components/buy/presentation'
import BuyRequestSummary from '@/components/buy/BuyRequestSummary.vue'
import BuySessionRecovery from '@/components/buy/BuySessionRecovery.vue'
import BuyQuote from '@/components/buy/BuyQuote.vue'
import '@/components/buy/buy.css'
import { normalizeResourceId } from '@/utils/resourceId'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useNotificationSummaryStore } from '@/stores/notificationSummary'
import {
  closeBuySessionRequest,
  reopenBuySessionRequest,
  createBuySessionPaymentRequest,
  createBuySessionRequest,
  fetchBuyRequestDetailRequest,
  fetchBuySessionDetailRequest,
  fetchBuySessionMessagesRequest,
  markBuySessionReadRequest,
  sendBuySessionMessageRequest,
  updateBuyRequestStatusRequest
} from '@/services/shop/buyRequestService'
import { useToast } from '@/composables/useToast'
import { useDialog } from '@/composables/useDialog'
import { formatMessageTime, formatRelativeTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const notificationSummaryStore = useNotificationSummaryStore()
const toast = useToast()
const dialog = useDialog()

const loading = ref(true)
const requestData = ref(null)
const viewerRole = ref('guest')
const sessions = ref([])
const activeSessionId = ref(0)
const missingSession = ref(false)
const room = ref(null)
const now = ref(Date.now())
let clock = null

let jumpAfterLoad = false
async function jumpToChat() {
  if (!messages.value.length && loadingMessages.value) {
    jumpAfterLoad = true
    return
  }
  await nextTick()
  room.value?.focus({ preventScroll: true })
  await scrollToBottom()
  // Keep the decision buttons above the mobile navigation and the latest event in view.
  const footer = room.value?.querySelector('.thread footer')
  if (footer) footer.scrollIntoView?.({ block: 'end' })
  void acknowledgeVisibleMessages()
}

const choices = ref(null)
// 从订单或深链接进入时，横向列表也要让当前服务方可见，不改变页面纵向位置。
watch([choices, activeSessionId], () => {
  const list = choices.value
  if (!list || list.scrollWidth <= list.clientWidth) return
  const button = list.querySelector('[aria-pressed="true"]')
  if (!button) return
  const bounds = list.getBoundingClientRect()
  const selected = button.getBoundingClientRect()
  if (selected.left < bounds.left) list.scrollLeft += selected.left - bounds.left
  else if (selected.right > bounds.right) list.scrollLeft += selected.right - bounds.right
}, { flush: 'post' })
const messages = ref([])
const messageInput = ref('')
const serverWarning = ref('')
const warning = computed(() => chatWarning(messageInput.value) || serverWarning.value)
watch([messageInput, activeSessionId], () => {
  serverWarning.value = ''
})

const updatingRequestStatus = ref(false)
const startingSession = ref(false)
const sendingMessage = ref(false)
const actionLoading = ref(false)
const loadingMessages = ref(false)
const loadingOlderMessages = ref(false)
const lastMessageSyncToastAt = ref(0)
const hasOlderMessages = ref(false)
const chatMessageListRef = ref(null)

let chatFallbackTimer = null
let unsubscribeRealtime = null
let messageFetchVersion = 0
let messageReloadPending = false
let acknowledgedId = 0
let disposed = false
const MESSAGE_SYNC_TOAST_INTERVAL = 15000
const MESSAGE_FETCH_LIMIT = 50
const CHAT_FALLBACK_INTERVAL = 15000

const isLoggedIn = computed(() => userStore.isLoggedIn)
const requestId = computed(() => normalizeResourceId(route.params.id || 0))

const requestDetailState = ref(null)
const canStartSession = computed(() => !!requestDetailState.value?.canStartSession)

const activeSession = computed(() => {
  if (!activeSessionId.value) return null
  return sessions.value.find((item) => item.id === activeSessionId.value) || null
})

// The current proposal has a dedicated interactive card. Keep older proposals in the timeline.
const visibleMessages = computed(() => {
  const session = activeSession.value
  if (!session?.offer || !canNegotiate(requestData.value, session)) return messages.value
  const last = messages.value.at(-1)
  return last?.messageType === 'offer' && last.senderRole === session.offer.role && !messageReloadPending
    ? messages.value.slice(0, -1)
    : messages.value
})

const lastRevision = computed(() => visibleMessages.value.findLastIndex(m =>
  ['recovery_accepted', 'request_revised'].includes(m.messageType)))
watch(() => activeSession.value?.roundVersion, () => {
  messageInput.value = ''
})
watch(() => activeSession.value?.canSendMessage, (enabled) => {
  if (!enabled) messageInput.value = ''
})
const compare = ref(false)
const comparable = computed(() =>
  sessions.value.filter((s) => s.offer && canNegotiate(requestData.value, s))
)
const canCompare = computed(() => comparable.value.length > 1 && !requestData.value?.reserved)
const key = 'ld-store:buy-bookmarks'
function bookmarks() {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
const saved = ref(bookmarks().includes(String(requestId.value)))
function bookmark() {
  const id = String(requestData.value.id)
  const others = bookmarks().filter((v) => v !== id)
  try {
    localStorage.setItem(key, JSON.stringify(saved.value ? others : [id, ...others].slice(0, 100)))
    saved.value = !saved.value
  } catch {
    toast.error('浏览器无法保存收藏')
  }
}

function goLogin() {
  router.push({ name: 'Login', query: { redirect: route.fullPath } })
}

function messageClass(message) {
  if (message.senderRole === 'system') return 'system'

  if (viewerRole.value === 'requester') {
    return message.senderRole === 'requester' ? 'self' : 'other'
  }
  if (viewerRole.value === 'provider') {
    return message.senderRole === 'provider' ? 'self' : 'other'
  }
  return 'other'
}

function normalizeSessions(detailData) {
  if (Array.isArray(detailData.sessions)) return detailData.sessions
  if (detailData.session) return [detailData.session]
  return []
}

function getPreferredSessionId() {
  const value = normalizeResourceId(route.query.session || 0)
  return !!value ? value : 0
}

function mergeMessages(currentList = [], incomingList = []) {
  const merged = new Map()
  for (const item of currentList) {
    const id = normalizeResourceId(item?.id || 0)
    if (!!id) merged.set(id, item)
  }
  for (const item of incomingList) {
    const id = normalizeResourceId(item?.id || 0)
    if (!!id) merged.set(id, item)
  }
  // The API pages in insertion order. Timestamps can tie or move backwards.
  return Array.from(merged.values())
}

function notifyMessageSyncError(message, immediate = false) {
  const now = Date.now()
  if (!immediate && now - lastMessageSyncToastAt.value < MESSAGE_SYNC_TOAST_INTERVAL) {
    return
  }
  lastMessageSyncToastAt.value = now
  if (immediate) {
    toast.error(message || '加载会话消息失败，请稍后重试')
  } else {
    toast.warning(message || '消息同步异常，正在自动重试')
  }
}

function isNearBottom(threshold = 64) {
  const el = chatMessageListRef.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
}

async function acknowledgeVisibleMessages() {
  const el = chatMessageListRef.value
  const id = activeSessionId.value
  const last = normalizeResourceId(messages.value.at(-1)?.id || 0)
  if (!el || !id || !last || last === acknowledgedId || disposed || loadingOlderMessages.value ||
      document.visibilityState !== 'visible' || !isNearBottom()) return
  // A long brief can put the entire conversation below the fold, especially on mobile.
  const { bottom } = el.getBoundingClientRect()
  const visibleEnd = window.visualViewport?.height ?? window.innerHeight
  if (bottom < 0 || bottom > visibleEnd) return
  acknowledgedId = last
  try {
    const result = await markBuySessionReadRequest(id, last)
    if (!result?.success) throw new Error('同步已读状态失败')
    if (activeSessionId.value === id && !disposed && !notificationSummaryStore.isRealtimeConnected)
      void notificationSummaryStore.refresh({ force: true })
  } catch {
    if (activeSessionId.value === id && acknowledgedId === last) acknowledgedId = 0
  }
}

async function scrollToBottom() {
  await nextTick()
  const el = chatMessageListRef.value
  if (!el) return
  el.scrollTop = el.scrollHeight
}

async function restoreScrollPosition(previousScrollTop, previousScrollHeight) {
  await nextTick()
  const el = chatMessageListRef.value
  if (!el) return
  const delta = el.scrollHeight - previousScrollHeight
  el.scrollTop = previousScrollTop + Math.max(delta, 0)
}

let detailVersion = 0
watch(
  activeSessionId,
  () => {
    // Never show or send the previous counterparty's draft while a different session loads.
    ++messageFetchVersion
    acknowledgedId = 0
    jumpAfterLoad = false
    messages.value = []
    messageInput.value = ''
    hasOlderMessages.value = false
    loadingOlderMessages.value = false
    loadingMessages.value = false
    messageReloadPending = false
  },
  { flush: 'sync' }
)

async function applyDetailState(data = {}, version) {
  if (version !== detailVersion) return
  requestDetailState.value = data
  requestData.value = data.request || null
  viewerRole.value = data.viewerRole || 'guest'
  sessions.value = normalizeSessions(data)

  saved.value = bookmarks().includes(String(requestData.value?.id))
  let preferredSessionId = getPreferredSessionId()
  if (sessions.value.length > 0) {
    if (
      preferredSessionId &&
      isLoggedIn.value &&
      !sessions.value.some((item) => item.id === preferredSessionId)
    ) {
      const result = await fetchBuySessionDetailRequest(preferredSessionId, undefined, requestData.value.id)
      if (version !== detailVersion) return
      const requested = result.data?.session
      if (result.success && requested && String(result.data.request?.id) === String(requestData.value.id)) {
        if (sessions.value.some(item => item.id === requested.id)) {
          preferredSessionId = requested.id
        } else if (viewerRole.value === 'provider' && requested.role === 'provider' &&
          ['closed', 'cancelled'].includes(requested.status)) {
          // The listing only includes the provider's newest thread. Older links stay read-only.
          sessions.value.push(requested)
          preferredSessionId = requested.id
        }
      }
    }
    const exists = sessions.value.some((item) => item.id === activeSessionId.value)
    const preferredExists = !!preferredSessionId && sessions.value.some((item) => item.id === preferredSessionId)

    missingSession.value = !!route.query.session && !preferredExists
    if (missingSession.value) {
      activeSessionId.value = 0
    } else if (preferredExists) {
      activeSessionId.value = preferredSessionId
    } else if (!exists) {
      activeSessionId.value = sessions.value[0].id
    }
  } else {
    missingSession.value = false
    activeSessionId.value = 0
    messages.value = []
    hasOlderMessages.value = false
  }
  const preferred = getPreferredSessionId()
  const canonicalSession = preferredSessionId
  if (
    requestData.value?.id &&
    (String(route.params.id) !== String(requestData.value.id) || String(preferred) !== String(canonicalSession))
  ) {
    await router.replace({
      ...route,
      params: { ...route.params, id: requestData.value.id },
      query: { ...route.query, ...(canonicalSession ? { session: canonicalSession } : {}) }
    })
  }
}

async function loadDetailBySessionFallback(version) {
  const sessionId = getPreferredSessionId()
  if (!isLoggedIn.value || !sessionId) return { ok: false, error: '' }

  try {
    const result = await fetchBuySessionDetailRequest(sessionId, undefined, requestId.value)
    if (!result.success) return { ok: false, error: result.error || '' }

    const payload = result.data || {}
    const fallbackRequest = payload.request || null
    const fallbackSession = payload.session || null
    if (!fallbackRequest || !fallbackSession) return { ok: false, error: '' }

    const fallbackRequestId = normalizeResourceId(fallbackRequest.id || 0)
    if (typeof requestId.value === 'string' && fallbackRequestId !== requestId.value)
      return { ok: false, error: '' }

    await applyDetailState(
      {
        request: fallbackRequest,
        viewerRole: payload.viewerRole || 'provider',
        sessions: [fallbackSession],
        session: fallbackSession,
        canStartSession: false,
        canAdjustPrice: false,
        canEdit: false,
        canClose: false
      },
      version
    )
    return { ok: true, error: '' }
  } catch (_) {
    return { ok: false, error: '' }
  }
}

async function loadDetail(showLoading = true) {
  if (!requestId.value) {
    loading.value = false
    return
  }

  const version = ++detailVersion
  if (showLoading) loading.value = true
  try {
    const result = await fetchBuyRequestDetailRequest(requestId.value)
    if (version !== detailVersion) return
    if (!result.success) {
      const fallback = await loadDetailBySessionFallback(version)
      if (fallback.ok || version !== detailVersion) return
      toast.error(fallback.error || result.error || '加载失败')
      requestData.value = null
      return
    }

    await applyDetailState(result.data || {}, version)
  } catch (error) {
    const fallback = await loadDetailBySessionFallback(version)
    if (fallback.ok || version !== detailVersion) return
    toast.error(fallback.error || error.message || '加载失败')
  } finally {
    if (version === detailVersion) loading.value = false
  }
}

async function loadMessages(options = {}) {
  const normalizedOptions = typeof options === 'boolean' ? { reset: options } : options || {}
  const reset = !!normalizedOptions.reset
  const loadBefore = !!normalizedOptions.before
  if (disposed || !activeSessionId.value) return
  if ((loadingMessages.value || loadingOlderMessages.value) && !reset) {
    if (!loadBefore) messageReloadPending = true
    return
  }

  const targetSessionId = activeSessionId.value
  const currentMessages = [...messages.value]
  const beforeId = loadBefore ? normalizeResourceId(currentMessages[0]?.id || 0) : 0
  const sinceId =
    loadBefore || reset || currentMessages.length === 0
      ? 0
      : normalizeResourceId(currentMessages[currentMessages.length - 1]?.id || 0)
  if (loadBefore && !beforeId) return
  const fetchVersion = ++messageFetchVersion
  if (reset) {
    loadingOlderMessages.value = false
    messageReloadPending = false
  }
  const shouldAutoScroll = reset || (!loadBefore && isNearBottom())
  const previousScrollTop = loadBefore ? Number(chatMessageListRef.value?.scrollTop || 0) : 0
  const previousScrollHeight = loadBefore ? Number(chatMessageListRef.value?.scrollHeight || 0) : 0

  if (loadBefore) {
    loadingOlderMessages.value = true
  } else {
    loadingMessages.value = true
  }
  try {
    const result = await fetchBuySessionMessagesRequest(targetSessionId, {
      limit: MESSAGE_FETCH_LIMIT,
      sinceId,
      beforeId
    })
    if (fetchVersion !== messageFetchVersion || activeSessionId.value !== targetSessionId) return
    if (!result.success) {
      if (result.status === 403 || result.status === 404) {
        await loadDetail(false)
        return
      }
      notifyMessageSyncError(result.error || '加载会话消息失败，请稍后重试', reset || currentMessages.length === 0)
      return
    }

    const list = result.data?.messages || []
    const pagination = result.data?.pagination || {}
    if (reset || !currentMessages.length) {
      messages.value = mergeMessages([], list)
      hasOlderMessages.value = !!pagination.hasMoreBefore
    } else if (loadBefore) {
      messages.value = mergeMessages(list, messages.value)
      hasOlderMessages.value = !!pagination.hasMoreBefore
    } else if (list.length > 0) {
      messages.value = mergeMessages(messages.value, list)
    }

    if (!loadBefore && pagination.hasMoreAfter) messageReloadPending = true
    const sessionState = result.data?.session || null
    if (!loadBefore && sessionState && activeSession.value) {
      const changed =
        activeSession.value.paymentOrderStatus !== sessionState.paymentOrderStatus ||
        (sessionState.requestStatus && requestData.value?.status !== sessionState.requestStatus)
      Object.assign(activeSession.value, sessionState)
      if (sessionState.requestStatus && requestData.value) requestData.value.status = sessionState.requestStatus
      if (changed || (sessionState.contactUnlockedAt && !activeSession.value.counterpartyContactLink)) {
        await loadDetail(false)
      }
    }

    if (fetchVersion !== messageFetchVersion) return
    if (loadBefore) {
      await restoreScrollPosition(previousScrollTop, previousScrollHeight)
    } else if (shouldAutoScroll) {
      await scrollToBottom()
    }

    if (!loadBefore) {
      await nextTick()
      if (fetchVersion === messageFetchVersion) void acknowledgeVisibleMessages()
    }
  } catch (error) {
    if (fetchVersion === messageFetchVersion)
      notifyMessageSyncError(error.message || '加载会话消息失败，请稍后重试', reset || currentMessages.length === 0)
  } finally {
    if (fetchVersion === messageFetchVersion) {
      loadingMessages.value = false
      loadingOlderMessages.value = false
      if (jumpAfterLoad) {
        jumpAfterLoad = false
        if (activeSessionId.value === targetSessionId && requestData.value) void jumpToChat()
      }
      if (messageReloadPending) {
        messageReloadPending = false
        void loadMessages(false)
      }
    }
  }
}

async function loadOlderMessages() {
  if (!hasOlderMessages.value || loadingOlderMessages.value) return
  await loadMessages({ before: true })
}

function syncChatFallback() {
  if (chatFallbackTimer) clearInterval(chatFallbackTimer)
  chatFallbackTimer = null
  if (notificationSummaryStore.isRealtimeConnected) return
  chatFallbackTimer = setInterval(() => {
    if (document.visibilityState === 'visible') handleVisibilityChange()
  }, CHAT_FALLBACK_INTERVAL)
}

function handleRealtimeNotification(event) {
  if (event.type !== 'buy-message.created') return
  if (normalizeResourceId(event.data?.sessionId || 0) !== activeSessionId.value) {
    if (viewerRole.value === 'requester' && document.visibilityState === 'visible') void refreshRoster()
    return
  }
  if (document.visibilityState === 'hidden') return
  loadMessages(false)
}

async function selectSession(sessionId) {
  if (!sessionId) return
  missingSession.value = false
  activeSessionId.value = sessionId
  router
    .replace({
      query: {
        ...route.query,
        session: String(sessionId)
      }
    })
    .catch(() => {})
  await loadMessages(true)
}

async function startSession() {
  if (startingSession.value) return
  if (!requestId.value) return
  startingSession.value = true
  try {
    const result = await createBuySessionRequest(requestId.value)
    if (!result.success) {
      toast.error(result.error || '发起洽谈失败')
      await loadDetail(false)
      if (activeSessionId.value) await loadMessages(true)
      return
    }
    toast.success('已进入洽谈会话')
    await loadDetail(false)
    if (sessions.value.length > 0) {
      activeSessionId.value = result.data?.session?.id || sessions.value[0].id
      await loadMessages(true)
      await jumpToChat()
    }
  } catch (error) {
    toast.error(error.message || '发起洽谈失败')
  } finally {
    startingSession.value = false
  }
}

async function sendMessage() {
  if (sendingMessage.value) return
  const content = messageInput.value.trim()
  if (!content || !activeSessionId.value) return
  if (warning.value) return

  const targetSessionId = activeSessionId.value
  sendingMessage.value = true
  try {
    const result = await sendBuySessionMessageRequest(targetSessionId, content, activeSession.value?.roundVersion)
    if (targetSessionId !== activeSessionId.value) return
    if (!result.success) {
      if (result.status === 400 && result.error && messageInput.value.trim() === content) {
        serverWarning.value = result.error
        return
      }
      toast.error(result.error || '发送失败')
      if (result.status === 409) await loadMessages(false)
      return
    }
    if (messageInput.value.trim() === content) messageInput.value = ''
    await loadMessages(false)
  } catch (error) {
    toast.error(error.message || '发送失败')
  } finally {
    sendingMessage.value = false
  }
}

async function updateRequestStatus(status) {
  const confirmed = await dialog.confirm(
    status === 'closed' ? '确定关闭这条求购吗？' : '确定重新开放这条求购吗？',
    { title: '状态变更' }
  )
  if (!confirmed) return

  updatingRequestStatus.value = true
  try {
    const result = await updateBuyRequestStatusRequest(requestId.value, status)
    if (!result.success) {
      toast.error(result.error || '更新状态失败')
      return
    }
    toast.success('状态已更新')
    await loadDetail(false)
  } catch (error) {
    toast.error(error.message || '更新状态失败')
  } finally {
    updatingRequestStatus.value = false
  }
}

async function createPaymentOrder(quote) {
  if (actionLoading.value || !activeSession.value) return
  const id = activeSessionId.value
  const price = quote ? quote.cents / 100 : requestData.value.budgetPrice
  const text = quote
    ? [
        `成交金额  ${price} LDC\n服务方  ${activeSession.value.counterpartyPublicUsername}\n付款后仅此服务方履约，${quote.days} 天内交付。`,
        `服务范围\n${quote.scope}`,
        `验收标准\n${quote.acceptance}`
      ].join('\n\n')
    : `该历史求购按预算 ${price} LDC 下单，付款后沿用原订单流程。`
  if (
    !(await dialog.confirm(text, { title: '核对成交内容', confirmText: '确认下单' })) ||
    id !== activeSessionId.value ||
    !canNegotiate(requestData.value, activeSession.value) ||
    requestData.value.reserved ||
    actionLoading.value
  )
    return
  if ((quote && (quote.version !== activeSession.value?.offer?.version || quote.expiresAt <= Date.now())) ||
      (!quote && (!activeSession.value?.canCreatePayment || activeSession.value.offer))) {
    toast.error('报价已更新或过期，请重新核对')
    return
  }
  actionLoading.value = true
  try {
    const result = await createBuySessionPaymentRequest(id, quote?.version)
    if (!result.success || !result.data?.order?.orderNo) {
      toast.error(result.message || result.error || '请核对最新报价')
      await loadDetail(false)
      return
    }
    await router.push('/user/buy-orders/' + result.data.order.orderNo)
  } finally {
    actionLoading.value = false
  }
}

async function closeSession() {
  if (actionLoading.value) return
  if (!activeSessionId.value) return
  const target = activeSessionId.value
  const roundVersion = activeSession.value?.roundVersion
  const confirmed = await dialog.confirm(
    '聊天记录会保留，当前报价会失效。符合条件时，恢复洽谈需要双方同意。',
    { title: '结束这次洽谈', confirmText: '结束洽谈' }
  )
  if (!confirmed || target !== activeSessionId.value || roundVersion !== activeSession.value?.roundVersion) return

  actionLoading.value = true
  try {
    const result = await closeBuySessionRequest(target, roundVersion)
    if (!result.success) {
      toast.error(result.error || '关闭失败')
      if (result.status === 409) await loadMessages(false)
      return
    }
    toast.success('会话已关闭')
    await loadDetail(false)
    await loadMessages(false)
  } catch (error) {
    toast.error(error.message || '关闭失败')
  } finally {
    actionLoading.value = false
  }
}

async function recoverSession(action) {
  const id = activeSessionId.value
  const target = requestId.value
  const recovery = activeSession.value?.recovery
  if (actionLoading.value || !recovery?.version) return
  const decision = {
    request: ['申请恢复洽谈', '对方同意后才能继续沟通。申请最长有效 48 小时，被拒绝或过期后，本轮不能再次申请。', '已发送恢复申请'],
    accept: ['同意恢复', '恢复后双方可继续发送消息。历史报价已失效，需由服务方重新报价。', '已恢复洽谈'],
    decline: ['拒绝申请', '洽谈将保持关闭，对方本轮不能再次申请。', '已拒绝恢复申请']
  }[action]
  actionLoading.value = true
  try {
    if (!(await dialog.confirm(decision[1], { title: decision[0], confirmText: decision[0] }))) return
    if (id !== activeSessionId.value || target !== requestId.value) return
    if (activeSession.value?.recovery?.version !== recovery.version ||
        (recovery.until && recovery.until <= Date.now())) {
      toast.error('申请状态已变化，请重新查看')
    } else {
      const result = await reopenBuySessionRequest(id, action, recovery.version)
      if (target !== requestId.value || id !== activeSessionId.value) return
      if (result.success) toast.success(decision[2])
      else toast.error(result.error || '处理恢复申请失败，请重新查看')
    }
    await loadDetail(false)
    if (id === activeSessionId.value) await loadMessages(false)
  } finally {
    actionLoading.value = false
  }
}

function tick() {
  const previous = now.value
  now.value = Date.now()
  if (sessions.value.some(s => s.recovery?.until > previous && s.recovery.until <= now.value)) {
    if (viewerRole.value === 'requester') void loadDetail(false)
    else void loadMessages(false)
  }
}

async function refreshRoster() {
  const previous = activeSessionId.value
  await loadDetail(false)
  if (activeSessionId.value && activeSessionId.value !== previous && !loadingMessages.value)
    await loadMessages(true)
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    if (viewerRole.value === 'requester') void refreshRoster()
    loadMessages(false)
  }
}

onMounted(async () => {
  clock = setInterval(tick, 10000)
  unsubscribeRealtime = notificationSummaryStore.subscribeEvents(handleRealtimeNotification)
  await loadDetail(true)
  if (activeSessionId.value) {
    await loadMessages(true)
  }
  if (disposed) return
  syncChatFallback()
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('scroll', acknowledgeVisibleMessages, { passive: true })
  window.addEventListener('resize', acknowledgeVisibleMessages)
})

onUnmounted(() => {
  disposed = true
  clearInterval(clock)
  ++detailVersion
  ++messageFetchVersion
  if (chatFallbackTimer) clearInterval(chatFallbackTimer)
  chatFallbackTimer = null
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('scroll', acknowledgeVisibleMessages)
  window.removeEventListener('resize', acknowledgeVisibleMessages)
})

watch(
  () => notificationSummaryStore.isRealtimeConnected,
  () => {
    syncChatFallback()
    handleVisibilityChange()
  }
)

watch([requestId, () => userStore.sessionKey, isLoggedIn], async () => {
  ++detailVersion
  missingSession.value = false
  activeSessionId.value = 0
  requestData.value = null
  requestDetailState.value = null
  sessions.value = []
  compare.value = false
  await loadDetail()
  if (activeSessionId.value) await loadMessages(true)
})

watch(
  () => route.query.session,
  async () => {
    const preferredSessionId = getPreferredSessionId()
    if (!preferredSessionId && !route.query.session && !missingSession.value) return
    if (preferredSessionId && preferredSessionId === activeSessionId.value) return
    if (!preferredSessionId || !sessions.value.some((item) => item.id === preferredSessionId)) {
      if (!sessions.value.length || loading.value) return
      await loadDetail(false)
      await loadMessages(true)
      return
    }
    await selectSession(preferredSessionId)
  }
)
</script>
<style scoped>
.room {
  isolation: isolate;
  scroll-margin-top: 88px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}
.bookmark { order: -1; }
.past {
  display: block;
  font-size: 12px;
  color: var(--muted);
}
.room .roster,
.room .thread {
  padding: 0;
  overflow: hidden;
}
.roster > .b-row,
.thread header,
.thread footer,
.compare {
  padding: 12px 20px;
}
.choices {
  scroll-snap-type: x proximity;
  display: flex;
  overflow-x: auto;
}
.choices strong {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.choices button {
  display: flex;
  flex-direction: column;
  flex: 1 0 186px;
  min-width: 0;
  scroll-snap-align: start;
  overflow-wrap: anywhere;
  text-align: left;
  padding: 16px;
  font-size: 14px;
  background: var(--paper);
  color: inherit;
  gap: 4px;
  border: 0;
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.choices button[aria-pressed='true'] {
  background: var(--tint);
  box-shadow: inset 0 -3px var(--buy-primary);
  color: var(--accent);
}
.choices small {
  color: var(--muted);
}
.history {
  overflow: auto;
  max-height: clamp(380px, 60dvh, 740px);
  min-height: 340px;
  padding: 18px;
  background: color-mix(in srgb, var(--tint) 32%, var(--surface-canvas));
  border-block: 1px solid var(--line);
}
.history > * + * {
  margin-top: 12px;
}
.bubble {
  width: fit-content;
  max-width: 85%;
  font-size: 14px;
}
.bubble time {
  font-size: 11px;
  color: var(--muted);
}
.bubble p {
  border-radius: 4px 14px 14px 14px;
  padding: 10px 14px;
  background: var(--paper);
  border: 1px solid var(--line);
}
.self {
  margin-left: auto;
}
.self time {
  display: block;
  text-align: right;
}
.self p {
  background: var(--tint);
  border-color: var(--buy-edge);
  color: var(--buy-heading);
  border-radius: 14px 4px 14px 14px;
}
.system {
  font-size: 12px;
  color: var(--muted);
  margin-inline: auto;
  text-align: center;
}
.system p {
  background: none;
  border: 0;
  padding: 4px;
}
.thread footer {
  gap: 8px;
  scroll-margin-bottom: 16px;
}
.composer {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}
.roster > .b-row,
.thread footer,
.thread header {
  background: var(--paper);
}
.counterparty {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.thread header b {
  display: flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  flex: 1;
}
.thread header .b-tag {
  margin-left: 4px;
}
.choices button:focus-visible {
  outline-offset: -3px;
}
.choices button:hover {
  background: var(--tint);
}
.choices button span,
.compare b {
  font-weight: 600;
  color: var(--accent);
}
.roster .compare {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  border-top: 1px solid var(--line);
  font-size: 13px;
}
.compare p {
  margin-top: 4px;
}
.thread .end {
  font-size: 13px;
  color: var(--muted);
}
.thread .end:hover {
  color: var(--status-danger);
  background: var(--status-danger-surface);
  border-color: currentColor;
}
.safety-error {
  font-size: 13px;
  color: var(--status-danger);
  font-weight: 600;
}
.history:focus-visible {
  outline-offset: -3px;
}
@media (max-width: 767px) {
  .room { gap: 8px; }
  .thread footer, .thread footer :deep(button) {
    scroll-margin-bottom: calc(var(--mobile-nav-height) + 12px + env(safe-area-inset-bottom, 0px));
  }
  .bookmark span, .choices small { display: none; }
  .choices button {
    flex-basis: 145px;
    padding: 10px 14px;
    font-size: 13px;
  }
  .thread header,
  .thread footer,
  .roster > .b-row,
  .history {
    padding: 10px 12px;
  }
  .history {
    max-height: clamp(300px, 48dvh, 540px);
    min-height: 260px;
  }
}
</style>
