<template>
  <div class="buy-flow b-stack">
    <div class="b-panel b-stack">
      <div class="b-row spread">
        <h1>{{ order.agreement.title }}</h1>
        <span class="b-tag">{{ buyLabel(order) }}</span>
      </div>
      <div class="b-muted">求购订单 {{ order.orderNo }} · {{ buyer ? '我是买家' : '我是服务方' }}</div>
      <ol>
        <li
          v-for="(name, i) in ['选定', '支付', '履约', '验收', '完成']"
          :key="name"
          :class="{ passed: i <= step }"
        >
          {{ name }}
        </li>
      </ol>
    </div>
    <div class="b-cols">
      <section class="b-panel b-stack">
        <h2>交付与验收</h2>
        <p v-if="order.delivery" class="b-note b-text">
          {{ order.delivery }}<br /><small>{{ date(order.deliveredAt) }}</small>
        </p>
        <p v-else-if="order.status === 'paid'">
          约定交付时间为 {{ date(order.paidAt + order.agreement.days * 86400000) }}
        </p>
        <p v-else-if="order.receiptPending || order.paymentOverdue" role="status">
          支付结果待核实，请勿重复付款。可刷新状态或联系平台核账。
        </p>
        <p v-else-if="order.paymentBlocked" role="status">这条求购还有其他在途订单，当前支付已暂停。</p>
        <p v-else-if="order.status === 'pending'">
          {{
            buyer
              ? '请在 ' + date(order.payExpiredAt) + ' 前完成支付。已扣款请先刷新状态，切勿重复付款。'
              : '请等待买家付款后再开始服务。'
          }}
        </p>
        <p v-if="order.refundReason" class="b-note">退款原因 · {{ order.refundReason }}</p>
        <p v-if="order.decisionNote" class="b-note">处理说明 · {{ order.decisionNote }}</p>
        <p v-if="order.reversalStatus" role="status">
          原路退款 · {{ buyLabel(order) }}。如金额状态存疑，请联系平台核账。
        </p>
        <p v-if="order.serviceStage === 'refund_requested' && buyer">等待服务方或管理员处理，退款期间暂停验收。</p>
        <form v-if="action" @submit.prevent="submit" class="b-stack">
          <label
            >{{ actions[action]
            }}<textarea
              v-if="action !== 'accept'"
              v-model.trim="note"
              required
              minlength="4"
              maxlength="500"
              rows="4"
              placeholder="请在站内填写详细说明，不要发送外部联系方式"
            />
          </label>
          <p v-if="['refund', 'agree'].includes(action)">退款按原支付金额 {{ order.amount }} LDC 全额处理。</p>
          <p v-if="action === 'accept'">请确认服务符合约定。验收后订单完成，站内退款申请入口将关闭。</p>
          <div class="b-row">
            <button class="b-btn primary" :disabled="busy">确认{{ actions[action] }}</button
            ><button class="b-btn" type="button" @click="action = ''">返回</button>
          </div>
        </form>
        <div v-else class="b-row">
          <button
            v-for="(name, key, i) in actions"
            :key="key"
            :class="['b-btn', { primary: i === 0 }]"
            @click="begin(key)"
          >
            {{ name }}
          </button>
          <button v-if="canPay && !order.paymentOverdue && !order.receiptPending && !order.paymentBlocked" class="b-btn primary" :disabled="paying" @click="emit('pay')">
            支付 {{ order.amount }} LDC
          </button>
          <button
            v-if="order.status === 'pending'"
            class="b-btn"
            :disabled="refreshing || maintenance"
            @click="emit('refresh')"
          >
            刷新支付状态
          </button>
          <button v-else class="b-btn" @click="emit('reload')">更新进度</button>
          <button class="b-btn" @click="emit('chat')">站内洽谈记录</button>
        </div>
        <small v-if="maintenance" role="status">Credit 正在维护，支付与补查暂停</small>
      </section>
      <aside class="b-panel b-stack">
        <h3>成交约定</h3>
        <strong class="b-price">{{ order.amount }} <small>LDC</small></strong>
        <div>对方 · {{ order.counterpartyUsername }}</div>
        <div>交付周期 · 付款后 {{ order.agreement.days }} 天</div>
        <div>
          <b>服务范围</b>
          <p class="b-text">{{ order.agreement.scope }}</p>
        </div>
        <div>
          <b>验收标准</b>
          <p class="b-text">{{ order.agreement.acceptance }}</p>
        </div>
        <small class="b-muted">通过 Credit 直接支付给服务方，士多不抽成。请保留站内交付与沟通记录。</small>
      </aside>
    </div>
  </div>
</template>
<script setup>
import { ref, computed } from 'vue'
import { buyLabel } from './presentation'
import './buy.css'
import { useToast } from '@/composables/useToast'
import { changeBuyService } from '@/services/shop/buyRequestService'
import { formatStandardDateTime as date } from '@/utils/format'
const props = defineProps({
  order: { type: Object, required: true },
  canPay: Boolean,
  paying: Boolean,
  refreshing: Boolean,
  maintenance: Boolean
})
const emit = defineEmits(['pay', 'refresh', 'reload', 'chat'])
const toast = useToast(),
  busy = ref(false),
  action = ref(''),
  note = ref('')
const buyer = computed(() => props.order.myRole === 'requester')
const step = computed(() =>
  props.order.status === 'completed' ? 4 : props.order.deliveredAt ? 3 : props.order.paidAt ? 2 : 0
)
const actions = computed(() => {
  const { serviceStage: stage, status, reversalStatus } = props.order
  if (status !== 'paid' || reversalStatus) return {}
  if (buyer.value) {
    if (stage === 'delivered') return { accept: '验收完成', revise: '请求修改', refund: '申请退款' }
    return ['revision', 'working'].includes(stage) ? { refund: '申请退款' } : {}
  }
  if (stage === 'refund_requested') return { agree: '同意退款', dispute: '请平台介入' }
  return ['revision', 'working'].includes(stage) ? { deliver: '提交交付' } : {}
})
function begin(key) {
  action.value = key
  note.value = ''
}
async function submit() {
  if (busy.value || !Object.hasOwn(actions.value, action.value)) return
  busy.value = true
  try {
    const res = await changeBuyService(props.order.orderNo, action.value, props.order.revision, note.value)
    if (!res.success) {
      toast.error(res.error || '订单状态有变化，请刷新')
      return
    }
    action.value = ''
    emit('reload')
  } catch {
    toast.error('暂时无法确认操作结果，请刷新核对进度')
  } finally {
    busy.value = false
  }
}
</script>
<style scoped>
ol {
  display: flex;
  padding: 0;
  list-style: none;
  margin: 0;
  gap: 6px;
}
li {
  flex: 1;
  text-align: center;
  color: var(--muted);
  border-top: 4px solid var(--line);
  padding-top: 8px;
}
li.passed {
  color: var(--ink);
  border-color: var(--accent);
  font-weight: 600;
}
</style>
