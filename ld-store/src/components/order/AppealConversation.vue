<template>
  <section class="appeal" :class="{ 'seller-view': role === 'seller' }" aria-label="申诉会话">
    <header>
      <h4>申诉会话</h4>
      <button type="button" class="refresh" :disabled="sending" @click="emit('refresh')">
        <RefreshCw :size="14" aria-hidden="true" />刷新
      </button>
    </header>
    <p class="audience"><UsersRound :size="15" aria-hidden="true" />买家、卖家和平台都能看到这里的回复</p>
    <div v-if="messages.length > 3" class="history">
      <button class="older" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
        <ChevronUp :size="14" aria-hidden="true" />
        {{ expanded ? '收起早前回复' : `查看更早的 ${messages.length - 3} 条回复` }}
      </button>
    </div>
    <ol aria-live="polite">
      <li v-for="item in visibleMessages" :key="item.id" :class="[item.tone, { own: item.own }]">
        <div class="meta">
          <strong>
            <span class="identity"><component :is="item.icon" :size="14" aria-hidden="true" />{{ item.label }}</span>
            <bdi v-if="item.name">@{{ item.name }}</bdi>
            <span v-if="item.own" class="self">我</span>
          </strong>
          <time :title="item.time" :aria-label="item.time">{{ item.time.replace(/^\d{4}-(\d{2})-/, '$1/') }}</time>
        </div>
        <p>{{ item.message }}</p>
      </li>
    </ol>
    <form @submit.prevent="send">
      <textarea v-model="text" aria-label="回复申诉" :aria-describedby="privacyId" rows="2" maxlength="1000" :disabled="sending"
        :placeholder="role === 'seller' ? '向买家和平台回复…' : '向卖家和平台回复…'" />
      <div class="reply-actions">
        <span>{{ text.length }} / 1000</span>
        <button class="send" type="submit" :disabled="!text.trim() || sending || sentVersion === version">
          <Send :size="15" aria-hidden="true" />{{ sending ? '发送中…' : '发送回复' }}
        </button>
      </div>
    </form>
    <p :id="privacyId" class="privacy"><LockKeyhole :size="13" aria-hidden="true" />请勿发送密钥、卡密或个人隐私</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { ChevronUp, LockKeyhole, RefreshCw, Send, ShieldCheck, ShoppingBag, Store, UserRound, UsersRound } from '@lucide/vue'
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

const privacyId = useId()
const visibleMessages = computed(() => {
  const rows = expanded.value ? props.messages : props.messages.slice(-3)
  return rows.map(item => {
    const actor = item.actorType
    const party = actor === 'buyer' || actor === 'seller'
    return {
      id: String(item.id),
      message: item.message,
      own: party && actor === props.role,
      tone: party ? actor : actor === 'admin' ? 'platform' : 'other',
      icon: actor === 'buyer' ? ShoppingBag : actor === 'seller' ? Store : actor === 'admin' ? ShieldCheck : UserRound,
      label: getRefundActorLabel({ actorType: actor }),
      name: party ? String(item.actorName || '').trim().replace(/^@/, '') : '',
      time: formatRefundDate(item.createdAt)
    }
  })
})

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
.appeal {
  container-type: inline-size;
  min-width: 0;
  margin-bottom: 22px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-color);
  overflow-wrap: anywhere;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}
header, .reply-actions, .meta, strong, .identity, .history, .audience, .privacy, button {
  display: flex;
  align-items: center;
  gap: 6px;
}
header, .reply-actions { justify-content: space-between; }
h4 { font-size: 17px; margin: 0; }
button { background: none; color: inherit; border: 0; min-height: 34px; cursor: pointer; padding: 0 4px; border-radius: 8px; }
button:disabled { cursor: default; opacity: .55; }
button:focus-visible, form:focus-within { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
button:hover:enabled { background: var(--bg-secondary); }
svg { flex-shrink: 0; }
.audience, .privacy, .reply-actions, .refresh, time, .older, bdi { color: var(--text-secondary-semantic); font-size: 12px; }
.audience, .privacy { margin: 0; line-height: 1.6; }
.audience { font-size: 12.5px; margin-bottom: 8px; }
.refresh, bdi { font-size: 13px; }
.history { gap: 10px; }
.history::before, .history::after { content: ''; flex: 1; height: 1px; background: var(--border-light); }
.older { gap: 2px; }
.older[aria-expanded="true"] svg { transform: rotate(180deg); }
ol { display: grid; gap: 16px; list-style: none; padding: 0; margin: 10px 0 0; }
li { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; gap: 5px; }
.buyer { --accent: var(--appeal-buyer); --bubble: var(--appeal-buyer-surface); }
.seller { --accent: var(--appeal-seller); --bubble: var(--appeal-seller-surface); }
.platform { --accent: var(--appeal-platform); --bubble: var(--appeal-platform-surface); }
.own { align-items: flex-end; }
.meta, strong { max-width: 100%; flex-wrap: wrap; row-gap: 3px; line-height: 22px; }
.meta { column-gap: 10px; }
.own .meta { flex-direction: row-reverse; }
strong { font-size: 12.5px; font-weight: 600; color: var(--accent, var(--text-primary)); }
.identity { gap: 4px; white-space: nowrap; }
bdi { min-width: 0; font-weight: 500; }
.own bdi { color: var(--text-primary); font-weight: 600; }
.self::before { content: '·'; margin-right: 6px; }
time { white-space: nowrap; }
li p {
  max-width: 89%;
  box-sizing: border-box;
  margin: 0;
  padding: 10px 13px;
  background: var(--bubble, var(--bg-secondary));
  border-radius: 3px 13px 13px;
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 1.65;
}
.own p { border-radius: 13px 3px 13px 13px; }
form { margin-top: 16px; border: 1px solid var(--border-default-semantic); background: var(--bg-card); border-radius: 11px; }
textarea {
  display: block;
  width: 100%;
  min-height: 60px;
  max-height: 208px;
  field-sizing: content;
  box-sizing: border-box;
  padding: 10px 12px 5px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  line-height: 1.55;
  resize: vertical;
}
textarea:focus-visible { outline: none; }
textarea::placeholder { color: var(--text-secondary-semantic); }
.reply-actions { padding: 2px 8px 8px 12px; }
.send { background: var(--action-primary); color: var(--action-primary-text); padding: 0 13px; font-weight: 600; font-size: 13px; }
.send:hover:enabled { background: var(--action-primary-hover); }
.seller-view .send { background: var(--action-paper-primary); color: var(--palette-hex-ffffff); }
.seller-view .send:hover:enabled { background: var(--action-paper-primary-hover); }
.privacy { margin-top: 8px; }
[role="alert"] { color: var(--color-danger); font-size: 13px; }
@container (max-width: 415px) {
  h4 { font-size: 16px; }
  .audience { font-size: 12px; }
  .meta { column-gap: 6px; }
  li p { max-width: 90%; padding: 9px 11px; }
  textarea { font-size: 16px; }
  .send { font-size: 14px; }
}
@media (max-width: 767px), (pointer: coarse) {
  button { min-height: 44px; }
  textarea { font-size: 16px; }
}
</style>
