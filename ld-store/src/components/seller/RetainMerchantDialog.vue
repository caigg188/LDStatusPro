<template>
  <span ref="anchor" hidden></span>
  <Teleport :to="portalTarget || 'body'">
    <Transition name="fulfillment-dialog">
      <div v-if="open" class="fulfillment-dialog-layer" @click.self="$emit('cancel')">
        <section ref="panel" class="fulfillment-dialog-panel" role="dialog" aria-modal="true" aria-labelledby="fulfillment-rule-title" aria-describedby="fulfillment-rule-description" tabindex="-1" @keydown="handleKeydown">

          <header class="rule-heading">
            <div>
              <span class="rule-eyebrow"><ShieldAlert :size="17" aria-hidden="true"/>更换收款配置</span>
              <h2 id="fulfillment-rule-title">{{ risk.inWindow ? risk.inWindow + ' 笔订单仍在 7 天退款期内' : risk.total + ' 笔售后尚未结束' }}</h2>
            </div>
            <button type="button" class="rule-close" aria-label="关闭更换提醒" @click="$emit('cancel')"><X :size="19" /></button>
          </header>
          <div class="rule-body">
            <p id="fulfillment-rule-description" class="rule-intro">原商户 <strong>•••• {{ risk.merchantSuffix }}</strong> 仍用于旧订单退款。<br>{{ sameId ? '只换密钥，系统会先核对原交易。' : '新应用不能代退旧订单，请勿提前删除原应用。' }}
              <router-link to="/docs/refunds#credit-proof" target="_blank" rel="noopener noreferrer">处理指南 ↗</router-link></p>
            <section class="retain">
              <div class="retain-title"><CalendarClock :size="17" aria-hidden="true"/>{{ risk.retainUntil ? '原商户至少保留至' : '原商户仍需保留' }}<span v-if="risk.retainUntil">北京时间</span></div>
              <time>{{ risk.retainUntil ? formatStandardDateTime(risk.retainUntil).slice(0,16) : '全部售后处理完成' }}</time>
              <p>{{ risk.unresolved ? risk.unresolved + ' 笔售后未结，请保留至处理完成。' : '届时若仍有售后，请保留至处理完成。' }}</p>
            </section>
            <details :open="expanded">
              <summary><span>受影响订单 · {{ risk.total }} 笔</span><ChevronDown :size="17" aria-hidden="true"/></summary>
              <div class="impact-row heads"><span>订单尾号</span><span>实付积分</span><span>7 天退款期截止</span></div>
              <div class="impact-row" v-for="(item,index) in risk.orders" :key="index"><span>{{ item.suffix }}</span><span>{{ item.amount.toFixed(2) }} LDC</span><span>{{ item.overdue ? '售后未结' : formatStandardDateTime(item.deadlineAt).slice(5) }}</span></div>
              <small v-if="risk.total > risk.orders.length">仅列最近 {{ risk.orders.length }} 笔</small>
            </details>
          </div>
          <footer class="rule-footer">
            <button type="button" class="rule-secondary" @click="$emit('cancel')">暂不更换</button>
            <button type="button" class="rule-primary" @click="$emit('confirm')">确认更换</button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { MerchantExposure } from '@/contracts/commerce'
import { formatStandardDateTime } from '@/utils/format'
import { ShieldAlert, CalendarClock, ChevronDown, X } from '@lucide/vue'
const props = defineProps<{ open: boolean; sameId?: boolean; risk: MerchantExposure }>()
const emit = defineEmits<{ cancel: []; confirm: [] }>()
const expanded = !window.matchMedia('(max-width:640px)').matches
const anchor = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const portalTarget = shallowRef<Element | null>(null)
let origin: HTMLElement | null = null
let previousOverflow = ''
let locked = false

onMounted(() => { portalTarget.value = anchor.value?.closest('.seller-shell') || document.body })

function release() {
  if (!locked) return
  locked = false
  document.body.style.overflow = previousOverflow
  const target = origin
  origin = null
  void nextTick(() => { if (!props.open && target?.isConnected) target.focus({ preventScroll: true }) })
}
watch([() => props.open, portalTarget], async ([open, target]) => {
  if (!open) { release(); return }
  if (!target || locked) return
  origin = document.activeElement as HTMLElement | null
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  locked = true
  await nextTick()
  if (props.open) panel.value?.focus({ preventScroll: true })
}, { immediate: true, flush: 'post' })
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); emit('cancel'); return }
  if (event.key !== 'Tab' || !panel.value) return
  const controls = [...panel.value.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], summary, input:not(:disabled)')]
  const first = controls[0], last = controls.at(-1)
  if (!first || !last) { event.preventDefault(); panel.value.focus(); return }
  if (!controls.includes(document.activeElement as HTMLElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus() }
  else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
}
onBeforeUnmount(release)
</script>

