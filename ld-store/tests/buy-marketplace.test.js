// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi, afterEach } from 'vitest'
import BuyRequestMarketplace from '@/components/home/BuyRequestMarketplace.vue'
import { fetchMarketplaceBuyRequests } from '@/services/homeMarketplaceService'

vi.mock('@/services/homeMarketplaceService', () => ({ fetchMarketplaceBuyRequests: vi.fn() }))
const { catalog } = vi.hoisted(() => ({
  catalog: {
    categories: [
      { id: 51, name: '主机', icon: '☁️' },
      { id: 31, name: '小店' },
      { id: 22, name: '办公工具', icon: '📐' },
      { id: 15, name: '友情小店' }
    ],
    fetchCategories: vi.fn()
  }
}))
vi.mock('@/stores/catalog', () => ({ useCatalogStore: () => catalog }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ sessionKey: 'guest', trustLevel: 0 }) }))
const empty = { success: true, data: { requests: [], pagination: { total: 0, totalPages: 0 } } }
let wrapper
const button = (text) => wrapper.findAll('button').find((b) => b.text() === text)
async function open() {
  fetchMarketplaceBuyRequests.mockResolvedValue(empty)
  wrapper = mount(BuyRequestMarketplace, {
    global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
  })
  await flushPromises()
}
afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
  vi.resetAllMocks()
})
it('广场无数据时可发布，收藏或其他筛选无结果时支持清除', async () => {
  await open()
  expect(button('清除筛选')).toBeUndefined()
  expect(wrapper.get('[role="status"] a').attributes('href')).toBe('/buy-requests/new')
  await button('已收藏').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('还没有可接单的收藏')
  await button('清除筛选').trigger('click')
  await flushPromises()
  expect(button('已收藏').attributes('aria-pressed')).toBe('false')
  expect(fetchMarketplaceBuyRequests).toHaveBeenLastCalledWith(
    expect.objectContaining({ category: '', quick: '', search: '' })
  )
})
it('按回车搜索取消延后请求，之前的慢请求不能覆盖新筛选', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await open()
  let resolve
  fetchMarketplaceBuyRequests.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    })
  )
  await wrapper.get('input').setValue('  博客 ')
  await wrapper.get('form').trigger('submit')
  expect(fetchMarketplaceBuyRequests).toHaveBeenLastCalledWith(expect.objectContaining({ search: '博客' }))
  const tabs = wrapper.findAll('[aria-label="求购分类"] button')
  expect(tabs.map(tab => tab.get('.tab-text').text())).toEqual(['全部', '主机', '办公工具'])
  expect(tabs[2].text()).toContain('📐')
  await tabs[1].trigger('click')
  expect(fetchMarketplaceBuyRequests).toHaveBeenLastCalledWith(expect.objectContaining({ category: '主机' }))
  await tabs[2].trigger('click')
  expect(fetchMarketplaceBuyRequests).toHaveBeenLastCalledWith(
    expect.objectContaining({ category: '办公工具', page: 1 })
  )
  resolve({
    success: true,
    data: { requests: [{ id: 34, title: '旧结果' }], pagination: { total: 1, totalPages: 1 } }
  })
  await vi.advanceTimersByTimeAsync(500)
  await flushPromises()
  expect(fetchMarketplaceBuyRequests).toHaveBeenCalledTimes(4)
  expect(wrapper.text()).not.toContain('旧结果')
  expect(wrapper.text()).toContain('没有符合条件')
})
