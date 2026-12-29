// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import LdImage from '../src/views/LdImage.vue'
import { api } from '../src/utils/api'

vi.mock('@/stores/user', () => ({ useUserStore: () => ({ isLoggedIn: true }) }))
vi.mock('@/utils/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ info: vi.fn() }) }))
vi.mock('@/utils/newTab', () => ({
  preparePaymentPopup: vi.fn(),
  openPaymentPopup: () => ({ isPopup: false }),
  cleanupPreparedTab: vi.fn()
}))

let wrapper
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

async function openUploader(price) {
  api.get.mockImplementation(async path => {
    if (path === '/api/image/history') return { success: true, data: { images: [] } }
    if (path === '/api/image/price-info') return { success: true, data: price }
    if (path === '/api/image/check-payment?orderNo=LOCAL_1') return { success: true, data: { paid: false } }
    throw new Error('Unexpected API call ' + path)
  })
  wrapper = mount(LdImage, { global: { stubs: { RouterLink: true } } })
  await flushPromises()
}

it('keeps free uploads and usage rules visible without a payment reminder', async () => {
  await openUploader({ isFree: true })
  expect(wrapper.get('.upload-btn').text()).toContain('免费上传')
  expect(wrapper.get('.notice-header').text()).toContain('使用须知')
  expect(wrapper.find('.pay-return-banner').exists()).toBe(false)
  expect(api.post).not.toHaveBeenCalled()
})

it('keeps an existing payment actionable if free eligibility changes before confirmation', async () => {
  const price = reactive({ isFree: false, currentPrice: 2, tiers: [] })
  await openUploader(price)
  expect(wrapper.find('.pay-return-banner').exists()).toBe(true)
  expect(wrapper.find('.pay-return-actions').exists()).toBe(false)

  vi.stubGlobal('URL', class extends globalThis.URL {
    static createObjectURL() { return 'blob:local-preview' }
  })
  api.post.mockResolvedValue({ success: true, data: { orderNo: 'LOCAL_1', amount: 2, paymentUrl: '/payment' } })
  const file = new globalThis.File(['test'], 'local.png', { type: 'image/png' })
  await wrapper.get('.upload-area').trigger('drop', { dataTransfer: { files: [file] } })
  await wrapper.get('.upload-btn').trigger('click')
  await flushPromises()
  expect(api.post).toHaveBeenCalledWith('/api/image/create-order', undefined, { auth: 'required' })
  price.isFree = true
  await flushPromises()
  expect(wrapper.get('.pay-return-meta').text()).toContain('LOCAL_1')
  expect(wrapper.find('.pay-return-btn.reopen').exists()).toBe(true)
  await wrapper.get('.pay-return-btn.confirm').trigger('click')
  await flushPromises()
  expect(wrapper.get('.pay-inline-error').text()).toContain('支付确认中')
  await wrapper.get('.pay-return-btn.cancel').trigger('click')
  expect(wrapper.find('.pay-return-banner').exists()).toBe(false)
  expect(api.post).toHaveBeenCalledTimes(1)
})
