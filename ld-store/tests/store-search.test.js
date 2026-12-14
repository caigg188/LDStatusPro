// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import HeaderSearch from '../src/components/layout/HeaderSearch.vue'
import Search from '../src/views/Search.vue'
import { clearSearchHistory, loadSearchHistory, saveSearchHistory } from '../src/utils/search'
import { storage } from '../src/utils/storage'

const mocks = vi.hoisted(() => ({
  user: { isLoggedIn: true },
  catalog: { inStockOnly: false, searchProducts: vi.fn(), setInStockOnly: vi.fn() },
  suggestions: vi.fn(),
  record: vi.fn()
}))
vi.mock('@/stores/user', () => ({ useUserStore: () => mocks.user }))
vi.mock('@/stores/catalog', () => ({ useCatalogStore: () => mocks.catalog }))
vi.mock('@/services/shop/discoveryService', () => ({
  fetchSearchSuggestionsRequest: mocks.suggestions, recordSearchOutcome: mocks.record
}))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ error: vi.fn() }) }))

let wrapper, router
const products = { success: true, data: { products: [{ id: 10 }], pagination: { total: 1, hasMore: false } } }
const suggestions = (...items) => ({ success: true, data: { suggestions: items.map(value => ({ label: value, value, type: 'query' })) } })

async function start(path) {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
      { path: '/search', name: 'Search', component: Search }
    ]
  })
  await router.push(path)
  await router.isReady()
  return mountShell()
}

async function mountShell() {
  wrapper = mount({ components: { HeaderSearch }, template: '<HeaderSearch /><router-view />' }, {
    global: { plugins: [router], stubs: { ProductCard: true, EmptyState: true, LoadMore: true } }
  })
  await flushPromises()
  return wrapper.get('[role=combobox]')
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.user.isLoggedIn = true
  mocks.catalog.searchProducts.mockResolvedValue(products)
  mocks.suggestions.mockResolvedValue(suggestions('热词'))
  clearSearchHistory(storage)
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

describe('页头搜索与结果页', () => {
  it('首次路由就绪时保留已经在页头输入的关键词', async () => {
    const ready = Promise.withResolvers()
    const history = createMemoryHistory()
    history.push('/search')
    router = createRouter({
      history, routes: [{ path: '/search', name: 'Search', component: Search }]
    })
    router.beforeResolve(() => ready.promise)
    const input = await mountShell()
    expect(wrapper.find('.search-page').exists()).toBe(false)
    await input.setValue('pagination-fixture')
    ready.resolve()
    await router.isReady()
    await flushPromises()
    expect(input.element.value).toBe('pagination-fixture')
    await wrapper.get('.header-search').trigger('submit')
    await flushPromises()
    expect(mocks.catalog.searchProducts).toHaveBeenCalledWith('pagination-fixture', expect.objectContaining({ page: 1 }))
    expect(router.currentRoute.value.query.q).toBe('pagination-fixture')
  })

  it('只在提交后查询，保留原词，取消编辑、清空、后退均跟随网址', async () => {
    const input = await start('/')
    await input.setValue('  codex  ')
    expect(mocks.catalog.searchProducts).not.toHaveBeenCalled()
    await wrapper.get('.header-search').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/search?q=codex')
    expect(wrapper.findAll('[role=combobox]')).toHaveLength(1)
    expect(input.element.value).toBe('codex')
    expect(wrapper.find('#search-panel').exists()).toBe(false)
    await input.setValue('未提交')
    await input.trigger('keydown', { key: 'Escape' })
    expect(input.element.value).toBe('codex')
    expect(mocks.catalog.searchProducts).toHaveBeenCalledOnce()
    expect(loadSearchHistory(storage)).toEqual(['codex'])
    await wrapper.get('.clear-btn').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/search')
    expect(wrapper.get('.past-list').text()).toContain('codex')
    expect(wrapper.find('#search-panel').exists()).toBe(false)
    await wrapper.get('.remove-one').trigger('click')
    expect(loadSearchHistory(storage)).toEqual([])
    router.back()
    await flushPromises()
    expect(input.element.value).toBe('codex')
    expect(mocks.catalog.searchProducts).toHaveBeenCalledTimes(2)
  })

  it('去掉过期联想和重复项，方向键选中后提交', async () => {
    const input = await start('/search?q=first')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const late = Promise.withResolvers()
    mocks.suggestions.mockReturnValueOnce(late.promise).mockResolvedValueOnce(suggestions('next', 'next plus'))
    await input.setValue('stale')
    await vi.advanceTimersByTimeAsync(150)
    await input.setValue('next')
    await vi.advanceTimersByTimeAsync(150)
    late.resolve(suggestions('stale result'))
    await flushPromises()
    expect(wrapper.findAll('[role=option]')).toHaveLength(2)
    expect(wrapper.get('#search-panel').text()).not.toContain('stale')
    expect(mocks.catalog.searchProducts).toHaveBeenCalledOnce()
    await input.trigger('keydown', { key: 'ArrowUp' })
    await wrapper.get('.header-search').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBe('next plus')
    expect(mocks.record).toHaveBeenLastCalledWith(expect.objectContaining({ query: 'next plus', reformulation: true }))
  })

  it('热搜与历史都可以发起搜索，价格双向排序，反向区间归一，筛选不写历史', async () => {
    saveSearchHistory(storage, '曾经搜过')
    await start('/search')
    await wrapper.get('.past-list .truncate').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBe('曾经搜过')
    await router.push('/search')
    await wrapper.get('.top-list button').trigger('click')
    await flushPromises()
    const price = wrapper.findAll('.sortline button')[2]
    await price.trigger('click')
    expect(price.attributes('aria-pressed')).toBe('true')
    expect(mocks.catalog.searchProducts).toHaveBeenLastCalledWith('热词', expect.objectContaining({ sort: 'price_asc' }))
    await price.trigger('click')
    await wrapper.get('.toggle').trigger('click')
    await wrapper.get('[aria-label="最低折后价"]').setValue('150')
    await wrapper.get('[aria-label="最高折后价"]').setValue('50')
    await wrapper.get('.range').trigger('submit')
    expect(mocks.catalog.searchProducts).toHaveBeenLastCalledWith('热词', expect.objectContaining({
      sort: 'price_desc', priceMin: 50, priceMax: 150
    }))
    expect(loadSearchHistory(storage)).toEqual(['热词', '曾经搜过'])
  })

  it('直接到搜索页的访客不会请求商品、历史或联想', async () => {
    mocks.user.isLoggedIn = false
    const input = await start('/search?q=private')
    expect(input.element.disabled).toBe(true)
    expect(wrapper.find('.search-login-gate').exists()).toBe(true)
    expect(mocks.catalog.searchProducts).not.toHaveBeenCalled()
    expect(mocks.suggestions).not.toHaveBeenCalled()
    expect(loadSearchHistory(storage)).toEqual([])
  })
})
