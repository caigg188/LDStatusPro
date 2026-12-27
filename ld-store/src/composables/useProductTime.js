import { computed, onActivated, onBeforeMount, onBeforeUnmount, onDeactivated, shallowRef } from 'vue'
import { formatDate, formatDateTime, formatRelativeTime, normalizeTimestampMs } from '@/utils/format'

const labels = new Map([
  ['listed', '上架'],
  ['updated', '更新'],
  ['restocked', '补货'],
  ['price_drop', '降价'],
  ['created', '创建']
])
const day = 86_400_000
const clock = shallowRef(Date.now())
let consumers = 0
let timer

function tick() {
  clock.value = Date.now()
}

function syncVisibility() {
  clearInterval(timer)
  if (consumers && !document.hidden) {
    tick()
    timer = setInterval(tick, 60_000)
  }
}

function productEvent(product) {
  if (!product) return null
  const event = normalizeTimestampMs(product.displayTime)
  const hasEvent = labels.has(product.displayTimeType) && Number.isFinite(event) && event > 0
  // A legacy response cannot tell us why updatedAt changed. Only creation is certain.
  const time = hasEvent ? event : normalizeTimestampMs(product.createdAt)
  if (!(time > 0) || !Number.isFinite(new Date(time).getTime())) return null
  const type = hasEvent ? product.displayTimeType : 'created'
  const label = labels.get(type)
  const exact = formatDateTime(time)
  const fullDate = exact.slice(0, 10)
  const shortDate = formatDate(time, 'MM月DD日')
  return { time, type, label, exact, fullDate, shortDate, iso: new Date(time).toISOString(), title: `${label}于 ${exact}（北京时间）` }
}

export function useProductTime(getProduct) {
  let active = false
  function start() {
    if (active) return
    active = true
    if (++consumers === 1) {
      document.addEventListener('visibilitychange', syncVisibility)
      syncVisibility()
    } else if (Math.abs(Date.now() - clock.value) >= 1000) {
      tick()
    }
  }
  function stop() {
    if (!active) return
    active = false
    if (--consumers === 0) {
      document.removeEventListener('visibilitychange', syncVisibility)
      clearInterval(timer)
    }
  }
  onBeforeMount(start)
  onActivated(start)
  onDeactivated(stop)
  onBeforeUnmount(stop)

  const event = computed(() => productEvent(getProduct()))
  return computed(previous => {
    const item = event.value
    if (!item) return null
    const now = clock.value
    const elapsed = Math.max(0, now - item.time)
    const relative = elapsed < 7 * day
      ? formatRelativeTime(item.time, now)
      : elapsed < 30 * day ? `${Math.floor(elapsed / day)}天前` : ''
    const label = elapsed < day && item.type !== 'created' ? item.label : ''
    const card = relative
      ? relative + label
      : item.fullDate.startsWith(formatDate(now, 'YYYY')) ? item.shortDate : item.fullDate
    // Old cards rarely change. Reuse the result to avoid rerendering every minute.
    if (previous?.event === item && previous.card === card) return previous
    return { event: item, iso: item.iso, title: item.title, card, detail: relative + item.label }
  })
}
