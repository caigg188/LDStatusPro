<template>
  <div class="buy-request-detail-page">
    <div class="page-container">
      <div class="top-nav">
        <button class="back-btn" @click="goBack">← 返回</button>
      </div>

      <div v-if="loading" class="state-block">加载中...</div>
      <div v-else-if="!requestData" class="state-block">求购不存在或已删除</div>

      <template v-else>
        <section class="request-card">
          <div class="request-head">
            <div>
              <h1 class="request-title">{{ requestData.title }}</h1>
              <p class="request-meta">
                <span>{{ statusText(requestData.status) }}</span>
                <span>·</span>
                <span>{{ formatRelativeTime(requestData.updatedAt || requestData.createdAt) }}</span>
              </p>
            </div>
            <div class="request-price">
              <span class="price-value">{{ formatPrice(requestData.budgetPrice) }}</span>
              <span class="price-unit">LDC</span>
            </div>
          </div>

          <p class="request-details">{{ requestData.details }}</p>

          <div class="request-public">
            <span>公开账号：{{ requestData.requesterPublicUsername }}</span>
            <span>公开密码：{{ requestData.requesterPublicPassword }}</span>
          </div>

          <div v-if="viewerRole === 'requester'" class="owner-actions">
            <div v-if="requestDetailState?.canAdjustPrice" class="price-adjust">
              <input
                v-model="adjustPrice"
                type="number"
                min="0.01"
                step="0.01"
                class="price-input"
                placeholder="输入新的预算价格"
              />
              <button class="small-btn primary" :disabled="updatingPrice" @click="submitPriceUpdate">
                {{ updatingPrice ? '提交中...' : '调价' }}
              </button>
            </div>
            <div class="status-actions">
              <button
                v-if="requestDetailState?.canClose"
                class="small-btn danger"
                :disabled="updatingRequestStatus"
                @click="updateRequestStatus('closed')"
              >
                关闭求购
              </button>
              <button
                v-else-if="requestData.status === 'closed'"
                class="small-btn"
                :disabled="updatingRequestStatus"
                @click="updateRequestStatus('open')"
              >
                重新开放
              </button>
            </div>
          </div>

          <div v-else class="guest-actions">
            <button
              v-if="!isLoggedIn"
              class="small-btn primary"
              @click="goLogin"
            >
              登录后发起洽谈
            </button>
            <button
              v-else-if="canStartSession"
              class="small-btn primary"
              :disabled="startingSession"
              @click="startSession"
            >
              {{ startingSession ? '创建中...' : '发起洽谈' }}
            </button>
          </div>
        </section>

        <section v-if="viewerRole === 'requester' && sessions.length > 0" class="session-list-card">
          <h2 class="section-title">洽谈会话</h2>
          <div class="session-list">
            <button
              v-for="session in sessions"
              :key="session.id"
              class="session-item"
              :class="{
                active: activeSessionId === session.id,
                'has-unread': Number(session.unreadCount || 0) > 0 && activeSessionId !== session.id
              }"
              @click="selectSession(session.id)"
            >
              <div class="session-main">
                <span class="session-user">{{ session.providerPublicUsername }}</span>
                <span class="session-pass">密码 {{ session.providerPublicPassword }}</span>
              </div>
              <div class="session-meta">
                <span class="session-status">
                  {{ sessionStatusText(session.status) }}
                  <template v-if="isSessionCompleted(session)"> · 已成交</template>
                </span>
                <span v-if="Number(session.unreadCount || 0) > 0" class="session-unread">
                  未读 {{ session.unreadCount }}
                </span>
              </div>
            </button>
          </div>
        </section>

        <section v-if="activeSession" class="chat-card">
          <div class="chat-head">
            <div>
              <h2 class="section-title">在线聊天</h2>
              <p class="chat-subtitle">
                {{ sessionStatusText(activeSession.status) }}
                <template v-if="activeSession.paymentOrderStatus">
                  · 订单{{ buyOrderStatusText(activeSession.paymentOrderStatus) }}
                </template>
              </p>
            </div>
            <div class="chat-head-actions">
              <a
                v-if="activeSession.counterpartyContactLink"
                :href="activeSession.counterpartyContactLink"
                target="_blank"
                rel="noopener"
                class="small-btn primary"
              >
                联系对方（私信）
              </a>
              <button
                v-if="activeSession.canCreatePayment"
                class="small-btn"
                :disabled="actionLoading"
                @click="createPaymentOrder"
              >
                去支付
              </button>
              <button
                v-if="activeSession.paymentOrderNo && activeSession.canRefreshPayment"
                class="small-btn primary"
                :disabled="actionLoading"
                @click="refreshPaymentStatus"
              >
                刷新支付状态
              </button>
              <button
                v-if="activeSession.status !== 'closed' && activeSession.status !== 'cancelled'"
                class="small-btn danger"
                :disabled="actionLoading"
                @click="closeSession"
              >
                关闭会话
              </button>
            </div>
          </div>

          <div ref="chatMessageListRef" class="chat-message-list">
            <div v-if="hasOlderMessages || loadingOlderMessages" class="history-actions">
              <button
                class="history-btn"
                :disabled="loadingOlderMessages"
                @click="loadOlderMessages"
              >
                {{ loadingOlderMessages ? '加载中...' : '加载更早消息' }}
              </button>
            </div>
            <div v-else-if="messages.length > 0" class="history-end">
              已显示当前可见范围内的最早消息
            </div>
            <div v-if="messages.length === 0" class="chat-empty">
              暂无消息，先打个招呼吧。
            </div>
            <div
              v-for="message in messages"
              :key="message.id"
              class="chat-message"
              :class="messageClass(message)"
            >
              <template v-if="message.senderRole === 'system'">
                <div class="system-message">{{ message.content }}</div>
                <div class="msg-time system-message-time">{{ formatMessageTime(message.createdAt) }}</div>
              </template>
              <template v-else>
                <div class="msg-author">
                  {{ message.senderPublicUsername }}
                  <span class="msg-pass">密码 {{ message.senderPublicPassword }}</span>
                </div>
                <div class="msg-content">{{ message.content }}</div>
                <div class="msg-time">{{ formatMessageTime(message.createdAt) }}</div>
              </template>
            </div>
          </div>

          <div class="chat-input-row">
            <textarea
              v-model="messageInput"
              class="chat-input"
              rows="3"
              maxlength="500"
              :disabled="!activeSession.canSendMessage || sendingMessage"
              placeholder="输入消息（含违禁词会被拦截）"
            ></textarea>
            <button
              class="send-btn"
              :disabled="!activeSession.canSendMessage || sendingMessage || !messageInput.trim()"
              @click="sendMessage"
            >
              {{ sendingMessage ? '发送中...' : '发送' }}
            </button>
          </div>
        </section>

        <section v-else class="state-block">
          <p v-if="viewerRole === 'requester'">暂无会话，等待服务方发起洽谈。</p>
          <p v-else-if="viewerRole === 'provider'">会话加载失败，请刷新重试。</p>
          <p v-else>登录后可发起洽谈。</p>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup>
