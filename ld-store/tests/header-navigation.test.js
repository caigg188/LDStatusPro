// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppHeader from '../src/components/layout/AppHeader.vue'

vi.mock('@/stores/user', () => ({
  useUserStore: () => ({ isLoggedIn: true, username: 'buyer', currentUser: { name: '买家' } })
}))

describe('首屏内容慢于导航栏加载', () => {
  it.each([
    [1280, '[aria-controls="header-user-menu"]'],
    [390, '[aria-label="更多选项"]']
  ])('%ipx 下保留已打开的菜单，后续切页时收起', async (width, selector) => {
    const history = createMemoryHistory()
    history.replace('/product/7')
    const router = createRouter({
      history,
      routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }]
    })
    const initial = Promise.withResolvers()
    router.beforeResolve(() => initial.promise)
    vi.stubGlobal('innerWidth', width)
    const wrapper = mount(AppHeader, {
      global: {
        plugins: [createPinia(), router],
        stubs: { HeaderSearch: true, StoreLogo: true, AvatarImage: true, ThemeToggle: true, RouterLink: true }
      }
    })
    try {
      const trigger = wrapper.get(selector)
      await trigger.trigger('click')
      expect(trigger.attributes('aria-expanded')).toBe('true')
      initial.resolve()
      await router.isReady()
      expect(router.currentRoute.value.fullPath).toBe('/product/7')
      expect(trigger.attributes('aria-expanded')).toBe('true')
      if (width === 1280) expect(wrapper.get('.dropdown-item.logout').isVisible()).toBe(true)
      await router.push('/user/orders')
      expect(trigger.attributes('aria-expanded')).toBe('false')
    } finally {
      initial.resolve()
      wrapper.unmount()
      vi.unstubAllGlobals()
    }
  })
})
