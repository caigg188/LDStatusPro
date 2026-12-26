<script setup>
import '@/components/report/report-skeleton.css';
import { ArrowLeft, Check, ChevronDown, CircleMinus, Clock, Layers, MessageSquare, Package, Pencil } from '@lucide/vue';
import { formatDate } from '@/utils/format';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useUserStore } from '@/stores/user';
import { useRoute } from 'vue-router';
import { reportDetail, reportStates, reportDecisions } from '@/services/shop/reportService';
import ReportFollowup from '@/components/report/ReportFollowup.vue';
const session = useUserStore();
const route = useRoute(),
  detail = ref(null),
  loading = ref(false),
  error = ref('');
const expanded = ref(false);
const report = computed(() => detail.value?.report);
const closed = computed(() => ['resolved', 'rejected'].includes(report.value?.status));
const actions = { offline: '商品已下架', delete: '商品已删除', hide_comment: '评论已隐藏' };
let generation = 0;
async function load() {
  const current = ++generation;
  loading.value = true;
  error.value = '';
  try {
    const result = await reportDetail(
      String(route.params.type || 'product'),
      String(route.params.id)
    );
    if (current !== generation) return;
    if (!result.success) {
      detail.value = null;
      error.value = result.error;
      return;
    }
    detail.value = result.data;
  } finally {
    if (current === generation) loading.value = false;
  }
}
function date(value) {
  return formatDate(value, 'YYYY.MM.DD HH:mm') || '未记录';
}
watch(
  () => [route.fullPath, session.sessionKey],
  () => {
    detail.value = null;
    expanded.value = false;
    load();
  },
  { immediate: true }
);
onBeforeUnmount(() => generation++);
</script>
<template>
  <main class="report-detail page-container">
    <router-link class="back-btn" aria-label="返回我的举报" :to="{ path: '/user/reports', query: route.query }">
      <ArrowLeft :size="16" aria-hidden="true" /><span>返回</span>
    </router-link>
    <p v-if="loading" class="sr-only" role="status">正在加载记录…</p>
    <p v-else-if="error" class="notice" role="alert">{{ error }} <button @click="load">重试</button></p>
    <article v-if="loading || detail" class="file" :aria-busy="loading">
      <header class="file-head">
        <p v-if="loading" class="kind" aria-hidden="true"><span class="report-placeholder"></span></p>
        <p v-else class="kind"><component :is="report.targetType === 'comment' ? MessageSquare : Package" :size="16" aria-hidden="true" />{{ report.targetType === 'comment' ? '评论' : '商品' }}举报</p>
        <h1 v-if="loading" aria-label="举报详情"><span class="report-placeholder"></span></h1>
        <h1 v-else>{{ report.currentProductName || detail.currentProduct?.name || report.productName || '商品 #' + report.productId }}</h1>
      </header>
      <section class="result" :aria-labelledby="loading ? undefined : 'result-title'">
        <div v-if="loading" class="result-heading" aria-hidden="true">
          <span class="seal report-placeholder"></span>
          <div><p><span class="report-placeholder"></span></p><h2><span class="report-placeholder"></span></h2></div>
        </div>
        <div v-else class="result-heading">
          <span class="seal"><component :is="closed ? (report.status === 'resolved' ? Check : CircleMinus) : Clock" :size="21" aria-hidden="true" /></span>
          <div><p>{{ closed ? '核查结果' : '处理进度' }}</p>
            <h2 id="result-title">{{ reportStates[report.status] }}{{ report.reviewPending ? ' · 复核中' : '' }}</h2>
          </div>
        </div>
        <button v-if="!loading" class="toggle" type="button" :aria-expanded="expanded" aria-controls="report-followup" @click="expanded = !expanded">
          <Pencil :size="14" aria-hidden="true" />{{ closed ? '申请复核' : '补充信息' }}
        </button>
        <div v-if="loading" class="result-copy preview-copy" aria-hidden="true"><span class="report-placeholder"></span></div>
        <div v-else class="result-copy">
          <p v-if="report.decision" class="conclusion">{{ reportDecisions[report.decision] }}</p>
          <p v-if="report.adminNote" class="content">{{ report.adminNote }}</p>
          <p v-else-if="report.historical">这条举报已结案，历史记录中没有具体的核查说明。</p>
          <p v-else-if="report.status === 'awaiting_info'">平台在等你补充材料。</p>
          <p v-else-if="!closed && !report.decision">平台正在等待受理或继续核查。</p>
          <p v-if="actions[report.governanceAction]">{{ actions[report.governanceAction] }}</p>
          <p v-if="report.nextStep" class="content">{{ report.nextStep }}</p>
          <p v-if="report.ruleVersion">适用依据：{{ report.ruleVersion }}</p>
          <p v-if="report.slaDueAt">预计跟进期限 <time>{{ date(report.slaDueAt) }}</time></p>
          <p v-if="detail.evidence.length"><button class="text-action" @click="expanded = true">查看已提交的证据（{{ detail.evidence.length }}）</button></p>
        </div>
        <div v-if="!loading" v-show="expanded" id="report-followup" class="form-panel">
          <ReportFollowup :report="report" :evidence="detail.evidence" @updated="load" />
        </div>
      </section>
      <div class="file-body">
        <div class="material">
          <section>
            <h2>举报内容</h2>
            <p v-if="loading" class="reason" aria-hidden="true"><span class="report-placeholder"></span></p>
            <p v-else class="reason content">{{ report.reportReason }}</p>
            <div v-if="loading" class="snapshot preview-snapshot" aria-hidden="true"><span class="report-placeholder"></span></div>
            <details v-else class="snapshot">
              <summary><Layers :size="15" aria-hidden="true" />提交时的内容快照<ChevronDown :size="14" aria-hidden="true" /></summary>
              <div v-if="report.snapshot">
                <p v-if="report.snapshot.name">{{ report.snapshot.name }}</p>
                <p class="content">{{ report.snapshot.commentContent || report.snapshot.description }}</p>
                <p v-if="report.snapshot.price != null">价格 {{ report.snapshot.price }}</p>
                <p v-if="report.snapshot.contentVersion != null">内容版本 {{ report.snapshot.contentVersion }}</p>
              </div>
              <p v-else>历史记录未保存完整内容快照。</p>
            </details>
          </section>
          <section class="history">
            <h2>处理历史</h2>
            <p v-if="loading" aria-hidden="true"><span class="report-placeholder"></span></p>
            <p v-else-if="!detail.events.length">{{ report.historical ? '这条历史举报没有留存处理事件。' : '暂无处理记录。' }}</p>
            <article v-for="(event, index) in (loading ? [] : detail.events)" :key="event.id || index" class="event">
              <time>{{ date(event.createdAt) }}</time>
              <p v-if="event.publicNote" class="content">{{ event.publicNote }}</p>
              <p v-if="actions[event.context?.disposition]">历史治理动作：{{ actions[event.context.disposition] }}<template v-if="event.context.ruleVersion"> · {{ event.context.ruleVersion }}</template></p>
              <p v-if="event.decision">{{ reportDecisions[event.decision] }}</p>
            </article>
          </section>
        </div>
        <aside class="metadata">
          <h2>记录信息</h2>
          <dl>
            <dt>提交时间</dt>
            <dd><span v-if="loading" class="report-placeholder" aria-hidden="true"></span><time v-else>{{ date(report.createdAt) }}</time></dd>
            <dt>最近更新</dt>
            <dd><span v-if="loading" class="report-placeholder" aria-hidden="true"></span><time v-else>{{ date(report.updatedAt) }}</time></dd>
            <dt>问题分类</dt>
            <dd><span v-if="loading" class="report-placeholder" aria-hidden="true"></span><template v-else>{{ report.reportCategoryLabel }}</template></dd>
            <dt>举报编号</dt>
            <dd class="identifier"><span v-if="loading" class="report-placeholder" aria-hidden="true"></span><template v-else>{{ report.id }}</template></dd>
          </dl>
          <div v-if="!loading && (report.orderNo || report.decision === 'referred' || report.governanceAction === 'offline')" class="order-note">
            <p>退款进度以订单中的售后结果为准。</p>
            <router-link v-if="report.orderNo" class="text-action" :to="{ path: '/order/' + encodeURIComponent(report.orderNo), query: { role: report.orderRole || 'buyer' }, hash: '#order-refund' }">查看关联订单与售后</router-link>
          </div>
        </aside>
      </div>
    </article>
  </main>