import { normalizeResourceId } from '@/utils/resourceId'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useNotificationSummaryStore } from '@/stores/notificationSummary'
import {
  closeBuySessionRequest,
  createBuySessionPaymentRequest,
  createBuySessionRequest,
  fetchBuyRequestDetailRequest,
  fetchBuySessionDetailRequest,
  fetchBuySessionMessagesRequest,
  markBuySessionReadRequest,
  sendBuySessionMessageRequest,
  updateBuyRequestPriceRequest,
  updateBuyRequestStatusRequest
} from '@/services/shop/buyRequestService'
import { refreshBuyOrderStatusRequest } from '@/services/shop/orderService'
import { useToast } from '@/composables/useToast'
import { useDialog } from '@/composables/useDialog'
import { formatMessageTime, formatPrice, formatRelativeTime } from '@/utils/format'
import { isValidLdcPaymentUrl } from '@/utils/security'
import { preparePaymentPopup, openPaymentPopup, watchPaymentPopup, cleanupPreparedTab } from '@/utils/newTab'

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
const messages = ref([])
const messageInput = ref('')

const adjustPrice = ref('')
const updatingPrice = ref(false)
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
const MESSAGE_SYNC_TOAST_INTERVAL = 15000
const MESSAGE_FETCH_LIMIT = 50
const CHAT_FALLBACK_INTERVAL = 15000

