import { useOrderStore } from '@/stores/order'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch, type Ref } from 'vue'
import type { Refund, Order, RefundEvidence, SellerRefundEligibility } from '@/contracts/commerce'
import { useDialog } from '@/composables/useDialog'
import { useToast } from '@/composables/useToast'
import { useNotificationSummaryStore } from '@/stores/notificationSummary'
import {
  approveRefundRequest,
  proactiveRefundRequest,
  contactRefundBuyerRequest,
  createRefundRequest,
  fetchOrderRefundRequest,
  rejectRefundRequest
} from '@/services/shop/refundService'
import {
  REFUND_REASON_OPTIONS,
  buildLinuxDoMessageUrl,
  buildRefundStages,
  formatRefundDate,
  getRefundErrorMessage,
  getRefundReasonLabel,
  getRefundStatusMeta,
  isSellerInitiatedRefund,
  validateRefundForm,
  validateSellerRejectionReason
} from '@/utils/refund'

type RefundRecord = Refund & Record<string, unknown>

interface RefundOrder extends Record<string, unknown> {
  orderNo?: string
  paidAmount?: number | string
  amount?: number | string
  sellerUsername?: string
  buyerUsername?: string
  seller?: { username?: string }
  buyer?: { username?: string }
}

interface RefundState {
  evidence?: RefundEvidence
  displayStatus?: Order['displayStatus']
  refundStatus?: Order['refundStatus']
  orderActions?: Order['orderActions']
  serverNow?: string
  responsePolicyEnabled?: boolean
  fulfillment?: { canProactivelyRefund?: boolean }
  eligibility?: { canApply?: boolean; message?: string }
  refund?: RefundRecord | null
  sellerRefundEligibility?: SellerRefundEligibility
  disputeGuideUrl?: string
}

interface RefundFormState {
  reasonCode: string
  reasonDetail: string
  buyerContactedSeller: boolean
}

interface UseOrderRefundOptions {
  order: Ref<RefundOrder>
  role: Ref<string>
  onUpdated?: () => void
}

