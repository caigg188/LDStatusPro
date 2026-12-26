<template>
  <section v-if="canNegotiate(request, session) && (quote || editing || mayQuote)" class="b-panel b-stack quote" aria-label="报价">
    <form v-if="editing" @submit.prevent="submit" class="b-stack">
      <div class="b-row spread">
        <h3>{{ provider ? '提出报价' : '向服务方还价' }}</h3>
        <button type="button" class="b-btn" @click="editing = false">取消</button>
      </div>
      <div class="b-row">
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
      <p v-if="draft.expectedVersion !== (quote?.version || null)" role="alert">
        对方已更新报价，请取消并核对最新版本。
      </p>
      <button class="b-btn primary" :disabled="busy || draft.expectedVersion !== (quote?.version || null)">
        发送{{ provider ? '报价' : '还价' }}
      </button>
    </form>
    <template v-else>
      <template v-if="quote">
        <div class="b-row spread">
          <b>{{ quote.role === 'provider' ? '最新报价' : '买家还价' }}</b
          ><span class="b-tag">{{
            expired ? '已过期' : quote.role === session.role ? '等待对方确认' : '待我确认'
          }}</span>
        </div>
        <div class="b-row">
          <strong class="b-price">{{ quote.cents / 100 }} <small>LDC</small></strong
          ><del v-if="quote.previousCents && quote.previousCents !== quote.cents" class="b-muted">{{ quote.previousCents / 100 }} LDC</del>
        </div>
        <div class="term"><span>交付周期</span>付款后 {{ quote.days }} 天</div>
        <div class="term">
          <span>服务范围</span><b class="b-text">{{ quote.scope }}</b>
        </div>
        <div class="term">
          <span>验收标准</span><b class="b-text">{{ quote.acceptance }}</b>
        </div>
        <small class="b-muted">报价有效至 {{ new Date(quote.expiresAt).toLocaleString() }}</small>
      </template>
      <p v-else>沟通清楚后，发一份包含报价、工期和验收标准的方案。</p>
      <div v-if="mayQuote" class="b-row">
        <button class="b-btn" @click="edit">{{ provider ? (quote ? '调整报价' : '我要报价') : '还价' }}</button>
        <button
          v-if="!expired && quote && quote.role !== session.role"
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
import { canNegotiate } from './presentation'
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
const expired = computed(() => quote.value && quote.value.expiresAt <= now.value)
const mayQuote = computed(
  () =>
    props.session.canSendMessage &&
    !props.request.reserved &&
    (!props.request.deadline || props.request.deadline > now.value) &&
    (provider.value || quote.value)
)
function edit() {
  const q = quote.value
  draft.value = {
    expectedVersion: q?.version || null,
    amount: q ? q.cents / 100 : props.request.budgetPrice,
    days: q?.days || 3,
    scope: q?.scope || props.request.deliverables || '',
    acceptance: q?.acceptance || props.request.acceptance || ''
  }
  editing.value = true
}
function confirm() {
  if (provider.value) {
    edit()
    submit()
  } else emit('order', quote.value)
}
async function submit() {
  if (busy.value) return
  busy.value = true
  try {
    const res = await submitBuyOffer(String(props.session.id), { ...draft.value })
    if (!res.success) toast.error(res.error || '请刷新后核对报价')
    else editing.value = false
    emit('sync')
  } finally {
    busy.value = false
  }
}
</script>
<style scoped>
.quote {
  max-width: 510px;
  padding: 18px;
  gap: 10px;
}
.term {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 16px;
  text-align: right;
  font-size: 13px;
}
.term span {
  white-space: nowrap;
  color: var(--muted);
}
.term b {
  font-weight: 500;
}
.quote .b-btn,
.quote label {
  flex: 1;
}
</style>
