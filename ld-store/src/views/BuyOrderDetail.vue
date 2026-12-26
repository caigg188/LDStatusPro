<template>
  <div class="buy-order-detail-page buy-flow b-page">
    <div class="b-stack">
      <div class="top-nav">
        <button class="b-back" @click="goBack"><ArrowLeft :size="16" />返回</button>
      </div>

      <div v-if="loading" class="b-empty">加载中...</div>
      <div v-else-if="!order" class="b-empty">订单不存在或无权限查看</div>

      <BuyFulfillment
        v-else-if="order.agreement"
        :key="order.orderNo"
        :order="order"
        :can-pay="canRepay"
        :paying="paying"
        :refreshing="refreshing"
        :maintenance="isPaymentMaintenanceBlocked"
        @pay="handleRepay"
        @refresh="handleRefresh"
        @reload="loadOrderDetail"
        @chat="goChat"
      />
      <template v-else>
        <section class="b-panel b-stack order-card">
          <div class="b-row spread">
            <div>
              <h1 class="order-title">{{ order.requestTitle || '求购订单' }}</h1>
              <p class="b-row b-muted">
                <span>订单号 {{ order.orderNo }}</span>
                <span>·</span>
                <span>{{ formatDate(order.createdAt || order.created_at) }}</span>
              </p>
            </div>
            <span class="b-tag" :data-tone="buyTone(order)">
              {{ buyLabel(order) }}
            </span>
          </div>

          <p v-if="order.reversalStatus" role="status" class="b-note" :data-tone="buyTone(order)">
            资金状态 · {{ buyLabel(order) }}，请以原交易退款记录为准。
          </p>
          <div class="info-grid">
            <div class="info-item">
              <span class="label">订单金额</span>
              <span class="b-price">{{ formatPrice(order.amount || 0) }} LDC</span>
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

        <section class="b-panel b-stack">
          <p
            v-if="order.receiptPending || order.paymentOverdue"
            role="status"
            class="b-note"
            :data-tone="buyTone(order)"
          >
            支付结果待核实，请勿重复付款。请刷新状态或联系平台核账。
          </p>
          <p v-else-if="order.paymentBlocked" role="status" class="b-note" :data-tone="buyTone(order)">
            同一求购存在其他在途订单，当前链接已暂停。
          </p>
          <div class="b-row action-list">
            <a
              v-if="order.counterpartyContactLink"
              :href="order.counterpartyContactLink"
              target="_blank"
              rel="noopener noreferrer"
              class="b-btn primary"
            >
              联系对方（L站）
            </a>
            <button class="b-btn" @click="goChat">查看对应会话</button>
            <button
              v-if="canRepay"
              class="b-btn primary"
              :disabled="paying || refreshing"
              @click="handleRepay"
            >
              {{ paying ? '跳转中...' : '立即支付' }}
            </button>
            <button v-if="canRefresh" class="b-btn" :disabled="paying || refreshing" @click="handleRefresh">
              {{ refreshing ? '刷新中...' : '刷新状态' }}
            </button>
          </div>
          <p v-if="isPaymentMaintenanceBlocked" class="b-muted">
            因 LinuxDo Credit 积分服务维护中，当前仅开放订单查看，支付与补查已暂时关闭。
          </p>
          <p v-if="!order.counterpartyContactLink" class="b-muted">联系方式将在订单完成后自动开放</p>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ArrowLeft } from '@lucide/vue'
import '@/components/buy/buy.css'
import { buyLabel, buyTone, canPayBuyOrder } from '@/components/buy/presentation'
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
const isPaymentMaintenanceBlocked = computed(
  () => isRestrictedMaintenanceMode() && !isMaintenanceFeatureEnabled('orderPayment')
)

const isSellerView = computed(() => route.meta.orderRole === 'seller' || route.meta.layout === 'seller')
const orderNo = computed(() => String(route.params.orderNo || route.params.id || '').trim())
const canRepay = computed(
  () =>
    !isPaymentMaintenanceBlocked.value && canPayBuyOrder(order.value) && order.value.orderNo === orderNo.value
)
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

  if (!canRepay.value || !orderNo.value || paying.value || refreshing.value) return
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

  if (!orderNo.value || refreshing.value || paying.value) return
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
    if (
      result.data?.order?.reversalStatus ||
      result.data?.order?.receiptPending ||
      result.data?.order?.paymentOverdue
    ) {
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

watch(
  orderNo,
  () => {
    order.value = null
    void loadOrderDetail()
  },
  { immediate: true }
)
</script>

<style scoped>
.top-nav button {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  font-size: 14px;
}
.order-card {
  background: linear-gradient(135deg, var(--tint), var(--paper) 70%);
  border-color: var(--buy-edge);
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 16px;
}
.info-item {
  display: grid;
  gap: 4px;
  align-content: start;
}
.label {
  font-size: 13px;
  color: var(--muted);
}
.value {
  font-size: 16px;
  font-weight: 600;
}
@media (max-width: 767px) {
  .info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .action-list .b-btn {
    flex: 1;
  }
}
</style>
