<template>
  <section
    v-if="canNegotiate(request, session) && (quote || editing || mayQuote)"
    class="b-panel b-stack quote"
    aria-label="报价"
  >
    <form v-if="editing" @submit.prevent="submit" class="b-stack">
      <div class="b-row spread">
        <h3>{{ provider ? '提出报价' : '向服务方还价' }}</h3>
        <button type="button" class="b-btn" :disabled="busy" @click="editing = false">取消</button>
      </div>
      <div class="numbers">
        <label
          >成交价（LDC）<input
            v-model.number="draft.amount"
            required
            type="number"
            min="0.01"
            max="99999.99"
            step="0.01"
            inputmode="decimal"
        /></label>
        <label>交付天数<input v-model.number="draft.days" type="number" required min="1" max="90" /></label>
      </div>
      <label
        >服务范围<textarea v-model.trim="draft.scope" required minlength="4" maxlength="500" rows="2" />
      </label>
      <label
        >验收标准<textarea v-model.trim="draft.acceptance" required minlength="4" maxlength="500" rows="2" />
      </label>
      <p v-if="stale" role="alert" class="b-note" data-tone="notice">
        对方已更新报价，请取消并核对最新版本。
      </p>
      <p v-else-if="!mayQuote" role="alert" class="b-note" data-tone="notice">
        当前无法报价，请核对求购状态。
      </p>
      <p v-else-if="warning" role="alert" class="b-note" data-tone="danger">{{ warning }}</p>
      <button class="b-btn primary" :disabled="!canSubmit">发送{{ provider ? '报价' : '还价' }}</button>
    </form>
    <template v-else>
      <template v-if="quote">
        <div class="b-row spread">
          <b>{{ quote.role === 'provider' ? '最新报价' : '买家还价' }}</b
          ><span
            class="b-tag"
            :data-tone="expired ? 'neutral' : quote.role === session.role ? 'positive' : 'notice'"
            >{{ expired ? '已过期' : quote.role === session.role ? '等待对方确认' : '待我确认' }}</span
          >
        </div>
        <div class="b-row">
          <strong class="b-price">{{ quote.cents / 100 }} <small>LDC</small></strong
          ><del v-if="quote.previousCents && quote.previousCents !== quote.cents" class="b-muted"
            >{{ quote.previousCents / 100 }} LDC</del
          >
        </div>
        <div class="term"><span>交付周期</span>付款后 {{ quote.days }} 天</div>
        <button
          v-if="longTerms"
          type="button"
          class="b-btn light terms-toggle"
          :aria-expanded="!folded"
          @click="expandedVersion = folded ? quote.version : null"
        >{{ folded ? '展开' : '收起' }}服务范围和验收标准</button>
        <template v-if="!folded">
          <div class="term" :class="{ long: longTerms }">
            <span>服务范围</span><b class="b-text">{{ quote.scope }}</b>
          </div>
          <div class="term" :class="{ long: longTerms }">
            <span>验收标准</span><b class="b-text">{{ quote.acceptance }}</b>
          </div>
        </template>
        <small class="b-muted">报价有效至 {{ new Date(quote.expiresAt).toLocaleString() }}</small>
      </template>
      <p v-else>沟通清楚后，发一份包含报价、工期和验收标准的方案。</p>
      <div v-if="mayQuote" class="b-row">
        <button class="b-btn light" :disabled="busy || saving" @click="edit">
          {{ provider ? (quote ? '调整报价' : '我要报价') : '还价' }}
        </button>
        <button
          v-if="!expired && quote && quote.role !== session.role && !(provider && folded)"
          :disabled="busy || saving"
          class="b-btn primary"
          @click="confirm"
        >
          {{ provider ? '同意并重新报价' : '确认并下单' }}
        </button>
      </div>
    </template>
  </section>
</template>
<script setup>
import { computed, ref, onUnmounted } from 'vue'
import { canNegotiate, chatWarning } from './presentation'
import { submitBuyOffer } from '@/services/shop/buyRequestService'
import { useToast } from '@/composables/useToast'
const props = defineProps({
  session: { type: Object, required: true },
  request: { type: Object, required: true },
  saving: Boolean
})
const emit = defineEmits(['order', 'sync'])
const toast = useToast()
const editing = ref(false),
  draft = ref({}),
  busy = ref(false),
  now = ref(Date.now())