const isLoggedIn = computed(() => userStore.isLoggedIn)
const requestId = computed(() => normalizeResourceId(route.params.id || 0))

const requestDetailState = ref(null)
const canStartSession = computed(() => !!requestDetailState.value?.canStartSession)

const activeSession = computed(() => {
  if (!activeSessionId.value) return null
  return sessions.value.find(item => item.id === activeSessionId.value) || null
})

function statusText(status) {
  const map = {
    pending_review: '待审核',
    open: '开放中',
    negotiating: '洽谈中',
    matched: '已匹配',
    closed: '已关闭',
    blocked: '已处理'
  }
  return map[status] || status
}

function sessionStatusText(status) {
  const map = {
    negotiating: '洽谈中',
    paid_pending_confirm: '已支付',
    paid: '已支付',
    closed: '已关闭',
    cancelled: '已取消'
  }
  return map[status] || status
}

function buyOrderStatusText(status) {
  const map = {
    pending: '待支付',
    paid: '已支付',
    completed: '已完成',
    cancelled: '已取消',
    expired: '已过期'
  }
  return map[status] || status
}

function isSessionCompleted(session) {
  const paymentStatus = String(session?.paymentOrderStatus || '')
  if (paymentStatus === 'completed') return true
  return Number(session?.contactUnlockedAt || 0) > 0
}

