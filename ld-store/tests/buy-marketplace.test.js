// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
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
function results(ids, totalPages = 2) {
  return {
    success: true,
    data: {
      requests: ids.map(id => ({ id, title: `需求 ${id}`, category: '主机', budgetPrice: 20 })),
      pagination: { total: 3, totalPages }
    }
  }
}
async function open(first = empty, component = BuyRequestMarketplace) {
  fetchMarketplaceBuyRequests.mockResolvedValue(first)
  wrapper = mount(component, {
    global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
  })
  await flushPromises()
}
afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})
it('首屏和切换分类时只展示不可交互的骨架，首屏失败可重试', async () => {
  const first = Promise.withResolvers()
  await open(first.promise)
  expect(wrapper.get('[role="status"]').attributes('aria-label')).toBe('正在加载求购')
  const skeleton = wrapper.get('.skeleton-shine[aria-hidden="true"]')
  expect(skeleton.findAll('.buy-placeholder').length).toBeGreaterThan(1)
  expect(skeleton.find('a, button, [tabindex]').exists()).toBe(false)
  expect(wrapper.get('.summary-placeholder').attributes('aria-hidden')).toBe('true')
  expect(wrapper.text()).not.toContain('可接单')
  expect(wrapper.text()).not.toContain('暂时还没有公开的求购')
  expect(wrapper.find('.load-more').exists()).toBe(false)
  first.resolve({ success: false, error: '暂时不可用' })
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('暂时不可用')
  fetchMarketplaceBuyRequests.mockResolvedValueOnce(results([1, 2]))
  await button('重试').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('.buy-card')).toHaveLength(2)
  expect(wrapper.find('.summary-placeholder, .buy-placeholder').exists()).toBe(false)
  expect(wrapper.get('.market-summary .b-muted').text()).toBe('可接单 3 条')
  const filtered = Promise.withResolvers()
  fetchMarketplaceBuyRequests.mockReturnValueOnce(filtered.promise)
  await wrapper.findAll('.category-filter button')[1].trigger('click')
  expect(wrapper.find('.skeleton-shine').exists()).toBe(true)
  expect(wrapper.find('.buy-card, .load-more').exists()).toBe(false)
  filtered.resolve(empty)
  await flushPromises()
  expect(wrapper.text()).toContain('没有符合条件的求购')
})
it('短列表只保留维持当前滚动位置所需的高度，回到顶部重新加载后释放', async () => {
  const first = Promise.withResolvers()
  await open(first.promise)
  const panel = wrapper.element
  vi.stubGlobal('scrollY', 250)
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ height: 900 })
  vi.spyOn(panel.ownerDocument.documentElement, 'scrollHeight', 'get').mockReturnValue(1550)
  vi.spyOn(panel.ownerDocument.documentElement, 'clientHeight', 'get').mockReturnValue(1060)
  try {
    first.resolve(empty)
    await flushPromises()
    expect(panel.style.minHeight).toBe('660px')

    vi.stubGlobal('scrollY', 0)
    fetchMarketplaceBuyRequests.mockResolvedValueOnce(results([1]))
    await wrapper.findAll('.category-filter button')[1].trigger('click')
    await flushPromises()
    expect(panel.style.minHeight).toBe('')
  } finally {
    vi.restoreAllMocks()
  }
})
it('触底只请求一次，叠卡加载不清空列表，失败重试同页并按 ID 去重', async () => {
  let fire
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback }
    observe(target) { fire = () => this.callback([{ target, isIntersecting: true }]) }
    disconnect() {}
  })
  await open(results([1, 2]))
  const next = Promise.withResolvers()
  fetchMarketplaceBuyRequests.mockReturnValueOnce(next.promise)
  fire()
  fire()
  await nextTick()
  expect(fetchMarketplaceBuyRequests).toHaveBeenCalledTimes(2)
  expect(wrapper.findAll('.buy-card')).toHaveLength(2)
  expect(wrapper.find('.skeleton-shine').exists()).toBe(false)
  expect(wrapper.get('.cards').attributes('aria-busy')).toBe('true')
  expect(wrapper.get('.load-more-btn').element.disabled).toBe(true)
  expect(wrapper.get('.catalog-loading').attributes('aria-label')).toBe('正在加载求购')
  expect(wrapper.findAll('.mini-card')).toHaveLength(3)
  next.resolve({ success: false, error: '加载失败' })
  await flushPromises()
  fire()
  expect(fetchMarketplaceBuyRequests).toHaveBeenCalledTimes(2)
  expect(wrapper.findAll('.buy-card')).toHaveLength(2)
  expect(wrapper.get('.load-more').text()).toContain('加载失败')
  fetchMarketplaceBuyRequests.mockResolvedValueOnce(results([2, 3]))
  await button('重试').trigger('click')
  await flushPromises()
  const calls = fetchMarketplaceBuyRequests.mock.calls.map(([arg]) => arg)
  expect(calls.map(arg => arg.page)).toEqual([1, 2, 2])
  expect(new Set(calls.map(arg => arg.sortSeed)).size).toBe(1)
  expect(wrapper.findAll('.buy-card-title').map(el => el.text())).toEqual(['需求 1', '需求 2', '需求 3'])
  expect(wrapper.get('.loaded-all').text()).toBe('已加载全部')
  fetchMarketplaceBuyRequests.mockResolvedValueOnce(results([4]))
  await button('换一批').trigger('click')
  await flushPromises()
  expect(fetchMarketplaceBuyRequests.mock.lastCall[0]).toMatchObject({ page: 1, sort: 'batch' })
  expect(fetchMarketplaceBuyRequests.mock.lastCall[0].sortSeed).not.toBe(calls[0].sortSeed)
  expect(wrapper.get('.buy-card-title').text()).toBe('需求 4')
})
it('离开广场中止追加，回来保留已加载的页，筛选后丢弃迟到的结果', async () => {
  const visible = ref(true)
  const host = defineComponent({
    setup: () => () => h(KeepAlive, {}, { default: () => visible.value ? h(BuyRequestMarketplace) : h('div') })
  })
  await open(results([1], 3), host)
  fetchMarketplaceBuyRequests.mockResolvedValueOnce(results([2], 3))
  await button('加载更多').trigger('click')
  await flushPromises()
  const interrupted = Promise.withResolvers()
  fetchMarketplaceBuyRequests.mockReturnValueOnce(interrupted.promise)
  await button('加载更多').trigger('click')
  visible.value = false
  await nextTick()
  expect(fetchMarketplaceBuyRequests.mock.lastCall[0].signal.aborted).toBe(true)
  visible.value = true
  await flushPromises()
  expect(wrapper.findAll('.buy-card')).toHaveLength(2)
  const late = Promise.withResolvers()
  fetchMarketplaceBuyRequests.mockReturnValueOnce(late.promise)
  await button('加载更多').trigger('click')
  fetchMarketplaceBuyRequests.mockResolvedValueOnce(results([4], 1))
  await button('即将截止').trigger('click')
  late.resolve(results([3], 3))
  interrupted.resolve(results([3], 3))
  await flushPromises()
  expect(fetchMarketplaceBuyRequests.mock.calls.map(([arg]) => arg.page)).toEqual([1, 2, 3, 3, 1])
  expect(wrapper.get('.buy-card-title').text()).toBe('需求 4')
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
