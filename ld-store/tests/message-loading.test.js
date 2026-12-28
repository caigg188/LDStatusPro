// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { useNotificationSummaryStore } from '../src/stores/notificationSummary'
import MyBuyChats from '../src/views/MyBuyChats.vue'

const mocks = vi.hoisted(() => ({ system: vi.fn(), buy: vi.fn(), toast: vi.fn() }))
vi.mock('@/services/shop/messageService', () => ({ fetchSystemMessagesRequest: mocks.system }))
vi.mock('@/services/shop/conversationService', () => ({ fetchMyConversations: mocks.buy }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ error: mocks.toast }) }))

const response = (messages = [], totalUnread = 0) => ({
  success: true, data: { messages, conversations: [], summary: { totalUnread } }
})
let wrapper, store, dispatch, stop

function start({ synced = false } = {}) {
  const pinia = createPinia()
  store = useNotificationSummaryStore(pinia)
  if (synced) {
    store.lastSuccessfulSyncAt = Date.now()
    store.setSystemUnread(4)
  }
  stop = vi.fn()
  vi.spyOn(store, 'subscribeEvents').mockImplementation(handler => {
    dispatch = handler
    return stop
  })
  wrapper = mount(MyBuyChats, {
    global: {
      plugins: [pinia],
      stubs: { AppSelect: true, LiquidTabs: true, EmptyState: true, ExpandableText: true }
    }
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.system.mockResolvedValue(response())
  mocks.buy.mockResolvedValue(response())
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('消息首屏与实时更新', () => {
  it('分开等待两类未读数，切换到预加载中的空列表不重发请求', async () => {
    const system = Promise.withResolvers()
    const buy = Promise.withResolvers()
    mocks.system.mockReturnValueOnce(system.promise)
    mocks.buy.mockReturnValueOnce(buy.promise)
    start()
    expect(wrapper.findAll('.summary-value .list-placeholder')).toHaveLength(3)
    expect(wrapper.findAll('.system-card.message-placeholder')).toHaveLength(5)
    expect(wrapper.find('.message-placeholder button').exists()).toBe(false)
    system.resolve(response([], 2))
    await flushPromises()
    expect(wrapper.findAll('.summary-value .list-placeholder')).toHaveLength(2)
    expect(wrapper.findAll('.summary-value')[1].text()).toBe('2')
    wrapper.getComponent({ name: 'LiquidTabs' }).vm.$emit('update:modelValue', 'buy')
    await flushPromises()
    expect(wrapper.findAll('.session-card.message-placeholder')).toHaveLength(4)
    expect(mocks.buy).toHaveBeenCalledOnce()
    buy.resolve(response([], 3))
    await flushPromises()
    expect(wrapper.find('.message-placeholder').exists()).toBe(false)
    expect(wrapper.findAll('.summary-value').map(e => e.text())).toEqual(['5', '2', '3'])
    expect(wrapper.find('empty-state-stub').exists()).toBe(true)
  })

  it('后台收到恢复申请和跨标签已读都更新列表，筛选数量不会覆盖全局会话数', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const visibility = vi.spyOn(globalThis.document, 'visibilityState', 'get').mockReturnValue('visible')
    const reply = totalUnread => ({success:true, data:{
      conversations: [], summary:{totalUnread, totalSessions:8, sessionsWithUnread:totalUnread}, pagination:{total:1}
    }})
    mocks.buy.mockResolvedValueOnce(reply(0)).mockResolvedValueOnce(reply(1)).mockResolvedValueOnce(reply(0))
    start()
    await flushPromises()
    wrapper.getComponent({ name: 'LiquidTabs' }).vm.$emit('update:modelValue', 'buy')
    await flushPromises()
    visibility.mockReturnValue('hidden')
    dispatch({type:'buy-message.created'})
    await vi.advanceTimersByTimeAsync(160)
    expect(mocks.buy).toHaveBeenCalledTimes(1)
    visibility.mockReturnValue('visible')
    globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(160)
    expect(store.buyChatUnread).toBe(1)
    expect(store.totalSessions).toBe(8)
    store.setBuyChatSummary({ totalUnread:0, sessionsWithUnread:0, totalSessions:8 })
    await vi.advanceTimersByTimeAsync(300)
    expect(mocks.buy).toHaveBeenCalledTimes(3)
    expect(store.buyChatUnread).toBe(0)
  })
  it('慢列表响应不覆盖较新的实时摘要', async () => {
    const stale = Promise.withResolvers()
    mocks.buy.mockReturnValueOnce(stale.promise)
    start()
    await flushPromises()
    store.lastSuccessfulSyncAt = Date.now()
    store.setBuyChatSummary({ totalUnread:2, sessionsWithUnread:1, totalSessions:8 })
    stale.resolve(response([],0))
    await flushPromises()
    expect(store.buyChatUnread).toBe(2)
    expect(store.totalSessions).toBe(8)
  })

  it('请求失败显示重试入口，已获取的摘要不闪回骨架', async () => {
    mocks.system.mockResolvedValueOnce({ success: false, error: '消息暂时不可用' })
    start({ synced: true })
    expect(wrapper.get('.summary-value').text()).toBe('4')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('消息暂时不可用')
    expect(wrapper.find('empty-state-stub').exists()).toBe(false)
    await wrapper.get('[role=alert] button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.summary-value').text()).toBe('0')
    expect(wrapper.find('empty-state-stub').exists()).toBe(true)
  })

  it('后台刷新保留当前卡片，旧响应不能覆盖新查询或未读数', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const stale = Promise.withResolvers()
    mocks.system.mockResolvedValueOnce(response([{ id: 1, title: '原消息' }], 1))
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(response([{ id: 3, title: '新结果' }], 2))
    start()
    await flushPromises()
    dispatch({ type: 'system-message.changed' })
    await vi.advanceTimersByTimeAsync(130)
    expect(mocks.system).toHaveBeenCalledTimes(2)
    expect(wrapper.get('.system-title').text()).toBe('原消息')
    expect(wrapper.find('.message-placeholder').exists()).toBe(false)
    await wrapper.get('.toolbar-input').setValue('新结果')
    await wrapper.get('.toolbar-search-btn').trigger('click')
    await flushPromises()
    stale.resolve(response([{ id: 2, title: '过期结果' }], 9))
    await flushPromises()
    expect(wrapper.get('.system-title').text()).toBe('新结果')
    expect(store.systemUnread).toBe(2)
    wrapper.unmount()
    wrapper = null
    expect(stop).toHaveBeenCalledOnce()
  })
})