function goBack() {
  router.back()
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
  return Array.from(merged.values()).sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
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

async function applyDetailState(data = {}) {
  requestDetailState.value = data
  requestData.value = data.request || null
  viewerRole.value = data.viewerRole || 'guest'
  sessions.value = normalizeSessions(data)

  if (requestData.value) {
    adjustPrice.value = String(requestData.value.budgetPrice || '')
  }

  let preferredSessionId = getPreferredSessionId()
  if (sessions.value.length > 0) {
    if (typeof preferredSessionId === 'number' && preferredSessionId && isLoggedIn.value
      && !sessions.value.some(item => item.id === preferredSessionId)) {
      const result = await fetchBuySessionDetailRequest(preferredSessionId, undefined, requestData.value.id)
      if (result.success && sessions.value.some(item => item.id === result.data?.session.id)) {
        preferredSessionId = result.data.session.id
      }
    }
    const exists = sessions.value.some(item => item.id === activeSessionId.value)
    const preferredExists = !!preferredSessionId
      && sessions.value.some((item) => item.id === preferredSessionId)

    if (preferredExists) {
      activeSessionId.value = preferredSessionId
    } else if (!exists) {
      activeSessionId.value = sessions.value[0].id
    }
  } else {
    activeSessionId.value = 0
    messages.value = []
    hasOlderMessages.value = false
  }
  const preferred = getPreferredSessionId()
  const canonicalSession = preferredSessionId
  if (requestData.value?.id && (String(route.params.id) !== String(requestData.value.id)
      || String(preferred) !== String(canonicalSession))) {
    await router.replace({ ...route, params: { ...route.params, id: requestData.value.id },
      query: { ...route.query, ...(canonicalSession ? { session: canonicalSession } : {}) } })
  }
}

async function loadDetailBySessionFallback() {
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
    if (typeof requestId.value === 'string' && fallbackRequestId !== requestId.value) return { ok: false, error: '' }

    await applyDetailState({
      request: fallbackRequest,
      viewerRole: payload.viewerRole || 'provider',
      sessions: [fallbackSession],
      session: fallbackSession,
      canStartSession: false,
      canAdjustPrice: false,
      canEdit: false,
      canClose: false
    })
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

  if (showLoading) loading.value = true
  try {
    const result = await fetchBuyRequestDetailRequest(requestId.value)
    if (!result.success) {
      const fallback = await loadDetailBySessionFallback()
      if (fallback.ok) return
      toast.error(fallback.error || result.error || '加载失败')
      requestData.value = null
      return
    }

    await applyDetailState(result.data || {})
  } catch (error) {
    const fallback = await loadDetailBySessionFallback()
    if (fallback.ok) return
    toast.error(fallback.error || error.message || '加载失败')
  } finally {
    if (showLoading) loading.value = false
  }
}

async function loadMessages(options = {}) {
  const normalizedOptions = typeof options === 'boolean'
    ? { reset: options }
    : (options || {})
  const reset = !!normalizedOptions.reset
  const loadBefore = !!normalizedOptions.before
  if (!activeSessionId.value) return
  if ((loadingMessages.value || loadingOlderMessages.value) && !reset) {
    if (!loadBefore) messageReloadPending = true
    return
  }

  const targetSessionId = activeSessionId.value
  const fetchVersion = ++messageFetchVersion
  const currentMessages = [...messages.value]
  const beforeId = loadBefore
    ? normalizeResourceId(currentMessages[0]?.id || 0)
    : 0
  const sinceId = loadBefore || reset || currentMessages.length === 0
    ? 0
    : normalizeResourceId(currentMessages[currentMessages.length - 1]?.id || 0)
  if (loadBefore && !beforeId) return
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
    if (!result.success) {
      notifyMessageSyncError(
        result.error || '加载会话消息失败，请稍后重试',
        reset || currentMessages.length === 0
      )
      return
    }
    if (fetchVersion !== messageFetchVersion || activeSessionId.value !== targetSessionId) return

    const list = result.data?.messages || []
    const pagination = result.data?.pagination || {}
    if (reset) {
      messages.value = mergeMessages([], list)
      hasOlderMessages.value = !!pagination.hasMoreBefore
    } else if (loadBefore) {
      messages.value = mergeMessages(list, messages.value)
      hasOlderMessages.value = !!pagination.hasMoreBefore
    } else if (list.length > 0) {
      messages.value = mergeMessages(messages.value, list)
    }

    const currentSession = sessions.value.find((item) => item.id === targetSessionId)
    const unreadBefore = Number(currentSession?.unreadCount || 0)
    if (!loadBefore && currentSession && unreadBefore > 0) {
      currentSession.unreadCount = 0
      notificationSummaryStore.markBuyChatRead(unreadBefore)
    }

    const latestMessageId = normalizeResourceId(pagination.latestMessageId || messages.value[messages.value.length - 1]?.id || 0)
    if (!loadBefore && !!latestMessageId && document.visibilityState === 'visible') {
      void markBuySessionReadRequest(targetSessionId, latestMessageId)
    }

    const sessionState = result.data?.session || null
    if (sessionState && activeSession.value) {
      activeSession.value.status = sessionState.status
      activeSession.value.providerMarkPaidAt = sessionState.providerMarkPaidAt
      activeSession.value.requesterConfirmPaidAt = sessionState.requesterConfirmPaidAt
      activeSession.value.contactUnlockedAt = sessionState.contactUnlockedAt
      activeSession.value.paymentOrderNo = sessionState.paymentOrderNo || activeSession.value.paymentOrderNo || ''
      activeSession.value.paymentOrderStatus = sessionState.paymentOrderStatus || activeSession.value.paymentOrderStatus || ''
      activeSession.value.paymentPayExpiredAt = sessionState.paymentPayExpiredAt || activeSession.value.paymentPayExpiredAt || 0
      activeSession.value.paymentPaidAt = sessionState.paymentPaidAt || activeSession.value.paymentPaidAt || 0
      activeSession.value.paymentCompletedAt = sessionState.paymentCompletedAt || activeSession.value.paymentCompletedAt || 0
      if (activeSession.value.paymentOrderStatus === 'completed') {
        activeSession.value.canCreatePayment = false
        activeSession.value.canRefreshPayment = false
      }
      if (sessionState.requestStatus && requestData.value) {
        requestData.value.status = sessionState.requestStatus
      }

      if (sessionState.contactUnlockedAt && !activeSession.value.counterpartyContactLink) {
        await loadDetail(false)
      }
    }

    if (loadBefore) {
      await restoreScrollPosition(previousScrollTop, previousScrollHeight)
    } else if (shouldAutoScroll) {
      await scrollToBottom()
    }
  } catch (error) {
    notifyMessageSyncError(
      error.message || '加载会话消息失败，请稍后重试',
      reset || currentMessages.length === 0
    )
  } finally {
    if (fetchVersion === messageFetchVersion && !loadBefore) {
      loadingMessages.value = false
    }
    if (loadBefore) {
      loadingOlderMessages.value = false
    }
    if (!loadBefore && messageReloadPending) {
      messageReloadPending = false
      void loadMessages(false)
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
    if (document.visibilityState === 'visible') loadMessages(false)
  }, CHAT_FALLBACK_INTERVAL)
}

