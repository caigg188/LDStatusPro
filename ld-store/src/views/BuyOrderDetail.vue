<template>
  <div class="buy-order-detail-page">
    <div class="page-container">
      <div class="top-nav">
        <button class="back-btn" @click="goBack">← 返回</button>
      </div>

      <div v-if="loading" class="state-block">加载中...</div>
      <div v-else-if="!order" class="state-block">订单不存在或无权限查看</div>

      <BuyFulfillment v-else-if="order.agreement" :key="order.orderNo" :order="order" :can-pay="canRepay && order.canPay" :paying="paying" :refreshing="refreshing" :maintenance="isPaymentMaintenanceBlocked" @pay="handleRepay" @refresh="handleRefresh" @reload="loadOrderDetail" @chat="goChat"/>
      <template v-else>
        <section class="order-card">
          <div class="order-head">
            <div>
              <h1 class="order-title">{{ order.requestTitle || '求购订单' }}</h1>
              <p class="order-meta">
                <span>订单号 {{ order.orderNo }}</span>
                <span>·</span>
                <span>{{ formatDate(order.createdAt || order.created_at) }}</span>
              </p>
            </div>
            <span class="status-badge" :class="statusClass(order.status)">
              {{ buyLabel(order) }}
            </span>
          </div>

          <p v-if="order.reversalStatus" role="status">资金状态 · {{ buyLabel(order) }}，请以原交易退款记录为准。</p>
          <div class="info-grid">
            <div class="info-item">
              <span class="label">订单金额</span>
              <span class="value amount">{{ formatPrice(order.amount || 0) }} LDC</span>
            </div>
            <div class="info-item">
              <span class="label">我的身份</span>
              <span class="value">{{ order.myRole === 'requester' ? '求购方' : '服务方' }}</span>
            </div>
            <div class="info-item">
              <span class="label">对方</span>
              <span class="value">{{ order.counterpartyUsername || '未知' }}</span>
            </div>
            <div class="info-item">
              <span class="label">求购状态</span>
              <span class="value">{{ requestStatusText(order.requestStatus) }}</span>
            </div>
          </div>
        </section>

        <section class="action-card">
          <p v-if="order.receiptPending || order.paymentOverdue" role="status">
            支付结果待核实，请勿重复付款。请刷新状态或联系平台核账。
          </p>
          <p v-else-if="order.paymentBlocked" role="status">同一求购存在其他在途订单，当前链接已暂停。</p>
          <div class="action-list">
            <a
              v-if="order.counterpartyContactLink"
              :href="order.counterpartyContactLink"
              target="_blank"
              rel="noopener"
              class="action-btn primary"
            >
              联系对方（L站）
            </a>
            <button class="action-btn" @click="goChat">查看对应会话</button>
            <button
              v-if="canRepay"
              class="action-btn primary"
              :disabled="paying"
              @click="handleRepay"
            >
              {{ paying ? '跳转中...' : '立即支付' }}
            </button>
            <button
              v-if="canRefresh"
              class="action-btn"
              :disabled="refreshing"
              @click="handleRefresh"
            >
              {{ refreshing ? '刷新中...' : '刷新状态' }}
            </button>
          </div>
          <p v-if="isPaymentMaintenanceBlocked" class="action-hint">
            因 LinuxDo Credit 积分服务维护中，当前仅开放订单查看，支付与补查已暂时关闭。
          </p>
          <p v-if="!order.counterpartyContactLink" class="action-hint">
            联系方式将在订单完成后自动开放
          </p>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup>
import { buyLabel } from '@/components/buy/presentation'
import BuyFulfillment from '@/components/buy/BuyFulfillment.vue'
import { computed, watch, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useOrderStore } from '@/stores/order'
import { isMaintenanceFeatureEnabled, isRestrictedMaintenanceMode } from '@/config/maintenance'
import { useToast } from '@/composables/useToast'
import { formatPrice, formatStandardDateTime } from '@/utils/format'
import { isValidLdcPaymentUrl } from '@/utils/security'
import { preparePaymentPopup, openPaymentPopup, watchPaymentPopup, cleanupPreparedTab } from '@/utils/newTab'
import { ORDER_LIST_SCROLL_SOURCE, readOrderScrollSnapshot } from '@/utils/orderListScroll'

