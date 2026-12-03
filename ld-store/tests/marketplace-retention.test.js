// @vitest-environment jsdom
import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import { createPinia } from 'pinia'
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import StoresMarketplace from '../src/components/home/StoresMarketplace.vue'
import HotboardMarketplace from '../src/components/home/HotboardMarketplace.vue'
import { fetchMarketplaceHotboard, fetchMarketplaceShops } from '../src/services/homeMarketplaceService'

vi.mock('../src/services/homeMarketplaceService', () => ({ fetchMarketplaceShops: vi.fn(), fetchMarketplaceHotboard: vi.fn() }))

function deferred() {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

describe('marketplace retention boundaries', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('does not let an older store-list response overwrite the latest filter', async () => {
    const first = deferred()
    const second = deferred()
    fetchMarketplaceShops.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)

    const wrapper = shallowMount(StoresMarketplace, {
      global: {
        plugins: [createPinia()],
        stubs: {
          ShopCard: { props: ['shop'], template: '<div class="shop-stub">{{ shop.name }}</div>' },
          Skeleton: true,
          EmptyState: true,
          RouterLink: true
        }
      }
    })
    await wrapper.get('.stores-tag-btn').trigger('click')
    second.resolve({ success: true, data: { shops: [{ id: 2, name: 'latest' }], pagination: { total: 1, totalPages: 1 } } })
    await flushPromises()
    first.resolve({ success: true, data: { shops: [{ id: 1, name: 'stale' }], pagination: { total: 1, totalPages: 1 } } })
    await flushPromises()

    expect(wrapper.text()).toContain('latest')
    expect(wrapper.text()).not.toContain('stale')
    wrapper.unmount()
  })

  it('keeps browsing lists in the session-scoped route cache', () => {
    const appSource = readFileSync('src/App.vue', 'utf8')
    expect(appSource).toContain("ref(['Home', 'Category', 'SearchResults', 'MyFavorites'])")
    expect(appSource).not.toContain("'ProductDetail'")
  })

  it('restarts a cancelled hotboard load on return and ignores the old response', async () => {
    const first = deferred()
    const second = deferred()
    fetchMarketplaceHotboard.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const visible = ref(true)
    const otherTab = defineComponent(() => () => h('div'))
    const wrapper = mount(defineComponent(() => () => h(KeepAlive, null, {
      default: () => h(visible.value ? HotboardMarketplace : otherTab)
    })), { global: { stubs: { RouterLink: true } } })
    try {
      expect(fetchMarketplaceHotboard).toHaveBeenCalledTimes(1)
      visible.value = false
      await nextTick()
      expect(fetchMarketplaceHotboard.mock.calls[0][0].signal.aborted).toBe(true)
      visible.value = true
      await nextTick()
      expect(fetchMarketplaceHotboard).toHaveBeenCalledTimes(2)
      second.resolve({ success: true, data: { trustLevel: 2, totalStats: { totalViews: 27 } } })
      await flushPromises()
      first.resolve({ success: true, data: { trustLevel: 1, totalStats: { totalViews: 3 } } })
      await flushPromises()
      expect(wrapper.get('.hotboard-hero-stat-value').text()).toBe('27')
      visible.value = false
      await nextTick()
      visible.value = true
      await nextTick()
      expect(fetchMarketplaceHotboard).toHaveBeenCalledTimes(2)
    } finally {
      wrapper.unmount()
    }
  })
})
