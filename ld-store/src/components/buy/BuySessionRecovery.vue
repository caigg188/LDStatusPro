<template>
  <div class="recovery" :data-state="state" role="status">
    <div>
      <strong>{{ heading }}</strong>
      <p v-if="hint" class="b-muted">{{ hint }}</p>
    </div>
    <div v-if="state === 'incoming'" class="decision">
      <button type="button" class="b-btn" :disabled="busy" @click="emit('act', 'decline')">拒绝</button>
      <button type="button" class="b-btn primary" :disabled="busy" @click="emit('act', 'accept')">同意恢复</button>
    </div>
    <button v-else-if="state === 'available'" type="button" class="b-btn light" :disabled="busy" @click="emit('act', 'request')">
      <RotateCcw :size="16" />申请恢复洽谈
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { formatStandardDateTime } from '@/utils/format'

const props = defineProps({ session: { type: Object, required: true }, now: Number, busy: Boolean })
const emit = defineEmits(['act'])
const state = computed(() => {
  const r = props.session.recovery
  if (r?.until && r.until <= props.now) return 'elapsed'
  return r?.state || (['closed', 'cancelled'].includes(props.session.status) ? 'closed' : 'paused')
})
const heading = computed(() => ({
  available: '洽谈已结束',
  incoming: '对方想恢复洽谈',
  pending: '已申请恢复，等待对方确认',
  declined: '恢复申请已被拒绝',
  expired: '恢复申请已失效',
  cooldown: '暂时无法申请恢复',
  elapsed: '恢复状态已变化',
  closed: '洽谈已结束',
  paused: '当前无法发送消息'
})[state.value])
const hint = computed(() => {
  const until = formatStandardDateTime(props.session.recovery?.until)
  switch (state.value) {
    case 'available': return '每人只能申请一次，双方同意后再重新报价。'
    case 'incoming': return '请在 ' + until + ' 前决定。恢复后需重新报价，拒绝后对方不能再次申请。'
    case 'pending': return '申请在 ' + until + ' 失效，无需重复发送。'
    case 'cooldown': return until + ' 后可再次申请，届时求购需仍在开放中。'
    case 'declined':
    case 'expired': return '本轮不能重复申请。聊天记录已保留。'
    case 'elapsed': return '请刷新会话查看最新状态。'
    default: return '可以继续查阅历史消息。'
  }
})
</script>

<style scoped>
.recovery, .decision {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.recovery {
  padding-block: 4px;
  justify-content: space-between;
}
.recovery > div:first-child {
  flex: 1 1 250px;
}
.recovery strong { font-size: 15px; }
.recovery[data-state='incoming'] strong { color: var(--accent); }
.recovery p { margin-top: 3px; font-size: 13px; }
@media (max-width: 600px) {
  .decision, .recovery .b-btn { flex: 1 0 auto; }
  .decision { width: 100%; }
}
</style>