const route = useRoute()
const router = useRouter()
const orderStore = useOrderStore()
const toast = useToast()

const loading = ref(true)
const order = ref(null)
const paying = ref(false)
const refreshing = ref(false)
const isPaymentMaintenanceBlocked = computed(() =>
  isRestrictedMaintenanceMode() && !isMaintenanceFeatureEnabled('orderPayment')
)

const isSellerView = computed(() => route.meta.orderRole === 'seller' || route.meta.layout === 'seller')
const orderNo = computed(() => String(route.params.orderNo || route.params.id || '').trim())
const canRepay = computed(() => {
  return !isPaymentMaintenanceBlocked.value
    && order.value?.status === 'pending'
    && order.value?.canPay !== false
    && !order.value?.receiptPending && !order.value?.paymentBlocked && !order.value?.paymentOverdue
    && order.value?.orderNo === orderNo.value
    && order.value?.myRole === 'requester'
})
const canRefresh = computed(() => {
  const status = String(order.value?.status || '')
  return !isPaymentMaintenanceBlocked.value && (status === 'pending' || status === 'paid')
})

function goBack() {
  // 从订单列表进来（存有滚动快照）时用 router.back()，返回后筛选与滚动位置可完整保留；
  // 新标签页/直接进入无快照，退回固定地址兜底
  if (readOrderScrollSnapshot()?.source === ORDER_LIST_SCROLL_SOURCE) {
    router.back()
    return
  }
  router.push(isSellerView.value ? '/seller/orders?source=service' : '/user/orders?tab=buy')
}

function goChat() {
  if (isRestrictedMaintenanceMode()) {
    toast.info('受限维护中，当前不开放求购会话页面')
    return
  }

  const path = String(order.value?.chatPath || '')
  if (path) {
    router.push(path)
    return
  }
  router.push('/user/messages')
}

function requestStatusText(status) {
  const map = {
    pending_review: '待审核',
    open: '开放中',
    negotiating: '洽谈中',
    matched: '已匹配',
    closed: '已关闭',
    blocked: '已处理'
  }
  return map[status] || status || '未知'
}

function statusClass(status) {
  const map = {
    pending: 'status-pending',
    paid: 'status-paid',
    completed: 'status-completed',
    cancelled: 'status-cancelled',
    expired: 'status-expired'
  }
  return map[status] || 'status-pending'
}

function formatDate(timestamp) {
  return formatStandardDateTime(timestamp) || '-'
}

let loadVersion = 0
async function loadOrderDetail() {
  const version = ++loadVersion
  const current = orderNo.value
  if (!current) {
    loading.value = false
    return
  }

  loading.value = true
  try {
    const result = await orderStore.getBuyOrderDetail(current)
    if (version !== loadVersion || current !== orderNo.value) return
    if (!result.success) {
      toast.error(result.error || '加载订单详情失败')
      order.value = null
      return
    }
    order.value = result.data?.order || null
  } catch (error) {
    if (version !== loadVersion || current !== orderNo.value) return
    toast.error(error.message || '加载订单详情失败')
    order.value = null
  } finally {
    if (version === loadVersion) loading.value = false
  }
}

