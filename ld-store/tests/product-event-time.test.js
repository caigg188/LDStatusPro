// @vitest-environment jsdom
/* global document, Event */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useProductTime } from '../src/composables/useProductTime'

const now = Date.parse('2026-12-27T14:00:00Z')
const day = 86400000
const Card = defineComponent({
  props: { product: Object },
  setup(props) {
    const time = useProductTime(() => props.product)
    return () => time.value && h('time', { title: time.value.title, datetime: time.value.iso },
      [time.value.card, ' / ', time.value.detail])
  }
})
let wrapper
let hidden

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(now)
  hidden = false
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('商品事件时间', () => {
  it.each([
    [0, 'listed', '刚刚上架', '刚刚上架'],
    [59000, 'restocked', '刚刚补货', '刚刚补货'],
    [60000, 'price_drop', '1分钟前降价', '1分钟前降价'],
    [3600000, 'updated', '1小时前更新', '1小时前更新'],
    [day, 'listed', '1天前', '1天前上架'],
    [7 * day, 'restocked', '7天前', '7天前补货'],
    [29 * day, 'updated', '29天前', '29天前更新'],
    [30 * day, 'price_drop', '11月27日', '降价'],
    [365 * day, 'created', '2025-12-27', '创建']
  ])('以事件时间计算 %i ms 的 %s', (age, kind, card, detail) => {
    wrapper = mount(Card, { props: { product: { displayTime: now - age, displayTimeType: kind, updatedAt: now } } })
    expect(wrapper.text()).toBe(`${card} / ${detail}`)
    expect(wrapper.get('time').attributes('datetime')).toBe(new Date(now - age).toISOString())
  })

  it('uses Beijing dates, skips malformed events and never treats an order write as a listing', async () => {
    wrapper = mount(Card, { props: { product: { displayTime: 'bad', displayTimeType: 'price_drop',
      createdAt: '2025-12-31T16:10:00Z', updatedAt: now } } })
    expect(wrapper.text()).toBe('01月01日 / 创建')
    expect(wrapper.get('time').attributes('title')).toBe('创建于 2026-01-01 00:10（北京时间）')
    await wrapper.setProps({ product: { createdAt: '2026-01-01', updatedAt: now } })
    expect(wrapper.get('time').attributes('title')).toContain('08:00')
    await wrapper.setProps({ product: { displayTime: now, displayTimeType: 'unknown', updatedAt: now } })
    expect(wrapper.find('time').exists()).toBe(false)
  })

  it('shares one clock, pauses while hidden and resyncs on visibility and KeepAlive return', async () => {
    const active = ref(true)
    const product = { displayTime: now - 120000, displayTimeType: 'listed' }
    const Grid = defineComponent({ setup: () => () => h('div', Array.from({ length: 40 }, (_, key) => h(Card, { key, product }))) })
    const count = vi.getTimerCount()
    wrapper = mount({ render: () => h(KeepAlive, () => active.value ? h(Grid) : null) })
    expect(vi.getTimerCount()).toBe(count + 1)
    expect(wrapper.get('time').text()).toContain('2分钟前上架')
    await vi.advanceTimersByTimeAsync(60000)
    expect(wrapper.get('time').text()).toContain('3分钟前上架')
    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    expect(vi.getTimerCount()).toBe(count)
    await vi.advanceTimersByTimeAsync(6 * 60000)
    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    await nextTick()
    expect(wrapper.get('time').text()).toContain('9分钟前上架')
    active.value = false
    await nextTick()
    expect(vi.getTimerCount()).toBe(count)
    await vi.advanceTimersByTimeAsync(3 * 60000)
    active.value = true
    await nextTick()
    expect(wrapper.get('time').text()).toContain('12分钟前上架')
    wrapper.unmount()
    wrapper = null
    expect(vi.getTimerCount()).toBe(count)
  })
})
