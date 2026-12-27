// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import SellerDuoPlus from '../src/views/seller/SellerDuoPlus.vue'
import { api } from '../src/utils/api'
vi.mock('@/utils/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }))

it('shows observed support, toggles by public product ID and preserves history without a purchase action', async () => {
  const productId = 'b45a23ab-fbac-42a2-8443-27a29a7eb232'
  let optedOut = false
  api.get.mockImplementation(async url => ({ success: true, data: url.endsWith('/options') ? {
    settings: { purchaseEnabled: false, deliveryEnabled: false }, products: [], packages: [],
    support: { newItems: true, tail: true, items: [{ productId, name: '示例物品', optedOut, state: optedOut ? 'opted_out' : 'new',
      exposures: 27, freeExposures: 5, clicks: 2, payments: 1, observedAt: '2026-12-20T15:00:00Z' }] }
  } : { orders: [], campaigns: [] } }))
  api.post.mockImplementation(async (_, body) => { optedOut = body.optedOut; return { success: true, data: { optedOut } } })
  const wrapper = mount(SellerDuoPlus, { global: { stubs: { RouterLink: true } } })
  try {
    await flushPromises()
    expect(wrapper.find('.duo-purchase').exists()).toBe(false)
    expect(wrapper.text()).toContain('购买记录')
    expect(wrapper.get('.support-share dd').text()).toBe('5')
    for (const expected of [true, false]) {
      await wrapper.get('.support-toggle').trigger('click')
      await flushPromises()
      expect(api.post).toHaveBeenLastCalledWith('/api/shop/duo-plus/free-support', { productId, optedOut: expected })
      expect(wrapper.get('.support-state').text()).toBe(expected ? '已退出' : '新品扶持中')
      expect(wrapper.get('.support-share dd').text()).toBe('5')
    }
    expect(api.post).toHaveBeenCalledTimes(2)
  } finally { wrapper.unmount() }
})

it('keeps the closed storefront rules readable without offering an order or claiming support is live', async () => {
  api.post.mockClear()
  api.get.mockImplementation(async url => ({ success: true, data: url.endsWith('/options')
    ? { settings: { purchaseEnabled: false, deliveryEnabled: false }, products: [], packages: [] }
    : { orders: [], campaigns: [] } }))
  const wrapper = mount(SellerDuoPlus, { global: { stubs: { RouterLink: true } } })
  try {
    await flushPromises()
    expect(wrapper.text()).toContain('DUO+ 暂未开放购买')
    expect(wrapper.get('details.duo-rules summary').text()).toBe('阅读曝光与交付规则')
    expect(wrapper.get('details.duo-rules').text()).toContain('持续 1 秒')
    expect(wrapper.text()).not.toContain('免费扶持')
    expect(wrapper.find('form, .duo-accept, .support-toggle').exists()).toBe(false)
    expect(wrapper.text()).toContain('购买记录')
    expect(api.post).not.toHaveBeenCalled()
  } finally { wrapper.unmount() }
})
