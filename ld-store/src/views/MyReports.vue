<script setup>
import '@/components/report/report-skeleton.css';
import { Check, ChevronRight, CircleMinus, Clock, MessageSquare, Package, SlidersHorizontal } from '@lucide/vue';
import { formatDate } from '@/utils/format';
import { ref, watch, onBeforeUnmount } from 'vue';
import { useUserStore } from '@/stores/user';
import { useRoute, useRouter } from 'vue-router';
import { listReports, reportStates, reportDecisions } from '@/services/shop/reportService';
const session = useUserStore();
const route = useRoute(),
  router = useRouter(),
  reports = ref([]),
  stats = ref({}),
  pagination = ref({ total: 0, totalPages: 0 });
const loading = ref(false),
  error = ref('');
const countLabels = { open: '待跟进', awaitingInfo: '待补充', closed: '已结案' };
const types = { '': '全部举报', product: '商品', comment: '评论' };
let generation = 0;
async function load() {
  const current = ++generation;
  loading.value = true;
  error.value = '';
  try {
    const result = await listReports({
      status: String(route.query.status || ''),
      targetType: String(route.query.type || ''),
      page: String(route.query.page || 1),
      pageSize: '20'
    });
    if (current !== generation) return;
    if (!result.success) {
      error.value = result.error;
      return;
    }
    reports.value = result.data.reports;
    stats.value = result.data.stats;
    pagination.value = result.data.pagination;
  } finally {
    if (current === generation) loading.value = false;
  }
}
function filter(key, value) {
  router.replace({ query: { ...route.query, [key]: value || undefined, page: key === 'page' ? value : undefined } });
}
watch(
  () => [route.fullPath, session.sessionKey],
  () => {
    reports.value = [];
    stats.value = {};
    load();
  },
  { immediate: true }
);
onBeforeUnmount(() => generation++);
</script>
<template>
  <main class="my-reports page-container">
    <header class="overview">
      <div><h1>我的举报</h1><p>查看你提交的商品与评论举报</p></div>
      <dl class="counts" :aria-busy="loading">
        <div v-for="(label, key) in countLabels" :key="key">
          <dt>{{ label }}</dt>
          <dd><span v-if="loading" class="report-placeholder" aria-hidden="true"></span><span v-else-if="error" aria-label="暂不可用">—</span><template v-else>{{ stats[key] || 0 }}</template></dd>
        </div>
      </dl>
    </header>
    <section class="sheet" aria-label="举报记录">
      <div class="toolbar">
        <div class="types" role="group" aria-label="举报对象">
          <button v-for="(label, key) in types" :key="key" type="button"
            :aria-pressed="(route.query.type || '') === key" @click="filter('type', key)">{{ label }}</button>
        </div>
        <label class="filter">
          <SlidersHorizontal :size="14" aria-hidden="true" />
          <select aria-label="举报状态" :value="route.query.status || ''" @change="filter('status', $event.target.value)">
            <option value="">全部状态</option>
            <option v-for="(label, key) in reportStates" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
      </div>
      <p v-if="loading" class="sr-only" role="status">正在加载举报记录…</p>
      <div v-if="loading" class="records" aria-hidden="true">
        <div v-for="row in 3" :key="row" class="record preview-row">
          <span class="tile report-placeholder"></span>
          <div class="description">
            <h2><span class="report-placeholder"></span></h2>
            <p class="reason"><span class="report-placeholder"></span></p>
            <span class="kind"><span class="report-placeholder"></span></span>
          </div>
          <div class="submitted"><span><i class="report-placeholder"></i></span><time><i class="report-placeholder"></i></time></div>
          <span class="state report-placeholder"></span>
        </div>
      </div>
      <p v-else-if="error" class="notice" role="alert">{{ error }} <button @click="load">重试</button></p>
      <p v-else-if="!reports.length" class="notice">当前筛选下暂无举报记录。</p>
      <div v-else class="records">
        <router-link v-for="item in reports" :key="item.targetType + ':' + item.id" class="record"
          :to="{ path: '/user/reports/' + item.targetType + '/' + item.id, query: route.query }">
          <span class="tile" :class="{ comment: item.targetType === 'comment' }">
            <component :is="item.targetType === 'comment' ? MessageSquare : Package" :size="20" aria-hidden="true" />
          </span>
          <div class="description">
            <h2><small>{{ item.targetType === 'comment' ? '评论' : '商品' }}</small>{{ item.currentProductName || item.productName || '商品 #' + item.productId }}</h2>
            <p class="reason">{{ item.reportReason }}</p>
            <span class="kind">{{ item.targetType === 'comment' ? '评论' : '商品' }}举报</span>
            <p v-if="item.decision" class="decision">{{ reportDecisions[item.decision] }}<template v-if="item.adminNote"> · {{ item.adminNote }}</template></p>
          </div>
          <div class="submitted"><span>提交于</span><time>{{ formatDate(item.createdAt, 'YYYY.MM.DD HH:mm') || '未记录' }}</time></div>
          <span class="state" :data-state="item.status">
            <component :is="item.status === 'resolved' ? Check : item.status === 'rejected' ? CircleMinus : Clock" :size="13" aria-hidden="true" />
            {{ reportStates[item.status] }}{{ item.reviewPending ? ' · 复核中' : '' }}
          </span>
          <ChevronRight class="arrow" :size="14" aria-hidden="true" />
        </router-link>
      </div>
    </section>
    <nav v-if="!loading && !error && pagination.totalPages > 1" class="pages" aria-label="举报分页">
      <button :disabled="Number(route.query.page || 1) <= 1" @click="filter('page', String(Number(route.query.page || 1) - 1))">上一页</button>
      <span>{{ route.query.page || 1 }} / {{ pagination.totalPages }} · 共 {{ pagination.total }} 条</span>
      <button :disabled="Number(route.query.page || 1) >= pagination.totalPages" @click="filter('page', String(Number(route.query.page || 1) + 1))">下一页</button>
    </nav>
  </main>
