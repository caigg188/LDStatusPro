// @vitest-environment jsdom
/* global document, URL, window */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import Orders from '../src/views/Orders.vue'
import {
  buildSellerOrderQuery,
  getOrderSearchPlaceholder,
  isExactProductOrderNoSearch,
  normalizeOrderTimeRange
} from '../src/utils/sellerTables'
import { previewResponse } from './fixtures/liquid-tabs-data.js'

const requests = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), request: vi.fn() }))
vi.mock('../src/utils/api', () => ({ api: requests }))

let wrappers = []
let pinia

async function mountSellerOrders(path, props = { sellerMode: true }) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }]
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(Orders, {
    attachTo: document.body,
    props,
    global: { plugins: [pinia, router] }
  })
  wrappers.push(wrapper)
  await flushPromises()
  return { wrapper, router }
}

function lastOrderRequestParams() {
  const calls = requests.get.mock.calls.map(([url]) => url).filter(url => String(url).startsWith('/api/shop/orders?') || String(url).startsWith('/api/shop/buy-orders?'))
  const last = calls.at(-1)
  expect(last).toBeTruthy()
  return { url: last, params: new URL(last, 'https://store.invalid').searchParams }
}

beforeEach(() => {
  pinia = createPinia()
  requests.get.mockReset().mockImplementation(async (url) => previewResponse(url))
  requests.post.mockReset()
  requests.request.mockReset()
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  window.sessionStorage.clear()
})

afterEach(() => {
  wrappers.forEach(wrapper => wrapper.unmount())
  wrappers = []
  pinia._s.forEach(store => store.$dispose())
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('卖家订单搜索辅助函数', () => {
  it('规范化时间范围并支持全部时间', () => {
    expect(normalizeOrderTimeRange('all')).toBe('all')
    expect(normalizeOrderTimeRange('6m')).toBe('6m')
    expect(normalizeOrderTimeRange('bogus')).toBe('1m')
    expect(normalizeOrderTimeRange('')).toBe('1m')
    expect(buildSellerOrderQuery({ search: ' @Qing_An ', timeRange: 'all', source: 'product' })).toMatchObject({
      search: '@Qing_An',
      timeRange: 'all',
      page: 1,
      pageSize: 20
    })
    expect(buildSellerOrderQuery({ timeRange: 'unknown' }).timeRange).toBe('1m')
  })

  it('识别完整商品订单号并给出分场景占位提示', () => {
    expect(isExactProductOrderNoSearch('LS20261225110310746598')).toBe(true)
    expect(isExactProductOrderNoSearch(' ls20261225110310746598 ')).toBe(true)
    expect(isExactProductOrderNoSearch('LS123')).toBe(false)
    expect(isExactProductOrderNoSearch('清安')).toBe(false)
    expect(getOrderSearchPlaceholder('seller')).toContain('买家用户名/昵称/ID')
    expect(getOrderSearchPlaceholder('buyer')).toContain('卖家用户名/昵称/ID')
    expect(getOrderSearchPlaceholder('buy')).toContain('对方用户名/昵称/ID')
  })
})

describe('卖家后台订单搜索交互', () => {
  it('商品订单展示买家身份占位，支持扩大到全部时间并写入 URL', async () => {
    const { wrapper, router } = await mountSellerOrders('/seller/orders?source=product')
    const input = wrapper.get('#seller-order-search')
    expect(input.attributes('placeholder')).toBe('搜索订单号、商品名、买家用户名/昵称/ID')
    expect(wrapper.find('.seller-filter-time-hint').exists()).toBe(false)

    await input.setValue('清安')
    await wrapper.get('form.seller-order-search').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.query.search).toBe('清安')
    expect(router.currentRoute.value.query.timeRange).toBeUndefined()
    const first = lastOrderRequestParams()
    expect(first.params.get('search')).toBe('清安')
    expect(first.params.get('timeRange')).toBe('1m')
    expect(first.params.get('role')).toBe('seller')

    const hint = wrapper.get('.seller-filter-time-hint')
    expect(hint.text()).toContain('最近1个月')
    await hint.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query.search).toBe('清安')
    expect(router.currentRoute.value.query.timeRange).toBe('all')
    expect(lastOrderRequestParams().params.get('timeRange')).toBe('all')
    expect(wrapper.find('.seller-filter-time-hint').exists()).toBe(false)
    expect(wrapper.get('.seller-order-select .select-label').text()).toBe('全部时间')
  })

  it('输入完整订单号搜索时自动放宽到全部时间并保留筛选可见', async () => {
    const { wrapper, router } = await mountSellerOrders('/seller/orders?source=product')
    const orderNo = 'LS20261225110310746598'
    await wrapper.get('#seller-order-search').setValue(orderNo)
    await wrapper.get('form.seller-order-search').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.query.search).toBe(orderNo)
    expect(router.currentRoute.value.query.timeRange).toBe('all')
    const last = lastOrderRequestParams()
    expect(last.params.get('search')).toBe(orderNo)
    expect(last.params.get('timeRange')).toBe('all')
    expect(wrapper.get('.seller-order-select .select-label').text()).toBe('全部时间')
  })

  it('下拉选择全部时间后刷新链接仍能恢复全部时间', async () => {
    const { wrapper, router } = await mountSellerOrders('/seller/orders?source=product')
    await wrapper.get('.seller-order-select .select-trigger').trigger('click')
    const option = wrapper.findAll('.seller-order-select .select-option').find(item => item.text() === '全部时间')
    expect(option).toBeTruthy()
    await option.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.timeRange).toBe('all')
    expect(lastOrderRequestParams().params.get('timeRange')).toBe('all')

    await router.push('/seller/orders?source=product&timeRange=all&search=%40Alexlin')
    await flushPromises()
    expect(wrapper.get('#seller-order-search').element.value).toBe('@Alexlin')
    expect(wrapper.get('.seller-order-select .select-label').text()).toBe('全部时间')
  })

  it('求购服务标签展示对方身份占位并向求购订单接口传搜索词', async () => {
    const { wrapper } = await mountSellerOrders('/seller/orders?source=service')
    const input = wrapper.get('#seller-order-search')
    expect(input.attributes('placeholder')).toBe('搜索订单号、标题、对方用户名/昵称/ID')

    await input.setValue('@Alexlin')
    await wrapper.get('form.seller-order-search').trigger('submit')
    await flushPromises()

    const last = lastOrderRequestParams()
    expect(last.url.startsWith('/api/shop/buy-orders?')).toBe(true)
    expect(last.params.get('search')).toBe('@Alexlin')
    expect(last.params.get('role')).toBe('provider')
  })
})