</template>
<style scoped>
.report-detail { max-width: 1040px; padding-block: var(--section-gap) var(--page-end); color: var(--text-primary); }
.back-btn { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; background: var(--bg-card); border: 1px solid var(--border-light); border-radius: 12px; font-size: 14px; font-weight: 500; color: var(--text-primary); margin-bottom: 16px; }
.back-btn:hover { background: var(--bg-secondary); border-color: var(--border-hover); }
.file { --inset: var(--section-gap); border: 1px solid var(--border-light); border-radius: 18px; box-shadow: var(--shadow-sm); background: var(--bg-card); overflow-wrap: anywhere; }
.file-head { padding: var(--space-6) var(--inset) var(--space-4); }
.kind, .result-heading, .seal, .toggle, .snapshot summary { display: flex; align-items: center; }
.kind { gap: 6px; font-size: 13px; color: var(--text-secondary); }
h1 { font-size: clamp(22px, 2.7vw, 30px); font-weight: 600; letter-spacing: -.035em; line-height: 1.4; margin-top: 6px; }
.result { display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; gap: var(--space-2) var(--space-4); margin-inline: var(--inset); padding: 20px 24px; border: 1px solid var(--border-light); border-radius: 12px; background: var(--surface-paper-muted); }
.result-heading { gap: 12px; }
.seal { flex: none; justify-content: center; width: 40px; height: 40px; border-radius: 50%; color: var(--text-link); background: var(--surface-paper-soft); }
.result-heading p { color: var(--text-secondary); font-size: 12px; }
.result-heading h2 { font-size: 24px; line-height: 1.3; font-weight: 600; }
.toggle { justify-self: end; grid-column: 2; grid-row: 1/3; gap: 6px; padding: 9px 14px; min-height: 40px; font-size: 14px; font-weight: 550; border-radius: 9px; border: 1px solid var(--border-paper-default); background: var(--bg-card); color: var(--status-paper-success); }
.toggle:hover, .toggle[aria-expanded=true] { background: var(--action-paper-accent-soft); }
.result-copy { color: var(--text-secondary); line-height: 1.65; font-size: 14px; }
.result-copy p + p { margin-top: 4px; }
.conclusion { font-weight: 600; color: var(--text-primary); }
.form-panel { grid-column: 1/-1; border-top: 1px solid var(--border-paper-default); padding-top: 16px; }
.file-body { display: grid; grid-template-columns: minmax(0,1.5fr) minmax(230px,1fr); gap: 32px; padding: 24px var(--inset) 30px; }
.file-body h2 { font-size: 17px; font-weight: 600; }
.content { white-space: pre-wrap; overflow-wrap: anywhere; }
.reason { border-left: 2px solid var(--action-paper-accent); margin-block: 12px 16px; padding-left: 12px; }
.snapshot { border: 1px solid var(--border-light); border-radius: 8px; background: var(--bg-primary); font-size: 13px; }
.snapshot summary { cursor: pointer; gap: 8px; padding: 10px 12px; }
.snapshot summary::-webkit-details-marker { display: none; }
.snapshot summary svg:last-child { margin-left: auto; }
.snapshot[open] summary svg:last-child { transform: rotate(180deg); }
.snapshot > :last-child:not(summary) { padding: 0 12px 12px; }
.history, .order-note { margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--border-light); }
.history > p, .event, .order-note { font-size: 13px; line-height: 1.65; color: var(--text-secondary); }
.history > p, .event { margin-top: 9px; }
.event { border-left: 2px solid var(--border-light); padding-left: 12px; }
.metadata { padding-left: 24px; border-left: 1px solid var(--border-light); }
.metadata dl { display: grid; grid-template-columns: auto minmax(0,1fr); gap: 12px; font-size: 13px; margin-top: 14px; }
.metadata dt { color: var(--text-secondary); }
.metadata dd { text-align: right; }
time { font-variant-numeric: tabular-nums; white-space: nowrap; }
.identifier { font-family: ui-monospace, monospace; font-size: 12px; }
.text-action, .notice button { color: var(--text-link); text-decoration: underline; text-underline-offset: 3px; }
:where(a, button, summary):focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.file-head .kind { --bar-width: 72px; min-height: 1.5em; }
.file-head h1 { --bar-width: min(84%, 435px); }
.result {
  --skeleton-base: var(--surface-paper-soft);
  --skeleton-gradient: linear-gradient(90deg, var(--surface-paper-soft) 25%, var(--border-paper-default) 50%, var(--surface-paper-soft) 75%);
  gap: var(--space-2) var(--space-4);
}
.result-heading .seal.report-placeholder { border-radius: 50%; background-color: var(--surface-paper-soft); }
.result-heading h2 { --bar-width: 84px; }
.preview-copy { grid-column: 1/-1; --bar-width: min(76%, 340px); }
.reason { --bar-width: 65%; }
.preview-snapshot { padding: 10px 12px; --bar-width: 140px; }
.history { --bar-width: 48%; }
.history > p { min-block-size: 2lh; }
.metadata dd { --bar-width: 16ch; }
.metadata dd:nth-of-type(3) { --bar-width: 6ch; }
@media (max-width: 639px) {
  .back-btn { padding: 12px 14px; min-height: 44px; }
  .back-btn span { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .file-head h1 { min-block-size: 2lh; }
  .file { --inset: 15px; border-radius: 14px; }
  .file-head { padding-top: var(--space-4); }
  .result { padding: var(--space-3); margin-inline: var(--inset); gap: 8px; }
  .result-heading { gap: 8px; }
  .seal { width: 32px; height: 32px; }
  .result-heading h2 { font-size: 21px; }
  .toggle { grid-row: 1; padding: 8px; min-height: 44px; font-size: 13px; }
  .result-copy { grid-column: 1/-1; font-size: 13px; }
  .file-body { grid-template-columns: minmax(0,1fr); gap: var(--space-4); padding-block: var(--space-4); }
  .metadata { border-left: 0; padding-left: 0; border-top: 1px solid var(--border-light); padding-top: 16px; }
}
@media (max-width: 359px) {
  .result-copy { min-block-size: 2lh; }
  .metadata dd:last-child { min-block-size: 2lh; }
}
</style>