<style scoped>
.fulfillment-dialog-layer { position:fixed; inset:0; z-index:1400; display:grid; place-items:center; padding:24px; background:var(--overlay-bg); backdrop-filter:blur(4px); }
.fulfillment-dialog-panel { width:min(560px,100%); max-height:calc(100dvh - 48px); display:flex; flex-direction:column; min-height:0; border:1px solid var(--seller-border, var(--border-paper-default)); border-radius:18px; background:var(--seller-surface-strong, var(--surface-paper-strong)); color:var(--seller-ink, var(--text-paper-primary)); box-shadow:var(--elevation-paper-md); outline:none; }
.rule-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; padding:24px 24px 16px; }
.rule-heading h2 { margin:10px 0 0; font-family:"Noto Serif SC","Songti SC",serif; font-size:22px; line-height:1.5; font-weight:600; text-wrap:balance; }
.rule-eyebrow { display:flex; align-items:center; gap:8px; color:var(--action-paper-accent-strong); font-size:13px; }
.rule-close { display:grid; place-items:center; width:44px; height:44px; flex-shrink:0; padding:0; border-radius:50%; }
.rule-body { min-height:0; overflow-y:auto; padding:0 24px 20px; font-size:14px; line-height:1.75; overflow-wrap:anywhere; }
.rule-intro { margin:0 0 20px; color:var(--text-paper-secondary); }
.rule-intro strong { color:var(--text-paper-primary); }
.rule-footer { display:flex; justify-content:flex-end; flex-shrink:0; gap:12px; padding:16px 24px; border-top:1px solid var(--border-paper-default); }
button { min-height:44px; padding:10px 16px; border:1px solid var(--border-paper-default); border-radius:10px; background:var(--surface-paper-card); color:var(--text-paper-primary); font:inherit; font-size:14px; cursor:pointer; }
button:hover { background:var(--surface-paper-soft); }
.rule-primary { background:var(--action-paper-primary); border-color:var(--action-paper-primary); color:var(--palette-hex-ffffff); }
.rule-primary:hover { background:var(--action-paper-primary-hover); }
button:disabled { opacity:.55; cursor:not-allowed; }
button:focus-visible,summary:focus-visible { outline:3px solid var(--action-paper-accent-strong); outline-offset:3px; }
.fulfillment-dialog-enter-active,.fulfillment-dialog-leave-active { transition:opacity .18s ease; }
.fulfillment-dialog-enter-active .fulfillment-dialog-panel,.fulfillment-dialog-leave-active .fulfillment-dialog-panel { transition:transform .18s ease; }
.fulfillment-dialog-enter-from,.fulfillment-dialog-leave-to { opacity:0; }
.fulfillment-dialog-enter-from .fulfillment-dialog-panel,.fulfillment-dialog-leave-to .fulfillment-dialog-panel { transform:translateY(10px); }
@media(max-width:640px) { .fulfillment-dialog-layer { padding:12px; padding-top:max(12px,env(safe-area-inset-top,0px)); padding-bottom:max(12px,env(safe-area-inset-bottom,0px)); align-items:end; } .fulfillment-dialog-panel { max-height:calc(100dvh - max(12px,env(safe-area-inset-top,0px)) - max(12px,env(safe-area-inset-bottom,0px))); border-radius:16px; } .rule-heading { padding:18px 16px 12px; } .rule-heading h2 { font-size:20px; } .rule-body { padding:0 16px 16px; } .rule-footer { padding:12px 16px; gap:8px; } .rule-footer button { flex:1; padding:10px 8px; } }
@media(prefers-reduced-motion:reduce) { .fulfillment-dialog-enter-active,.fulfillment-dialog-leave-active,.fulfillment-dialog-enter-active .fulfillment-dialog-panel,.fulfillment-dialog-leave-active .fulfillment-dialog-panel { transition:none; } }

.rule-eyebrow { font-weight: 600; color: var(--seller-jade-strong); }
.rule-heading h2 { margin-top:8px; font-size:23px; }
.rule-intro { font-size:14px; margin-bottom:18px; color:var(--seller-ink); }
.retain { background:color-mix(in srgb,var(--seller-warning) 8%,var(--seller-surface)); border:1px solid color-mix(in srgb,var(--seller-warning) 38%,var(--seller-surface)); border-radius:12px; padding:16px 18px }
.retain-title { display:flex; align-items:center; gap:7px; font-size:13px; color:color-mix(in srgb,var(--seller-warning) 67%,var(--seller-ink)); font-weight:650; }
.retain-title span { font-size:12px; margin-left:auto; color:var(--seller-muted); font-weight:400 }
.retain time { display:block; margin:5px 0; font-size:22px; font-weight:650; line-height:1.45; font-variant-numeric:tabular-nums; }
.retain p { font-size:13px; margin:4px 0 0; color:var(--seller-ink); }
details { margin:10px 0 -3px; }
summary { padding:0 2px; display:flex; gap:8px; align-items:center; width:fit-content; cursor:pointer; min-height:44px; font-size:13px; font-weight:600; color:var(--seller-jade-strong) }
summary::-webkit-details-marker { display:none; }
details[open] summary svg { transform:rotate(180deg) }
.impact-row { display:grid; grid-template-columns:1fr 1fr 1.6fr; gap:8px; padding:9px 3px; font-size:13px; color:var(--seller-ink); font-variant-numeric:tabular-nums; border-bottom:1px solid var(--seller-border); }
.impact-row:last-child { border:0 }
.impact-row span:last-child { text-align:right; }
.heads { font-size:12px; padding-top:4px; color:var(--seller-muted); }
.rule-primary,.rule-secondary { min-width:110px; font-weight:600; }
.rule-body { padding-bottom:14px }
.rule-close { border:0; background:transparent; }
.rule-footer .rule-primary { color: var(--seller-on-navy); }
@media(max-width:640px) {
 .rule-heading h2 { font-size:20px }
 .retain { padding:13px }
 .retain time { font-size:19px }
 .impact-row { font-size:12px; grid-template-columns:.78fr 1fr 1.8fr; gap:3px }
 .impact-row span:last-child { overflow-wrap:anywhere }
 .rule-body { padding-bottom:10px }
}
</style>
