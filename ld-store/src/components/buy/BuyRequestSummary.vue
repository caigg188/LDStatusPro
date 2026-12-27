<template>
  <section class="summary b-panel">
    <header>
      <BuyArt class="category-icon" :category="item.category || '其他'" :symbol="item.categoryIcon" />
      <div class="heading">
        <div class="facts">
          <span class="b-tag" :data-tone="buyTone(item)">求购{{ buyLabel(item) }}</span>
          <span>{{ item.category || '其他' }}</span>
        </div>
        <h1>{{ item.title }}</h1>
        <div class="facts meta">
          <span v-if="item.requesterPublicUsername"><CircleUserRound />{{ item.requesterPublicUsername }}</span>
          <span v-if="item.createdAt" :title="formatMessageTime(item.createdAt)">{{ formatRelativeTime(item.createdAt) }}发布</span>
          <span v-if="item.viewCount != null"><Eye />{{ item.viewCount }} 浏览</span>
        </div>
      </div>
      <div class="budget">
        <span>参考预算</span>
        <strong class="b-price">{{ item.budgetPrice }} <small>LDC</small></strong>
        <span class="deadline" :title="item.deadline ? formatMessageTime(item.deadline) : ''">
          <Clock3 />{{ remaining(item.deadline, now) }}
        </span>
      </div>
      <BuyArt class="letter" />
    </header>
    <p v-if="item.reviewReason" class="b-note" data-tone="notice">{{ buyLabel(item) }} · {{ item.reviewReason }}</p>
    <div v-show="expanded" class="requirements" id="buy-requirements">
      <article v-for="field in fields" :key="field.label">
        <span class="symbol" :class="field.tone"><component :is="field.icon" :size="19" /></span>
        <div>
          <h3>{{ field.label }}</h3>
          <p class="b-text">{{ field.text }}</p>
        </div>
      </article>
      <div class="rules">
        <ShieldCheck :size="17" />
        <span>买家可与多人洽谈，最终只选一位服务方。确认报价后通过 Credit 支付，士多不抽成。</span>
      </div>
    </div>
    <footer>
      <button v-if="session" class="fold" :aria-expanded="expanded" aria-controls="buy-requirements" @click="expanded = !expanded">
        {{ expanded ? '收起需求' : '查看需求' }}<ChevronDown :size="16"/>
      </button>
      <div class="actions">
        <slot />
        <button v-if="session" class="b-btn primary" @click="jump">
          <MessageCircle :size="17" />{{ buttonText }}
        </button>
      </div>
    </footer>
  </section>
</template>
<script setup>
import { computed, ref } from 'vue'
import { CircleUserRound, Eye, Clock3, BookOpenText, Package, ClipboardCheck, ChevronDown, MessageCircle, ShieldCheck } from '@lucide/vue'
import BuyArt from './BuyArt.vue'
import { buyLabel, buyTone, remaining } from './presentation'
import { formatMessageTime, formatRelativeTime } from '@/utils/format'

const props = defineProps({ item: { type: Object, required: true }, session: Object, compact: Boolean, now: Number })
const emit = defineEmits(['jump'])
const expanded = ref(!props.compact || !props.session)
const fields = computed(() => [
  { label: '需求说明', text: props.item.details, icon: BookOpenText, tone: 'details' },
  { label: '交付内容', text: props.item.deliverables, icon: Package, tone: 'delivery' },
  { label: '验收标准', text: props.item.acceptance, icon: ClipboardCheck, tone: 'acceptance' }
].filter(field => field.text))
const buttonText = computed(() => {
  if (props.session?.recovery?.until && props.session.recovery.until <= props.now) return '查看会话'
  if (props.session?.recovery?.state === 'incoming') return '处理恢复申请'
  if (props.session?.recovery?.state === 'available') return '查看恢复选项'
  return props.session?.canSendMessage ? '继续洽谈' : '查看会话'
})
function jump() {
  expanded.value = false
  emit('jump')
}
</script>
<style scoped>
.summary {
  isolation: isolate;
  padding: 0 28px;
}
header, .facts, .facts span, .deadline, .rules, footer, .actions, .fold {
  display: flex;
  align-items: center;
}
header {
  gap: 18px;
  padding: 25px 0;
}
.heading {
  flex: 1;
  min-width: 0;
}
.heading h1 {
  margin: 8px 0 10px;
  line-height: 1.4;
}
.category-icon {
  width: 54px;
  height: 54px;
}
.letter {
  width: 145px;
}
.facts, .rules, .budget {
  font-size: 13px;
  color: var(--muted);
}
.facts {
  gap: 6px 14px;
  flex-wrap: wrap;
}
.facts span, .deadline, .fold {
  gap: 6px;
}
.facts svg, .deadline svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}
.budget {
  padding-left: 26px;
  border-left: 1px solid var(--line);
}
.budget strong {
  display: block;
  font-size: 31px;
  margin: 3px 0;
}
.requirements, footer {
  border-top: 1px solid var(--line);
}
.requirements {
  padding: 23px 0 18px;
  display: grid;
  gap: 22px;
}
article {
  display: grid;
  grid-template-columns: auto minmax(0,1fr);
  gap: 14px;
}
.symbol {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--tint);
  color: var(--accent);
}
.delivery {
  background: var(--buy-notice-surface);
  color: var(--buy-notice);
}
.acceptance {
  background: var(--buy-skeleton-plane-wash);
  color: var(--ink);
}
article h3 {
  margin: 3px 0 6px;
  font-size: 17px;
}
article p {
  font-size: 15px;
  line-height: 1.9;
  max-width: 66em;
}
.rules {
  gap: 8px;
  align-items: flex-start;
}
.rules svg {
  flex: none;
  color: var(--accent);
  margin-top: 2px;
}
footer, .actions {
  flex-wrap: wrap;
  gap: 10px;
}
footer { padding: 14px 0; }
.actions { margin-left: auto; }
.fold {
  min-height: 44px;
  color: var(--accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.fold[aria-expanded="true"] svg { transform: rotate(180deg); }
.summary .primary { min-width: 162px; }
@media (max-width: 960px) {
  .letter { display: none; }
}
@media (max-width: 767px) {
  .summary { padding: 0 15px; }
  header {
    display: block;
    padding: 16px 0 0;
  }
  .category-icon {
    float: left;
    width: 32px;
    height: 32px;
    margin-right: 10px;
    border-radius: 10px;
  }
  .heading h1 {
    clear: both;
    margin: 10px 0 8px;
    font-size: 20px;
  }
  .facts { gap: 5px 10px; min-height: 32px; }
  .meta { min-height: 0; gap: 5px 8px; }
  .meta, .rules, .budget { font-size: 12px; }
  .meta span { gap: 4px; }
  .budget {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    align-items: baseline;
    padding: 9px 0;
    margin-top: 14px;
    border-top: 1px solid var(--line);
    border-left: 0;
  }
  .deadline { margin-left: auto; align-self: center; }
  .budget strong { font-size: 22px; }
  .requirements { gap: 16px; padding: 16px 0; }
  .symbol { width: 32px; height: 32px; border-radius: 10px; }
  article { gap: 10px; }
  article h3 { margin: 2px 0 4px; font-size: 15px; }
  article p { font-size: 14px; line-height: 1.8; }
  footer { padding: 9px 0; gap: 6px; }
  .fold { font-size: 13px; }
  .actions { flex: 1 1 auto; gap: 8px; justify-content: flex-end; }
  .actions :slotted(.b-btn), .actions .primary { flex: 1 0 auto; min-width: auto; }
}
</style>
