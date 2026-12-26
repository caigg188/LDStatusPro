<template>
  <section class="appeal" aria-label="申诉会话">
    <header>
      <h4>申诉会话</h4>
      <button type="button" class="refresh" :disabled="sending" @click="emit('refresh')">
        <RefreshCw :size="14" aria-hidden="true" />刷新
      </button>
    </header>
    <p class="audience"><Users :size="15" aria-hidden="true" />买家、卖家和平台都能看到这里的回复</p>
    <button v-if="messages.length > 3 && !expanded" class="older" type="button" @click="expanded = true">
      查看更早的 {{ messages.length - 3 }} 条回复
    </button>
    <ol aria-live="polite">
      <li v-for="item in expanded ? messages : messages.slice(-3)" :key="String(item.id)"
        :class="{ own: role === item.actorType, platform: item.actorType === 'admin' }">
        <div><strong>{{ getRefundActorLabel(item) }}{{ role === item.actorType ? '（我）' : '' }}</strong>
          <time>{{ formatRefundDate(item.createdAt) }}</time>
        </div>
        <p>{{ item.message }}</p>
      </li>
    </ol>
    <form @submit.prevent="send">
      <textarea v-model="text" aria-label="回复申诉" rows="3" maxlength="1000" :disabled="sending"
        placeholder="向平台和交易对方说明情况，请勿填写密钥、卡密或个人隐私" />
      <div class="actions">
        <span>{{ text.length }} / 1000</span>
        <button class="send" type="submit" :disabled="!text.trim() || sending || sentVersion === version">
          <Send :size="15" aria-hidden="true" />{{ sending ? '发送中…' : '发送回复' }}
        </button>
      </div>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { RefreshCw, Send, Users } from '@lucide/vue'
import { replyToRefundAppeal } from '@/services/shop/refundService'
import { formatRefundDate, getRefundActorLabel, getRefundErrorMessage } from '@/utils/refund'
import { useToast } from '@/composables/useToast'

const props = defineProps<{
  orderNo: string
  role: string
  version: string
  messages: Record<string, unknown>[]
}>()
const emit = defineEmits<{ refresh: [] }>()
const toast = useToast()
const expanded = ref(false), sending = ref(false)
const text = ref(''), error = ref(''), sentVersion = ref('')

async function send() {
  const message = text.value.trim()
  const version = props.version
  if (!message || sending.value || sentVersion.value === version) return
  sending.value = true
  error.value = ''
  try {
    const result = await replyToRefundAppeal(props.orderNo, version, message)
    if (result.success) {
      sentVersion.value = version
      text.value = ''
      toast.success('已回复平台和交易对方')
    } else {
      error.value = result.status === 409 ? '会话有更新，核对新消息后再发送。' : getRefundErrorMessage(result, '发送结果未确认，请先刷新会话')
    }
    emit('refresh')
  } finally {
    sending.value = false
  }
}
</script>

<style scoped>
.appeal { margin-bottom: 22px; padding-bottom: 20px; border-bottom: 1px solid var(--border-color); overflow-wrap: anywhere; }
header, .actions, li div { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 5px; }
h4 { font-size: 16px; margin: 0; }
button, .audience { display: inline-flex; align-items: center; gap: 6px; }
button { background: none; color: inherit; border: 0; min-height: 36px; cursor: pointer; padding: 0 4px; }
.audience, .actions, .refresh, time { font-size: 12px; color: var(--text-secondary); }
.audience { margin: 0 0 12px; }
.audience svg { flex-shrink: 0; }
ol { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
li { min-width: 0; margin-right: 7%; font-size: 13px; }
li.own { margin: 0 0 0 7%; }
li p { margin: 5px 0 0; white-space: pre-wrap; font-size: 14px; line-height: 1.65; padding: 10px 13px; border-radius: 4px 12px 12px; background: var(--bg-secondary); }
li.platform p { background: color-mix(in srgb, var(--color-info) 9%, var(--bg-card)); }
li.own p { background: color-mix(in srgb, var(--action-primary) 13%, var(--bg-card)); border-radius: 12px 4px 12px 12px; }
form { margin-top: 14px; }
textarea { display: block; width: 100%; min-height: 86px; box-sizing: border-box; border-radius: 10px; padding: 11px; font: inherit; font-size: 15px; line-height: 1.5; color: inherit; border: 1px solid var(--border-color); background: var(--bg-card); resize: vertical; }
textarea:focus-visible, button:focus-visible { outline: 2px solid var(--action-primary); outline-offset: 2px; }
.actions { margin-top: 8px; }
.send { border-radius: 10px; background: var(--action-primary); color: var(--action-primary-text); padding: 0 14px; min-height: 40px; font-weight: 600; font-size: 14px; }
button:disabled { cursor: default; opacity: .55; }
[role="alert"] { color: var(--color-danger); font-size: 13px; }
@media (max-width: 600px) { textarea { font-size: 16px; } }
</style>