</template>
<style scoped>
.my-reports { max-width: 1088px; padding-block: var(--section-gap) var(--page-end); color: var(--text-primary); }
.overview, .counts, .counts div, .toolbar, .types, .filter, .state, .pages { display: flex; align-items: center; }
.overview, .toolbar, .pages { justify-content: space-between; gap: 16px; }
.overview { margin-bottom: var(--section-gap); }
h1 { margin: 0; font-size: var(--text-display); font-weight: 700; line-height: 1.2; }
.overview p { margin: var(--space-2) 0 0; }
.overview p, .reason, .decision { color: var(--text-secondary); font-size: 14px; }
.counts div { align-items: baseline; gap: var(--space-2); padding-inline: 16px; border-inline-start: 1px solid var(--border-light); }
.counts div:first-child { border: 0; padding-left: 0; }
.counts div:last-child { padding-right: 0; }
.counts dt, .submitted span, .kind, .decision { font-size: 12px; color: var(--text-muted-semantic); }
.counts dd { font-size: 20px; font-variant-numeric: tabular-nums; }
.sheet { border: 1px solid var(--border-light); background: var(--bg-card); box-shadow: var(--shadow-sm); border-radius: 16px; }
.toolbar { padding-inline: 24px; border-bottom: 1px solid var(--border-light); }
.types { gap: var(--space-4); }
.types button { min-height: 56px; font-size: 14px; color: var(--text-secondary); border-bottom: 2px solid transparent; }
.types button[aria-pressed=true] { border-color: var(--action-paper-accent-strong); color: var(--text-primary); font-weight: 600; }
.filter { gap: 5px; padding-inline: 8px; border: 1px solid var(--border-light); border-radius: 8px; background: var(--bg-secondary); color: var(--text-secondary); }
.filter select { background: transparent; color: inherit; font-size: 13px; min-height: 34px; }
.filter option { background: var(--bg-card); }
.records { padding-inline: 24px; }
.record { display: grid; align-items: center; grid-template-columns: 42px minmax(0,1fr) 140px auto 14px; gap: 16px; padding-block: 17px; color: inherit; }
.record + .record { border-top: 1px solid var(--border-light); }
.record:hover h2 { color: var(--text-link); text-decoration: underline; text-underline-offset: 3px; }
.tile { height: 44px; display: grid; place-items: center; background: var(--bg-secondary); color: var(--text-link); border-radius: 12px; border: 1px solid var(--border-light); }
.tile.comment, .state[data-state=resolved] { color: var(--status-paper-success); background: var(--action-paper-accent-soft); }
.description { min-width: 0; overflow-wrap: anywhere; }
h2 { font-size: 17px; font-weight: 600; }
h2 small { display: none; }
.reason, .decision { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kind { display: inline-block; margin-top: 3px; }
.submitted { display: grid; gap: 2px; }
time { font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.state { justify-self: end; gap: 4px; border-radius: 99px; font-size: 12px; padding: 3px 8px; color: var(--text-link); background: var(--bg-secondary); white-space: nowrap; }
.state[data-state=awaiting_info] { color: var(--status-warning); background: var(--status-warning-surface); }
.arrow { color: var(--text-muted-semantic); }
.notice { padding: 32px 20px; text-align: center; color: var(--text-secondary); }
.notice button { text-decoration: underline; }
.pages { margin-top: 16px; font-size: 13px; }
.pages button { padding: 10px; }
.pages button:disabled { opacity: .45; }
:where(button, select, a):focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.counts dd { min-width: 1ch; }
.counts .report-placeholder { width: 1ch; }
.preview-row { --title-width: min(74%, 340px); --reason-width: min(57%, 265px); }
.preview-row:nth-of-type(2) { --title-width: 45%; --reason-width: 65%; }
.preview-row:nth-of-type(3) { --title-width: 58%; --reason-width: 43%; }
.preview-row h2 { --bar-width: var(--title-width); }
.preview-row .reason { --bar-width: var(--reason-width); }
.preview-row .kind, .preview-row .submitted > span { --bar-width: 5ch; }
.preview-row .submitted time { --bar-width: 16ch; }
.preview-row .tile { width: 42px; height: 44px; border-radius: 12px; }
.preview-row .state { width: 68px; height: 22px; border-radius: 99px; background-color: var(--skeleton-base); }
@media (max-width: 767px) {
  .overview { align-items: flex-start; flex-direction: column; margin-bottom: 16px; gap: 12px; }
  .counts dd { font-size: 17px; }
  .toolbar, .records { padding-inline: 13px; }
  .types { gap: 13px; }
  .types button { font-size: 13px; min-height: 48px; }
  .record { grid-template-columns: minmax(0,1fr) auto; gap: 4px 6px; align-items: start; padding-block: 15px; }
  .description { display: contents; }
  h2 { grid-area: 1/1; min-block-size: 2lh; font-size: 15px; overflow-wrap: anywhere; }
  h2 small { display: inline; font-size: 11px; padding: 2px 4px; margin-right: 5px; border-radius: 4px; background: var(--bg-secondary); color: var(--text-secondary); }
  .reason, .decision, .submitted { grid-column: 1/-1; }
  .state { grid-area: 1/2; font-size: 11px; }
  .submitted { display: flex; align-items: baseline; gap: 6px; }
  .tile, .kind, .arrow { display: none; }
}
</style>
