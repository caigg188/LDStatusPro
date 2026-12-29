// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import CornerActionMenu from './CornerActionMenu.vue'
let wrapper
afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it('keeps collapsed actions inert, restores focus on Escape, and routes announcements from the expanded menu', async () => {
  vi.useFakeTimers()
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  await router.isReady()
  wrapper = mount(CornerActionMenu, { attachTo: document.body, global: { plugins: [router] } })
  await vi.advanceTimersByTimeAsync(450)
  expect(wrapper.findAll('.corner-action[inert]')).toHaveLength(4)
  const trigger = wrapper.get('[aria-label="快捷菜单"]')
  await trigger.trigger('click')
  expect(wrapper.findAll('.corner-action[inert]')).toHaveLength(0)
  const link = wrapper.get('[aria-label="公告中心"]')
  link.element.focus()
  await link.trigger('keydown', { key: 'Escape' })
  expect(trigger.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger.element)
  await trigger.trigger('click')
  await link.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/announcements')
  expect(trigger.attributes('aria-expanded')).toBe('false')
})

it('lifts a floating button above filters and returns it when the path clears', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('innerWidth', 360)
  vi.stubGlobal('innerHeight', 640)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  wrapper = mount({
    components: { CornerActionMenu },
    template: '<div><main class="main-content"><button>筛选</button></main><nav class="app-footer"></nav><CornerActionMenu /></div>'
  }, { attachTo: document.body, global: { plugins: [router] } })
  const filter = wrapper.get('main button').element
  const previous = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint')
  try {
    const menu = wrapper.get('.corner-menu').element
    const trigger = wrapper.get('.corner-fab').element
    menu.style.position = 'fixed'
    menu.style.bottom = '72px'
    Object.defineProperty(trigger, 'offsetHeight', { value: 44 })
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({ left: 300, width: 44 })
    vi.spyOn(filter, 'getBoundingClientRect').mockReturnValue({ top: 508 })
    const hits = vi.fn((x, y) => x >= 280 && y >= 508 && y < 552 ? [trigger, filter] : [])
    Object.defineProperty(document, 'elementsFromPoint', { value: hits, configurable: true })
    await vi.advanceTimersByTimeAsync(500)
    expect(menu.style.getPropertyValue('--avoid-lift')).toBe('68px')

    hits.mockReturnValue([])
    window.dispatchEvent(new Event('scroll'))
    await vi.advanceTimersByTimeAsync(32)
    expect(menu.style.getPropertyValue('--avoid-lift')).toBe('0px')
  } finally {
    if (previous) Object.defineProperty(document, 'elementsFromPoint', previous)
    else delete document.elementsFromPoint
  }
})