const timer = setInterval(() => {
  now.value = Date.now()
}, 15000)
onUnmounted(() => clearInterval(timer))
const provider = computed(() => props.session.role === 'provider')
const quote = computed(() => props.session.offer)
const expandedVersion = ref(null)
const longTerms = computed(() => {
  if (!quote.value) return false
  const text = [quote.value.scope, quote.value.acceptance].join('\n')
  return text.length > 64 || text.split('\n').length > 4
})
const folded = computed(() => longTerms.value && expandedVersion.value !== quote.value.version)
const expired = computed(() => quote.value && quote.value.expiresAt <= now.value)
const mayQuote = computed(
  () =>
    props.session.canSendMessage &&
    !props.request.reserved &&
    (!props.request.deadline || props.request.deadline > now.value) &&
    (provider.value || quote.value)
)
const stale = computed(() => draft.value.expectedVersion !== (quote.value?.version || null) ||
  draft.value.roundVersion !== (props.session.roundVersion || undefined))
const warning = computed(() => {
  const { amount, days, scope = '', acceptance = '' } = draft.value
  if (!(amount >= 0.01 && amount <= 99999.99) || !/^\d+(?:\.\d{1,2})?$/.test(String(amount)))
    return '请填写 0.01 到 99999.99 LDC 的成交价，最多两位小数'
  if (!Number.isInteger(days) || days < 1 || days > 90) return '交付天数须为 1 到 90 之间的整数'
  if (scope.trim().length < 4 || acceptance.trim().length < 4) return '服务范围和验收标准各至少填写 4 个字'
  return chatWarning(scope) || chatWarning(acceptance)
})
const canSubmit = computed(
  () => !busy.value && !props.saving && mayQuote.value && !stale.value && !warning.value
)
function edit() {
  const q = quote.value
  draft.value = {
    expectedVersion: q?.version || null,
    roundVersion: props.session.roundVersion || undefined,
    amount: q ? q.cents / 100 : props.request.budgetPrice,
    days: q?.days || 3,
    scope: q?.scope || props.request.deliverables || '',
    acceptance: q?.acceptance || props.request.acceptance || ''
  }
  editing.value = true
}
function confirm() {
  now.value = Date.now()
  if (
    busy.value ||
    props.saving ||
    !mayQuote.value ||
    expired.value ||
    !quote.value ||
    quote.value.role === props.session.role
  )
    return
  if (provider.value) {
    // A matching counteroffer is sent immediately, so expose the terms first.
    if (folded.value) return
    edit()
    submit()
  } else emit('order', quote.value)
}
async function submit() {
  now.value = Date.now()
  if (!canSubmit.value) return
  busy.value = true
  try {
    const res = await submitBuyOffer(String(props.session.id), { ...draft.value })
    if (!res.success) toast.error(res.error || '请刷新后核对报价')
    else editing.value = false
    emit('sync')
  } catch {
    toast.error('暂时无法确认结果，请核对最新报价')
    emit('sync')
  } finally {
    busy.value = false
  }
}
</script>
<style scoped>
.b-panel.quote {
  width: min(100%, 510px);
  border-color: var(--buy-edge);
  padding: 18px;
  gap: 10px;
}
.numbers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.quote .b-row > b {
  color: var(--buy-heading);
  font-size: 16px;
}
.quote form .b-row .b-btn {
  flex: none;
}
.term {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 16px;
  text-align: right;
  font-size: 13px;
}
.term.long {
  flex-direction: column;
  text-align: start;
  gap: 4px;
}
.quote .b-btn.terms-toggle {
  flex: none;
  white-space: normal;
}
.term span {
  white-space: nowrap;
  color: var(--muted);
}
.term b {
  font-weight: 500;
  min-width: 0;
}
.quote .b-btn,
.quote label {
  flex: 1;
}
@media (max-width: 767px) {
  .b-panel.quote {
    padding: 12px;
    gap: 8px;
  }
  .quote .b-btn {
    padding-inline: 8px;
  }
  .term {
    gap: 12px;
  }
}
</style>