async function handleRepay() {
  if (isPaymentMaintenanceBlocked.value) {
    toast.warning('因 LinuxDo Credit 积分服务维护中，当前暂不支持支付或补查')
    return
  }

  if (!canRepay.value || !orderNo.value || paying.value) return
  const target = orderNo.value
  paying.value = true

  const preparedWindow = preparePaymentPopup()
  try {
    const result = await orderStore.getBuyOrderPaymentUrl(target)
    if (target !== orderNo.value || (result.data?.orderNo && result.data.orderNo !== target)) {
      cleanupPreparedTab(preparedWindow)
      return
    }
    const paymentUrl = result?.data?.paymentUrl || ''
    if (!result?.success || !paymentUrl) {
      cleanupPreparedTab(preparedWindow)
      toast.error(result?.error || '获取支付链接失败')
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
        if (target === orderNo.value) handleRefresh()
      })
    }
    toast.success('支付窗口已打开')
  } catch (error) {
    cleanupPreparedTab(preparedWindow)
    toast.error(error.message || '获取支付链接失败')
  } finally {
    paying.value = false
  }
}

async function handleRefresh() {
  if (isPaymentMaintenanceBlocked.value) {
    toast.warning('因 LinuxDo Credit 积分服务维护中，当前暂不支持支付或补查')
    return
  }

  if (!orderNo.value || refreshing.value) return
  refreshing.value = true
  try {
    const target = orderNo.value
    const result = await orderStore.refreshBuyOrderStatus(target)
    if (target !== orderNo.value) return
    if (!result?.success) {
      toast.error(result?.error || '刷新状态失败')
      return
    }

    const status = result?.data?.status || result?.data?.order?.status
    if (result.data?.order?.reversalStatus || result.data?.order?.receiptPending || result.data?.order?.paymentOverdue) {
      toast.show(buyLabel(result.data.order))
    } else if (status === 'completed') {
      toast.success('订单已完成')
    } else if (status === 'paid') {
      toast.success('付款已确认')
    } else if (status === 'expired') {
      toast.warning('原订单已过期，请返回求购核对当前进度')
    } else {
      toast.show(result?.data?.message || '订单尚未完成')
    }

    await loadOrderDetail()
  } catch (error) {
    toast.error(error.message || '刷新状态失败')
  } finally {
    refreshing.value = false
  }
}

watch(orderNo, () => {
  order.value = null
  void loadOrderDetail()
}, { immediate: true })
</script>

<style scoped>
.buy-order-detail-page {
  min-height: 100vh;
}

.page-container {
  max-width: 860px;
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

.state-block,
.order-card,
.action-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 14px;
  padding: 16px;
  color: var(--text-secondary);
  margin-bottom: var(--space-4);
}

.order-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-3);
}

.order-title {
  margin: 0;
  font-size: var(--text-subtitle);
  color: var(--text-primary);
}

.order-meta {
  margin: 6px 0 0;
  display: flex;
  gap: 6px;
  align-items: center;
  color: var(--text-tertiary);
  font-size: 12px;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
}

.status-pending {
  background: var(--palette-rgba-245-158-11-0p12);
  color: var(--palette-hex-b45309);
}

.status-paid {
  background: var(--palette-rgba-59-130-246-0p12);
  color: var(--palette-hex-1d4ed8);
}

.status-completed {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.status-cancelled,
.status-expired {
  background: var(--bg-secondary);
  color: var(--text-tertiary);
}

.info-grid {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.info-item {
  border: 1px solid var(--border-light);
  border-radius: 10px;
  padding: 10px;
  background: var(--bg-secondary);
}

.label {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
}

.value {
  display: block;
  margin-top: 4px;
  color: var(--text-primary);
}

.value.amount {
  color: var(--color-success);
  font-weight: 700;
}

.action-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.action-btn {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  padding: 8px 12px;
  font-size: 13px;
  cursor: pointer;
  text-decoration: none;
  min-height: var(--touch-target);
}

.action-btn.primary {
  background: var(--color-success);
  border-color: var(--color-success);
  color: var(--palette-hex-ffffff);
}

.action-hint {
  margin: 12px 0 0;
  color: var(--text-tertiary);
  font-size: 12px;
}

@media (max-width: 767px) {
  .order-head {
    flex-direction: column;
  }

  .info-grid {
    grid-template-columns: 1fr;
  }
}
</style>
