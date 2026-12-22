// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mount, flushPromises } from '@vue/test-utils'
import Docs from '@/views/Docs.vue'
import { HELP_ARTICLES } from '@/config/helpCenter'

it('正文延迟加载后只定位当前退款章节，同一篇文章的锚点仍可切换', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/docs/:section', component: Docs }, { path: '/:rest(.*)*', component: {} }]
  })
  await router.push('/docs/refunds#credit-proof')
  const section = HELP_ARTICLES.find(item => item.id === 'refunds')
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  vi.spyOn(section, 'loader').mockReturnValue(pending)
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
  const scrolled = []
  const original = globalThis.Element.prototype.scrollIntoView
  globalThis.Element.prototype.scrollIntoView = function () { scrolled.push(this.id) }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  let wrapper
  try {
    wrapper = mount(Docs, { attachTo: globalThis.document.body, global: { plugins: [router] } })
    await nextTick()
    vi.advanceTimersByTime(500)
    expect(scrolled).toEqual([])
    finish({ render: () => h('div', { class: 'doc-content' }, [
      h('h2', { id: 'credit-proof' }, '提交凭据'),
      h('h2', { id: 'application-window' }, '退款期')
    ]) })
    await flushPromises()
    await nextTick()
    vi.advanceTimersByTime(100)
    expect(scrolled).toEqual(['credit-proof'])
    await router.push('/docs/refunds#application-window')
    await nextTick()
    vi.advanceTimersByTime(100)
    expect(scrolled).toEqual(['credit-proof', 'application-window'])
    await router.push('/docs/refunds#credit-proof')
    await nextTick()
    wrapper.unmount()
    wrapper = null
    vi.advanceTimersByTime(100)
    expect(scrolled).toHaveLength(2)
  } finally {
    wrapper?.unmount()
    if (original) globalThis.Element.prototype.scrollIntoView = original
    else delete globalThis.Element.prototype.scrollIntoView
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})