export function useOrderRefund(options: UseOrderRefundOptions) {
  const orderStore = useOrderStore()
  const dialog = useDialog()
  const toast = useToast()
  const notificationSummaryStore = useNotificationSummaryStore()
  const loading = ref(true)
  const autoRefreshPaused = ref(false)
  let refreshTimer: ReturnType<typeof setInterval> | undefined
  const loadError = ref('')
  const refundState = ref<RefundState | null>(null)
  const formOpen = ref(false)
  const submitting = ref(false)
  const errors = ref<Record<string, string>>({})
  const errorSummary = ref<HTMLElement | null>(null)
  const sellerActionMode = ref('')
  const sellerMessage = ref('')
  const sellerActionError = ref('')
  const sellerMessageInput = ref<HTMLTextAreaElement | null>(null)
  const sellerSubmitting = ref(false)
  const form = reactive<RefundFormState>({ reasonCode: '', reasonDetail: '', buyerContactedSeller: false })
  let loadRequestId = 0
  let loadController: AbortController | null = null
  let confirmingSellerRefund = false
  let mounted = false

  const orderNo = computed(() => String(options.order.value?.orderNo || ''))
  const isBuyer = computed(() => options.role.value === 'buyer')
  const refund = computed(() => refundState.value?.refund || null)
  const eligibility = computed(() => refundState.value?.eligibility || null)
  const canApplyRefund = computed(() => eligibility.value?.canApply === true)
  const refundAvailabilityMessage = computed(() => canApplyRefund.value
    ? '当前可直接申请全额退款；联系卖家是可选的协商方式，不影响申请资格。'
    : `暂不可提交：${eligibility.value?.message || '未能确认退款申请资格，请刷新后重试。'}`)
  const disputeGuideUrl = computed(() => refundState.value?.disputeGuideUrl || 'https://credit.linux.do/docs/how-to-use#争议处理')
  const sellerRefundEligibility = computed(() => refundState.value?.sellerRefundEligibility)
  const proactiveRefundMode = computed(() => {
    const allowed = sellerRefundEligibility.value
    return allowed
      ? (allowed.canRefund ? allowed.mode : null)
      : (!refund.value && refundState.value?.fulfillment?.canProactivelyRefund === true ? 'start' : null)
  })
  const canProactivelyRefund = computed(() => !isBuyer.value && !loadError.value && !!proactiveRefundMode.value)
  const sellerRefundDeadline = computed(() => sellerRefundEligibility.value?.deadlineAt
    ? formatRefundDate(sellerRefundEligibility.value.deadlineAt) : '')
  const sellerInitiatedRefund = computed(() => isSellerInitiatedRefund(refund.value?.executionTrigger))
  const sellerRejected = computed(() => refund.value?.events?.some(event => event.action === 'rejected') === true)
  const statusMeta = computed(() => {
    const status = refund.value?.status
    const meta = getRefundStatusMeta(status)
    const amount = Number(refund.value?.refundAmount || 0).toFixed(2)

    if (refund.value?.resumed) return { label: '已恢复原订单', tone: 'info', description: '已核实未退款，双方同意继续原订单。' }
    if (refund.value?.proofPending) return getRefundStatusMeta('proof_pending')
    if (refund.value?.needsMore) return { label: '待补充凭据', tone: 'warning', description: '请卖家补充清晰的交易截图。' }
    if (refund.value?.appealed) return { label: '申诉待核对', tone: 'info', description: '平台已收到申诉，请勿重复转账。' }
    if (refund.value?.merchantBlocked) return {
      label: '原交易未能自动退款', tone: 'warning',
      description: isBuyer.value ? '请与卖家核对 Credit 流水。' : '请到 Credit 核对原交易，处理后提交凭据。'
    }
    if (status === 'failed' && refundState.value?.evidence?.expired) return { label: '退款失败 · 已过 7 天', tone: 'warning', description: '请先核实原交易未退款，再协商另行补偿。' }
    if (status === 'unknown') return { label: '平台正在核对退款', tone: 'warning', description: 'Credit 尚未确认到账，请勿重复退款。' }
    if (status === 'external_dispute') return { label:'等待 Credit 核实', tone:'warning', description:'请核对原交易流水和实际到账情况。' }
    if (isBuyer.value && sellerInitiatedRefund.value && status === 'processing') {
      const decision = refund.value?.executionTrigger === 'seller_reopened' ? '卖家已改为同意退款' : '卖家已主动发起退款'
      return { ...meta, description: decision + '，' + amount + ' LDC 将原路退回。请留意 Credit 处理结果。' }
    }
    if (isBuyer.value && refund.value?.source === 'seller' && status === 'refunded') {
      return { ...meta, description: '卖家主动退款，' + amount + ' LDC 已原路退回。' }
    }
    if (!isBuyer.value && status === 'rejected') {
      return { ...meta, description: canProactivelyRefund.value
        ? '你已拒绝买家的退款申请。协商一致后，可在主动退款期限内改为同意。'
        : '可在售后记录中查看拒绝决定及依据。' }
    }
    return meta
  })
  const stages = computed(() => buildRefundStages(refund.value?.status, Boolean(refund.value), String(refund.value?.source || 'buyer'), String(refund.value?.executionTrigger || '')))
  const refundAmount = computed(() => Number(options.order.value?.paidAmount ?? options.order.value?.amount ?? 0))
  const counterpartyUsername = computed(() => isBuyer.value
    ? (options.order.value?.sellerUsername || options.order.value?.seller?.username)
    : (options.order.value?.buyerUsername || options.order.value?.buyer?.username))
  const counterpartyMessageUrl = computed(() => buildLinuxDoMessageUrl(
    counterpartyUsername.value,
    orderNo.value,
    isBuyer.value ? 'buyer' : 'seller'
  ))
  const canSellerDecide = computed(() => !(refund.value?.status === 'failed' && refundState.value?.evidence?.expired) && !refund.value?.merchantBlocked && !isBuyer.value && !sellerInitiatedRefund.value
    && (refund.value?.allowedActions?.approve ?? ['requested', 'negotiating', 'failed'].includes(String(refund.value?.status || ''))))
  const canSellerReject = computed(() => !isBuyer.value && (refund.value?.allowedActions?.reject ?? ['requested', 'negotiating'].includes(String(refund.value?.status || ''))))
  const canSellerContact = computed(() => !isBuyer.value && (refund.value?.allowedActions?.contact ?? ['requested', 'negotiating'].includes(String(refund.value?.status || ''))))
  const showSellerActions = computed(() => canSellerDecide.value || canSellerReject.value || canSellerContact.value
    || ['failed', 'unknown'].includes(String(refund.value?.status || '')))
  const refundSourceLabel = computed(() => ({ system: '系统超时保障', seller: '卖家主动退款', buyer: '买家售后申请' }[String(refund.value?.source || 'buyer')] || '退款处理'))
  const sellerResponseLabel = computed(() => sellerRejected.value
    ? '卖家拒绝理由'
    : '卖家说明')
  const contactActionLabel = computed(() => refund.value?.status === 'requested' ? '标记为协商中' : '补充协商记录')
  const buyerGuidance = computed(() => {
    if (refundState.value?.evidence?.expired || refund.value?.proofPending || refund.value?.needsMore || refund.value?.appealed) return null
    if (refund.value?.resumed || refund.value?.merchantBlocked || ['unknown','external_dispute'].includes(refund.value?.status || '')) return null
    const status = refund.value?.status
    if ((status === 'processing' && sellerInitiatedRefund.value) || (status === 'refunded' && refund.value?.source === 'seller')) return null
    const buyerFailedMessage = sellerInitiatedRefund.value && !sellerRefundEligibility.value?.canRefund
      ? '请联系卖家或平台核对这笔退款。' : '卖家可查看失败原因并重试，你可以私信卖家确认下一步。'
    const guidance: Record<string, { title: string; description: string; tone: string }> = {
      requested: { title: '申请已送达卖家', description: '请留意订单状态和 LINUX DO 私信，避免重复提交售后。', tone: 'warning' },
      negotiating: { title: '卖家正在与你协商', description: '及时补充问题细节和双方约定，并保留沟通记录。', tone: 'info' },
      processing: { title: '系统正在执行退款', description: '请等待 Credit 返回结果，期间无需重复操作。', tone: 'info' },
      refunded: { title: '退款已经完成', description: 'LDC 已按原订单退回，可在 Credit 中核对余额与记录。', tone: 'success' },
      failed: { title: '本次退款执行失败', description: buyerFailedMessage, tone: 'danger' },
      unknown: { title: '退款结果正在人工核对', description: '为避免重复退款，系统已停止自动重试，请等待卖家或平台确认。', tone: 'warning' },
      external_dispute: { title: '本站退款流程已结束', description: '请前往 Credit 核对争议状态、交易记录与积分余额；本站状态不代表积分已经退回。', tone: 'warning' }
    }
    return guidance[String(status || '')] || null
  })

  async function loadRefund(mode?: unknown) {
    const background = mode === true
    if (!orderNo.value) return null
    const currentRequestId = ++loadRequestId
    loadController?.abort('caller')
    loadController = new AbortController()
    if (!background) loading.value = true
    loadError.value = ''
    const result = await fetchOrderRefundRequest(orderNo.value, { signal: loadController.signal })
    if (currentRequestId !== loadRequestId || loadController.signal.aborted) return null
    if (result.success) {
      refundState.value = result.data
      if (result.data.displayStatus && (result.data.displayStatus !== options.order.value?.displayStatus || result.data.refundStatus !== options.order.value?.refundStatus)) options.onUpdated?.()
    }
    else loadError.value = getRefundErrorMessage(result, '加载退款状态失败，请稍后重试')
    loading.value = false
    return result
  }

  watch(refundState, (state) => {
    if (state?.displayStatus) orderStore.updateOrderPresentation(orderNo.value, {
      displayStatus: state.displayStatus,
      refundStatus: state.refundStatus,
      orderActions: state.orderActions
    })
  })

  function toggleForm() {
    if (!canApplyRefund.value) return
    formOpen.value = !formOpen.value
    errors.value = {}
  }

  function closeForm() {
    formOpen.value = false
    errors.value = {}
  }

  function validateField(field: 'reasonCode' | 'reasonDetail') {
    const nextErrors = validateRefundForm(form) as Record<'reasonCode' | 'reasonDetail', string>
    errors.value = { ...errors.value, [field]: nextErrors[field] }
    if (!nextErrors[field]) delete errors.value[field]
  }

  async function submitRefund() {
    errors.value = { ...validateRefundForm(form) }
    if (Object.keys(errors.value).length) {
      await nextTick()
      errorSummary.value?.focus()
      return
    }
    const confirmed = await dialog.confirm(
      `将为订单 ${orderNo.value} 申请全额退回 ${refundAmount.value.toFixed(2)} LDC。提交后请等待卖家处理。`,
      { title: '确认提交退款申请', confirmText: '提交退款申请', cancelText: '返回检查' }
    )
    if (!confirmed) return

    submitting.value = true
    const result = await createRefundRequest(orderNo.value, form)
    submitting.value = false
    if (!result.success) {
      toast.error(getRefundErrorMessage(result, '提交退款申请失败，请稍后重试'))
      return
    }
    refundState.value = result.data
    formOpen.value = false
    if (refundState.value?.refund?.status === 'external_dispute') {
      toast.warning('检测到订单已转 Credit 处理，请前往 Credit 核对实际结果')
    } else {
      toast.success('退款申请已提交')
    }
    options.onUpdated?.()
  }

  function openSellerAction(mode: string) {
    sellerActionMode.value = sellerActionMode.value === mode ? '' : mode
    sellerMessage.value = mode === 'contact' ? String(refund.value?.sellerResponse || '') : ''
    sellerActionError.value = ''
  }

  function closeSellerAction() {
    sellerActionMode.value = ''
    sellerMessage.value = ''
    sellerActionError.value = ''
  }

  function validateSellerActionField() {
    sellerActionError.value = sellerActionMode.value === 'reject'
      ? validateSellerRejectionReason(sellerMessage.value)
      : ''
    return !sellerActionError.value
  }

  async function applySellerResult(result: Awaited<ReturnType<typeof approveRefundRequest>>, successMessage: string) {
    if (!result.success) {
      const message = getRefundErrorMessage(result, '处理退款申请失败，请稍后重试')
      sellerActionError.value = message
      toast.error(message)
      await loadRefund()
      return false
    }
    refundState.value = result.data
    closeSellerAction()
    if (refundState.value?.refund?.status === 'external_dispute') {
      toast.warning('订单已转 Credit 处理，请核对原交易状态')
    } else if (refundState.value?.refund?.status === 'unknown') {
      toast.warning('退款结果待核对，系统已停止自动重试')
    } else if (refundState.value?.refund?.status === 'failed') {
      toast.error('退款未完成，请查看退款记录')
    } else if (refundState.value?.refund?.status === 'processing') {
      toast.info('退款已发起，请查看处理进度')
    } else {
      toast.success(successMessage)
    }
    options.onUpdated?.()
    if (!isBuyer.value) void notificationSummaryStore.refresh({ force: true })
    return true
  }

  async function submitSellerAction() {
    if (!sellerActionMode.value || sellerSubmitting.value) return
    if (!validateSellerActionField()) {
      await nextTick()
      sellerMessageInput.value?.focus()
      return
    }
    if (sellerActionMode.value === 'reject') {
      const confirmed = await dialog.confirm(
        '拒绝后，你填写的拒绝理由将展示给买家；买家也可前往 LINUX DO Credit 发起争议。',
        { title: '确认拒绝退款申请', confirmText: '确认拒绝', cancelText: '继续协商' }
      )
      if (!confirmed) return
    }

    const actionMode = sellerActionMode.value
    sellerSubmitting.value = true
    const result = actionMode === 'reject'
      ? await rejectRefundRequest(orderNo.value, sellerMessage.value)
      : await contactRefundBuyerRequest(orderNo.value, sellerMessage.value)
    sellerSubmitting.value = false
    await applySellerResult(result, actionMode === 'reject' ? '已拒绝退款申请' : '协商记录已更新')
  }

  async function approveRefund() {
    if (!canSellerDecide.value || sellerSubmitting.value) return
    const amount = Number(refund.value?.refundAmount || 0).toFixed(2)
    const retrying = refund.value?.status === 'failed'
    const confirmed = await dialog.confirm(
      `将通过 LINUX DO Credit 为订单 ${orderNo.value} 全额退回 ${amount} LDC。该操作成功后不可撤销，卡密、库存、优惠券和限购额度不会恢复。`,
      { title: retrying ? '确认重试退款' : '确认同意并退款', confirmText: retrying ? '确认重试' : '同意并退款', cancelText: '返回检查' }
    )
    if (!confirmed) return

    sellerSubmitting.value = true
    const result = await approveRefundRequest(orderNo.value)
    sellerSubmitting.value = false
    await applySellerResult(result, '退款已完成')
  }

  async function proactivelyRefund() {
    const mode = proactiveRefundMode.value
    if (!mode || !canProactivelyRefund.value || sellerSubmitting.value || confirmingSellerRefund) return
    const reference = orderNo.value
    const attempt = Number(refund.value?.attemptCount ?? 0)
    const amount = Number(refund.value?.refundAmount ?? refundAmount.value).toFixed(2)
    const reopened = mode === 'reopen'
    const content = [
      '订单 ' + reference,
      '实付 ' + amount + ' LDC 将通过 Credit 原路全额退回。退款成功后不可撤销。'
    ]
    if (reopened) content.push('原申请和拒绝理由会保留在售后记录中。')

    confirmingSellerRefund = true
    try {
      const confirmed = await dialog.confirmDanger(content.join('\n\n'), {
        title: reopened ? '确认改为同意退款' : mode === 'retry' ? '确认重试退款' : '确认主动退款',
        confirmText: '确认退款',
        cancelText: '取消',
        icon: 'shield-alert'
      })
      if (!confirmed || !mounted || orderNo.value !== reference || !canProactivelyRefund.value
        || proactiveRefundMode.value !== mode || Number(refund.value?.attemptCount ?? 0) !== attempt) return

      sellerSubmitting.value = true
      loadRequestId += 1
      loadController?.abort('caller')
      const result = await proactiveRefundRequest(reference, { mode, attempt })
      if (mounted && orderNo.value === reference) await applySellerResult(result, '退款已完成')
    } finally {
      confirmingSellerRefund = false
      sellerSubmitting.value = false
    }
  }

  function stop() {
    mounted = false
    clearInterval(refreshTimer)
    loadRequestId += 1
    loadController?.abort('caller')
    loadController = null
  }

  watch(orderNo, (next, previous) => {
    if (next && next !== previous) {
      refundState.value = null
      closeForm()
      closeSellerAction()
      void loadRefund()
    }
  })
  onMounted(() => {
    mounted = true
    void loadRefund()
    refreshTimer = setInterval(() => {
      if (document.hidden || autoRefreshPaused.value || loading.value || sellerSubmitting.value
        || submitting.value || formOpen.value || sellerActionMode.value) return
      const status = refund.value?.status
      const mayChange = status ? !['refunded', 'compensated'].includes(status)
        : canApplyRefund.value || canProactivelyRefund.value || sellerRefundEligibility.value?.canRefund === true
      if (mayChange || loadError.value) void loadRefund(true)
    }, 30000)
  })
  onUnmounted(stop)

  return {
    autoRefreshPaused, loading, loadError, refundState, refund, eligibility, formOpen, submitting, errors, errorSummary,
    sellerActionMode, sellerMessage, sellerActionError, sellerSubmitting, form, orderNo, isBuyer,
    sellerMessageInput, sellerResponseLabel, sellerInitiatedRefund, sellerRefundEligibility, sellerRefundDeadline, proactiveRefundMode,
    canApplyRefund, refundAvailabilityMessage, disputeGuideUrl, statusMeta, stages, refundAmount,
    counterpartyUsername, counterpartyMessageUrl, canSellerDecide, canSellerReject, canSellerContact, showSellerActions, contactActionLabel, refundSourceLabel,
    buyerGuidance, loadRefund, toggleForm, closeForm, validateField, submitRefund, openSellerAction,
    closeSellerAction, validateSellerActionField, submitSellerAction, approveRefund, proactivelyRefund, canProactivelyRefund, REFUND_REASON_OPTIONS, formatRefundDate,
    getRefundReasonLabel
  }
}