function handleRealtimeNotification(event) {
  if (event.type !== 'buy-message.created') return
  if (normalizeResourceId(event.data?.sessionId || 0) !== activeSessionId.value) return
  if (document.visibilityState === 'hidden') return
  loadMessages(false)
}

async function selectSession(sessionId) {
  if (!sessionId) return
  activeSessionId.value = sessionId
  router.replace({
    query: {
      ...route.query,
      session: String(sessionId)
    }
  }).catch(() => {})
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
      return
    }
    toast.success('已进入洽谈会话')
    await loadDetail(false)
    if (sessions.value.length > 0) {
      activeSessionId.value = sessions.value[0].id
      await loadMessages(true)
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

  const targetSessionId = activeSessionId.value
  sendingMessage.value = true
  try {
    const result = await sendBuySessionMessageRequest(targetSessionId, content)
    if (!result.success) {
      toast.error(result.error || '发送失败')
      return
    }
    messageInput.value = ''
    const sentMessage = result.data?.message
    if (sentMessage && normalizeResourceId(sentMessage.sessionId || targetSessionId) === targetSessionId) {
      messages.value = mergeMessages(messages.value, [sentMessage])
    }
    await loadMessages(false)
  } catch (error) {
    toast.error(error.message || '发送失败')
  } finally {
    sendingMessage.value = false
  }
}

