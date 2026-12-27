<template>
  <section class="support" aria-labelledby="support-list-title">
    <header class="support-head">
      <div>
        <h3 id="support-list-title">我的物品 <span>{{ support.items.length }}</span></h3>
        <p>近 7 天 · {{ observed ? '更新于 ' + observed + '（北京时间）' : '等待首次统计' }}</p>
      </div>
      <label v-if="support.items.length > 5" class="support-search">
        <Search :size="16" aria-hidden="true" />
        <input v-model.trim="query" type="search" placeholder="搜索物品" aria-label="按名称搜索物品" />
      </label>
    </header>
    <p v-if="!filtered.length" class="support-empty" role="status">
      {{ query ? '没有找到匹配的物品' : '物品发布后，可在这里查看参与情况' }}
    </p>
    <ul v-else class="support-list">
      <li v-for="item in filtered.slice(0, limit)" :key="item.productId">
        <div class="support-item">
          <div class="support-name">
            <strong>{{ item.name }}</strong>
            <span class="support-state" :class="{ active: ['new','tail'].includes(item.state) }">
              {{ states[item.state] || '等待统计' }}
            </span>
          </div>
          <p v-if="item.reach != null && item.observedAt">上架以来已触达 {{ format(item.reach) }} 个账号或会话</p>
          <p v-if="item.state === 'cooldown'">可检查物品介绍、定价与库存，暂停期间仍有正常推荐。</p>
        </div>
        <dl class="support-numbers">
          <div><dt>广场曝光</dt><dd>{{ format(item.exposures) }}</dd></div>
          <div class="support-share"><dt>其中扶持</dt><dd>{{ format(item.freeExposures) }}</dd></div>
          <div><dt>扶持点击</dt><dd>{{ format(item.clicks) }}</dd></div>
          <div><dt>归因支付</dt><dd>{{ format(item.payments) }}</dd></div>
        </dl>
        <SellerButton
          class="support-toggle"
          :variant="item.optedOut ? 'secondary' : 'ghost'"
          :aria-label="(item.optedOut ? '重新参加' : '退出扶持') + ' · ' + item.name"
          :disabled="disabled"
          @click="emit('toggle', item)"
        >{{ item.optedOut ? '重新参加' : '退出扶持' }}</SellerButton>
      </li>
    </ul>
    <SellerButton v-if="filtered.length > limit" block variant="ghost" @click="limit += 20">查看更多物品</SellerButton>
    <details>
      <summary>哪些物品会获得扶持？数据如何计算？</summary>
      <p v-if="support.newItems">新品从首次审核通过起算 7 天，优先安排首日触达不足的物品。编辑、补货、重新上架都不会重置时间。</p>
      <p v-if="support.tail">满 7 天、可售且近期曝光低于同类参考值的物品，有机会在相关访客的推荐中出现。没有销量也可参与。</p>
      <p>置顶和待支付预占优先。退出仅停止后续免费扶持，正常推荐和已购置顶不受影响。重新参加沿用原周期和已获得的曝光。</p>
      <p>卡片至少一半在前台连续可见 0.5 秒才记曝光。广场曝光按物品、访客、北京时间自然日去重，合并全部和分类页，剔除自览。扶持只统计当日首次新增的曝光。</p>
      <p>新品触达按账号或匿名会话跨天去重。支付统计来自扶持推荐且未退款的已支付订单。“—”表示尚无统计。平台不承诺排名、曝光次数或成交。</p>
    </details>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { Search } from '@lucide/vue'
import SellerButton from './SellerButton.vue'
const props = defineProps({ support: { type: Object, required: true }, disabled: Boolean })
const emit = defineEmits(['toggle'])
const query = ref('')
const limit = ref(20)
watch(query, () => { limit.value = 20 })
const states = {
  new: '新品扶持中', tail: '长尾扶持中', observing: '观察中', no_traffic: '暂缺匹配流量',
  sufficient: '近期曝光已足', reached: '已达当前触达目标', limit: '本期扶持已足', pinned: '已有置顶权益或预占',
  promotion: '已有推广', opted_out: '已退出', updating: '统计更新中', no_baseline: '同类数据不足',
  unlisted: '未上架或审核中', out_of_stock: '暂时缺货', restricted: '暂不可售', cooldown: '暂停扶持一周'
}
const filtered = computed(() => props.support.items.filter(item => item.name.toLowerCase().includes(query.value.toLowerCase())))
const observed = computed(() => {
  const last = props.support.items.reduce((time, item) => Math.max(time, Date.parse(item.observedAt) || 0), 0)
  return last ? new Date(last).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : ''
})
const format = value => value == null ? '—' : Number(value).toLocaleString('zh-CN')
</script>

<style scoped>
.support { min-width: 0; padding: 0 clamp(14px, 2vw, 24px); border: 1px solid var(--seller-border); border-radius: 14px; background: var(--seller-surface); }
.support-head, .support-name, .support-search { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.support-head { padding: 20px 0; justify-content: space-between; }
.support-head h3 { margin: 0; font-size: 17px; font-weight: 650; }
.support-head h3 span { font: 13px var(--font-mono); color: var(--seller-muted); }
.support p { margin: 5px 0 0; font-size: 13px; line-height: 1.7; color: var(--seller-muted); }
.support-search { gap: 8px; flex-wrap: nowrap; padding: 0 12px; border-radius: 8px; border: 1px solid var(--seller-border); }
.support-search input { min-width: 0; outline: none; border: 0; height: 42px; font-size: 14px; background: transparent; color: inherit; }
.support-search:focus-within, summary:focus-visible { outline: 2px solid var(--seller-jade); outline-offset: 2px; }
.support-list { padding: 0; margin: 0; list-style: none; }
.support-list li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 41%) auto; gap: 16px; align-items: center; padding: 18px 0; border-top: 1px solid var(--seller-border); }
.support-name strong { overflow-wrap: anywhere; font-size: 15px; line-height: 1.5; }
.support-state { font-size: 12px; line-height: 1.8; color: var(--seller-muted); background: var(--seller-surface-soft); border-radius: 5px; padding: 1px 7px; }
.support-state.active { color: var(--seller-jade-strong); background: var(--seller-jade-soft); }
.support-numbers { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); margin: 0; text-align: center; }
.support-numbers dt { font-size: 12px; color: var(--seller-muted); }
.support-numbers dd { font: 600 16px/1.4 var(--font-mono); margin: 5px 0 0; overflow-wrap: anywhere; }
.support-numbers .support-share { border-inline-start: 2px solid var(--seller-jade); color: var(--seller-jade-strong); }
.support-empty { padding: 20px 0 32px; }
.support details { border-top: 1px solid var(--seller-border); padding: 6px 0 12px; }
.support summary { font-size: 13px; font-weight: 600; color: var(--seller-jade-strong); padding: 12px 0; cursor: pointer; }
@media (max-width: 1050px) {
  .support-list li { grid-template-columns: minmax(0, 1fr) auto; gap: 12px; }
  .support-numbers { grid-row: 2; grid-column: 1 / -1; padding-block: 10px; background: var(--seller-surface-muted); border-radius: 8px; }
  .support-name { gap: 5px; }
  .support-toggle { padding-inline: 8px; }
}
@media (max-width: 520px) {
  .support-search { width: 100%; }
  .support-search input { flex: 1; }
  .support-numbers dd { font-size: 14px; }
}
</style>
