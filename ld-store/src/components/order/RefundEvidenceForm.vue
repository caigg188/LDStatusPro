<template>
  <section v-if="options.original || options.appeal || options.pending || status === 'compensated' || options.expired" class="proof" aria-label="人工核对">
    <div class="links">
      <button v-if="options.original" type="button" :aria-expanded="mode === 'proof'" @click="toggle('proof')">
        <Link2 :size="16" />{{ options.more ? '补充处理凭据' : '已在 Credit 处理？提交凭据' }}
      </button>
      <button v-if="options.appeal" type="button" :aria-expanded="mode === 'appeal'" @click="toggle('appeal')">我要申诉</button>
      <a v-else-if="status && !options.replyVersion" href="https://linux.do/u/jackyliii" target="_blank" rel="noopener noreferrer">联系平台</a>
      <router-link to="/docs/refunds#credit-proof">处理指南</router-link>
    </div>
    <form v-if="mode" @submit.prevent="send">
      <template v-if="mode === 'proof'">
        <div class="steps"><b>① 提交凭据</b><span>② 平台核对</span><span>③ 处理完成</span></div>
        <div v-if="options.transfer" class="choices" aria-label="凭据类型">
          <button type="button" :aria-pressed="transfer" @click="choose(true)">另行转积分</button>
          <button type="button" :aria-pressed="!transfer" @click="choose(false)">原路退款</button>
        </div>
        <strong v-else>原路退款凭据</strong>
        <p>{{ transfer ? '已过 7 天。先核实原交易未退款，双方同意后再转积分。' : '仅提交原交易退款成功的凭据，结果不明时请勿转账。' }}
          <a href="https://credit.linux.do/" target="_blank" rel="noopener noreferrer">去 Credit 核对 ↗</a>
        </p>
        <div class="summary"><span>买家 {{ buyer ? '@' + buyer : '请核对订单' }}</span><strong>{{ amount.toFixed(2) }} LDC</strong></div>
        <label>凭据图片链接
          <input v-model.trim="url" type="url" placeholder="https://" maxlength="1500" required autocomplete="off" @input="confirmed = false" />
        </label>
        <small>保留双方账号、金额和时间，遮盖密钥和无关信息。站内仅你和管理员可见。</small>
        <label class="verify"><input v-model="confirmed" type="checkbox" required />{{ transfer ? '双方已同意，我已全额转账且原交易未退款' : '已核实原交易全额退款成功' }}</label>
      </template>
      <label v-else>申诉说明
        <textarea v-model.trim="reason" rows="3" minlength="2" maxlength="500" required placeholder="说明需要核对的问题，请勿填写密钥或卡密"></textarea>
      </label>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="button" :disabled="busy" @click="mode = ''">收起</button>
        <button type="submit" :disabled="busy || disabled || (mode === 'proof' ? !confirmed || !url : reason.length < 2)">{{ busy ? '提交中…' : mode === 'proof' ? '提交凭据' : '提交申诉' }}</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Link2 } from '@lucide/vue'
import type { RefundEvidence } from '@/contracts/commerce'
import { submitRefundEvidence } from '@/services/shop/refundService'
import { getRefundErrorMessage } from '@/utils/refund'
import { useToast } from '@/composables/useToast'

const props = defineProps<{
  options: RefundEvidence; amount: number; buyer?: string; orderNo: string; status?: string; disabled: boolean
}>()
const emit = defineEmits<{ updated: [] }>()
const toast = useToast()
const mode = ref(props.options.original && (props.options.more || props.status === 'failed') ? 'proof' : '')
const transfer = ref(props.options.transfer)
const url = ref('')
const confirmed = ref(false)
const reason = ref('')
const busy = ref(false)
const error = ref('')
function choose(value: boolean) {
  if (busy.value || transfer.value === value) return
  transfer.value = value
  confirmed.value = false
  url.value = ''
  error.value = ''
}
function toggle(value: string) {
  if (busy.value) return
  error.value = ''
  mode.value = mode.value === value ? '' : value
}
async function send() {
  if (busy.value || props.disabled) return
  const proof = mode.value === 'proof'
  if (proof) {
    if (!confirmed.value) return
    try {
      const link = new URL(url.value)
      if (link.protocol !== 'https:' || link.username || link.password || link.port || !/\.[a-z]{2,}$/i.test(link.hostname)) throw new Error()
    } catch {
      error.value = '请填写可访问的 HTTPS 图片链接'
      return
    }
  }
  busy.value = true
  error.value = ''
  const version = props.options.version
  try {
    const result = await submitRefundEvidence(props.orderNo, proof
      ? { version, kind: transfer.value ? 'transfer' : 'original', url: url.value, confirmed: true }
      : { version, reason: reason.value })
    if (!result.success) {
      error.value = getRefundErrorMessage(result)
      if (result.status === 409) emit('updated')
      return
    }
    mode.value = ''
    toast.success(proof ? '凭据已提交，等待核对' : '申诉已提交')
    emit('updated')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.proof { border-top: 1px solid var(--border-light); margin-top: 18px; padding-top: 14px; font-size: 14px; line-height: 1.6; }
.links, .links button, .summary, .steps, .choices, .verify, .actions { display: flex; align-items: center; gap: 10px; }
.links, .summary, .steps { flex-wrap: wrap; justify-content: space-between; }
button { background: none; font: inherit; border: 0; cursor: pointer; min-height: 40px; padding: 0 5px; }
a, button { color: var(--action-paper-accent-strong); font-weight: 600; }
form { display: grid; gap: 12px; max-width: 580px; margin: 12px auto 0; }
small, p, .steps { color: var(--text-paper-secondary); margin: 0; }
.steps { font-size: 12px; gap: 4px; }
.steps b { color: var(--action-paper-accent-strong); }
.summary, .choices { padding: 12px; border-radius: 10px; background: var(--surface-paper-muted); border: 1px solid var(--border-light); overflow-wrap: anywhere; }
.choices { padding: 4px; }
.choices button, [type=submit] { flex: 1; border-radius: 8px; }
[aria-pressed=true], [type=submit] { color: var(--text-inverse); background: var(--action-paper-primary); }
:global(.dark .proof [aria-pressed=true]), :global(.dark .proof [type=submit]) { color: var(--text-paper-primary); }
button:disabled { cursor: default; opacity: .55; }
textarea, input[type=url] { display: block; width: 100%; font: inherit; border: 1px solid var(--border-light); border-radius: 8px; background: var(--surface-card); color: inherit; padding: 10px; margin-top: 6px; box-sizing: border-box; }
input[type=checkbox] { width: 16px; height: 16px; flex-shrink: 0; accent-color: var(--action-paper-accent-strong); }
[role=alert] { color: var(--status-danger); }
</style>