async function submitPriceUpdate() {
  const nextPrice = parseFloat(adjustPrice.value)
  if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
    toast.error('请输入有效价格')
    return
  }

  updatingPrice.value = true
  try {
    const result = await updateBuyRequestPriceRequest(requestId.value, nextPrice)
    if (!result.success) {
      toast.error(result.error || '调价失败')
      return
    }
    toast.success('价格已更新')
    await loadDetail(false)
  } catch (error) {
    toast.error(error.message || '调价失败')
  } finally {
    updatingPrice.value = false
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

async function createPaymentOrder() {
  if (actionLoading.value) return
  if (!activeSessionId.value) return

  actionLoading.value = true
  const preparedWindow = preparePaymentPopup()
  try {
    const result = await createBuySessionPaymentRequest(activeSessionId.value)
    if (!result.success) {
      cleanupPreparedTab(preparedWindow)
      toast.error(result.error || '创建支付订单失败')
      return
    }

    const paymentUrl = result.data?.order?.paymentUrl || ''
    if (!paymentUrl) {
      cleanupPreparedTab(preparedWindow)
      toast.warning('订单已创建，请在”求购订单”中继续支付')
      await loadDetail(false)
      return
    }

    if (!isValidLdcPaymentUrl(paymentUrl)) {
      cleanupPreparedTab(preparedWindow)
      toast.error('支付链接异常，请稍后重试')
      return
    }

    const { popup, isPopup } = openPaymentPopup(paymentUrl, preparedWindow)
    if (!isPopup) cleanupPreparedTab(preparedWindow)
    if (isPopup && popup) {
      watchPaymentPopup(popup, () => {
        refreshPaymentStatus()
      })
    }
    toast.success('支付窗口已打开，关闭后将自动检查支付状态')

    await loadDetail(false)
  } catch (error) {
    cleanupPreparedTab(preparedWindow)
    toast.error(error.message || '创建支付订单失败')
  } finally {
    actionLoading.value = false
  }
}

async function refreshPaymentStatus() {
  if (actionLoading.value) return
  let orderNo = activeSession.value?.paymentOrderNo
  if (!orderNo) {
    await loadDetail(false)
    orderNo = activeSession.value?.paymentOrderNo
  }
  if (!orderNo) {
    toast.warning('暂无支付订单')
    return
  }

  actionLoading.value = true
  try {
    const result = await refreshBuyOrderStatusRequest(orderNo)
    if (!result.success) {
      toast.error(result.error || '刷新失败')
      return
    }

    const orderStatus = result.data?.status || result.data?.order?.status
    if (orderStatus === 'completed') {
      toast.success('支付已确认，联系方式已开放')
    } else if (orderStatus === 'expired') {
      toast.warning('订单已过期，请重新发起支付')
    } else {
      toast.show(result.data?.message || '订单未完成，请稍后重试')
    }

    await loadDetail(false)
    await loadMessages(false)
  } catch (error) {
    toast.error(error.message || '刷新失败')
  } finally {
    actionLoading.value = false
  }
}

async function closeSession() {
  if (actionLoading.value) return
  if (!activeSessionId.value) return
  const confirmed = await dialog.confirm('确定关闭当前会话吗？', { title: '关闭会话' })
  if (!confirmed) return

  actionLoading.value = true
  try {
    const result = await closeBuySessionRequest(activeSessionId.value)
    if (!result.success) {
      toast.error(result.error || '关闭失败')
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

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    loadMessages(false)
  }
}

onMounted(async () => {
  unsubscribeRealtime = notificationSummaryStore.subscribeEvents(handleRealtimeNotification)
  await loadDetail(true)
  if (activeSessionId.value) {
    await loadMessages(true)
  }
  syncChatFallback()
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onUnmounted(() => {
  if (chatFallbackTimer) clearInterval(chatFallbackTimer)
  chatFallbackTimer = null
  unsubscribeRealtime?.()
  unsubscribeRealtime = null
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

watch(
  () => notificationSummaryStore.isRealtimeConnected,
  () => syncChatFallback()
)

watch(
  () => route.query.session,
  async () => {
    const preferredSessionId = getPreferredSessionId()
    if (!preferredSessionId) return
    if (preferredSessionId === activeSessionId.value) return
    if (!sessions.value.some((item) => item.id === preferredSessionId)) return
    await selectSession(preferredSessionId)
  }
)
</script>

<style scoped>
.buy-request-detail-page {
  min-height: 100vh;
  background: var(--bg-primary);
}

.page-container {
  max-width: 980px;
  padding-bottom: var(--page-end);
}

.top-nav {
  margin-bottom: var(--space-4);
}

.back-btn {
  padding: 10px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  cursor: pointer;
  transition: color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), opacity var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard);
  min-height: var(--touch-target);
}

.back-btn:hover {
  background: var(--bg-secondary);
  border-color: var(--border-hover);
}

.state-block {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 14px;
  padding: 24px;
  color: var(--text-tertiary);
  isolation: isolate;
}

.request-card,
.session-list-card,
.chat-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: var(--space-4);
  isolation: isolate;
}

.request-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.request-title {
  margin: 0;
  font-size: var(--text-display);
  color: var(--text-primary);
}

.request-meta {
  margin: 8px 0 0;
  display: flex;
  gap: 6px;
  align-items: center;
  color: var(--text-tertiary);
  font-size: 13px;
}

.request-price {
  white-space: nowrap;
}

.price-value {
  font-size: var(--text-display);
  font-weight: 700;
  color: var(--color-success);
}

.price-unit {
  margin-left: 4px;
  color: var(--text-tertiary);
}

.request-details {
  margin: 12px 0;
  white-space: pre-wrap;
  color: var(--text-secondary);
  line-height: 1.65;
}

.request-public {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--text-tertiary);
}

.owner-actions,
.guest-actions {
  margin-top: 12px;
}

.price-adjust {
  display: flex;
  gap: 8px;
}

.price-input {
  flex: 1;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  padding: 9px 10px;
}

.status-actions {
  margin-top: 10px;
}

.small-btn {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  padding: 8px 12px;
  font-size: 13px;
  cursor: pointer;
  min-height: var(--touch-target);
}

.small-btn.primary {
  background: var(--color-success);
  border-color: var(--color-success);
  color: var(--palette-hex-ffffff);
}

.small-btn.danger {
  background: var(--palette-hex-fee2e2);
  border-color: var(--palette-hex-f5c6d0);
  color: var(--palette-hex-dc2626);
}

.section-title {
  margin: 0;
  font-size: 18px;
  color: var(--text-primary);
}

.session-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.session-item {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  text-align: left;
}

.session-item.active {
  border-color: var(--color-success);
  background: var(--color-success-bg);
}

.session-item.has-unread {
  border-color: var(--palette-hex-f5c6d0);
  background: var(--palette-hex-fef2f2);
}

.session-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.session-user {
  font-size: 14px;
  font-weight: 600;
}

.session-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.session-pass,
.session-status {
  font-size: 12px;
  color: var(--text-tertiary);
}

.session-unread {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 2px 8px;
  background: var(--palette-hex-fee2e2);
  color: var(--palette-hex-dc2626);
  font-size: 11px;
  font-weight: 700;
}

.chat-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.chat-subtitle {
  margin: var(--space-2) 0 0;
  color: var(--text-tertiary);
  font-size: 12px;
}

.chat-head-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.chat-message-list {
  margin-top: 12px;
  max-height: 420px;
  overflow-y: auto;
  border: 1px solid var(--border-light);
  border-radius: 12px;
  padding: var(--space-3);
  background: var(--bg-secondary);
  display: flex;
  flex-direction: column;
  gap: 8px;
  isolation: isolate;
}

.history-actions,
.history-end {
  display: flex;
  justify-content: center;
}

.history-btn {
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-secondary);
  padding: 6px 12px;
  font-size: 12px;
  min-height: var(--touch-target);
}

.history-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.history-end,
.chat-empty {
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: center;
}

.chat-message {
  max-width: 78%;
  border-radius: 12px;
  padding: 8px 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  isolation: isolate;
}

.chat-message.self {
  margin-left: auto;
  background: var(--color-success-bg);
  border-color: var(--palette-hex-bde8cc);
}

.chat-message.other {
  margin-right: auto;
}

.chat-message.system {
  margin: 0 auto;
  max-width: 90%;
  background: transparent;
  border: none;
  padding: 0;
}

.system-message {
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: center;
}

.system-message-time {
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.msg-author {
  font-size: 12px;
  color: var(--text-tertiary);
}

.msg-pass {
  margin-left: 6px;
}

.msg-content {
  margin-top: 4px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text-primary);
  line-height: 1.55;
}

.msg-time {
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-tertiary);
}

.chat-input-row {
  margin-top: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chat-input {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  padding: 10px 12px;
  resize: vertical;
}

.send-btn {
  align-self: flex-end;
  border: none;
  border-radius: 10px;
  background: var(--color-success);
  color: var(--palette-hex-ffffff);
  font-size: 13px;
  padding: 8px 14px;
  min-height: var(--touch-target);
}

@media (max-width: 767px) {
  .request-head,
  .chat-head {
    flex-direction: column;
  }

  .chat-message {
    max-width: 100%;
  }

  .chat-head-actions {
    width: 100%;
    justify-content: flex-start;
  }
}

/* Dark mode overrides */
:global(html.dark) .small-btn.danger {
  background: var(--palette-hex-3a2225);
  border-color: var(--palette-hex-4a2c30);
}

:global(html.dark) .session-item.has-unread {
  border-color: var(--palette-hex-4a2c30);
  background: var(--palette-hex-2c1f20);
}

:global(html.dark) .session-unread {
  background: var(--palette-hex-3a2225);
}

:global(html.dark) .chat-message.self {
  border-color: var(--palette-hex-2a3f2e);
}
</style>
