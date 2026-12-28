// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, it, expect, vi } from 'vitest'
import BuyRequestDetail from '@/views/BuyRequestDetail.vue'
import BuySessionRecovery from '@/components/buy/BuySessionRecovery.vue'
import { buyLabel } from '@/components/buy/presentation'

const mocks = vi.hoisted(() => ({
  route: { params: { id: '1' }, query: {} },
  confirm: vi.fn(),
  detail: vi.fn(),
  history: vi.fn(),
  messages: vi.fn(),
  recover: vi.fn(),
  read: vi.fn(async () => ({ success: true })),
  send: vi.fn(async () => ({ success: true })),
  receive: vi.fn(),
  replace: vi.fn(async () => {})
}))
vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({ replace: mocks.replace })
}))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ isLoggedIn: true }) }))
vi.mock('@/stores/notificationSummary', () => ({
  useNotificationSummaryStore: () => ({ isRealtimeConnected: true, subscribeEvents: fn => { mocks.receive = fn } })
}))
vi.mock('@/composables/useDialog', () => ({ useDialog: () => ({ confirm: mocks.confirm }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ error: vi.fn(), success: vi.fn() }) }))
vi.mock('@/services/shop/buyRequestService', () => ({
  fetchBuyRequestDetailRequest: mocks.detail,
  fetchBuySessionDetailRequest: mocks.history,
  fetchBuySessionMessagesRequest: mocks.messages,
  reopenBuySessionRequest: mocks.recover,
  markBuySessionReadRequest: mocks.read,
  sendBuySessionMessageRequest: mocks.send
}))

const request = { id: 1, title: '绘制线性图标', status: 'open', flowVersion: 2, details: '说明', budgetPrice: 100 }
const closed = {
  id: 7, role: 'provider', status: 'closed', counterpartyPublicUsername: '买家',
  canSendMessage: false, offer: null, recovery: { state: 'incoming', version: 'first', until: Date.now() + 60000 }
}
const response = data => ({ success: true, data })
let wrapper
async function render(data) {
  mocks.detail.mockResolvedValue(response({ request, ...data }))
  mocks.messages.mockImplementation(async id => response({
    messages: [{ id: 1, senderRole: 'provider', messageType: 'offer', content: '以往报价 ' + id }],
    pagination: {}
  }))
  wrapper = mount(BuyRequestDetail, { global: { stubs: { RouterLink: true } } })
  await flushPromises()
}
afterEach(() => {
  wrapper?.unmount()
  mocks.route.query = {}
  vi.restoreAllMocks()
  vi.clearAllMocks()
})
describe('会话恢复', () => {
  it('只允许接收方确认当前申请，恢复后保留历史报价并要求新报价', async () => {
    await render({ viewerRole: 'provider', session: { ...closed }, canStartSession: true })
    expect(wrapper.text()).not.toContain('发起洽谈与报价')
    expect(wrapper.find('.composer').exists()).toBe(false)
    expect(wrapper.get('.summary .primary').text()).toBe('处理恢复申请')
    await wrapper.get('.summary .primary').trigger('click')
    expect(wrapper.get('.fold').attributes('aria-expanded')).toBe('false')
    mocks.confirm.mockResolvedValue(true)
    mocks.recover.mockResolvedValue(response({ status: 'negotiating' }))
    mocks.detail.mockResolvedValue(response({
      request, viewerRole: 'provider',
      session: { ...closed, recovery: null, canSendMessage: true, status: 'negotiating' }
    }))
    const accept = wrapper.get('.decision .primary')
    await Promise.all([accept.trigger('click'), accept.trigger('click')])
    await flushPromises()
    expect(mocks.recover).toHaveBeenCalledTimes(1)
    expect(mocks.recover).toHaveBeenCalledWith(7, 'accept', 'first')
    expect(wrapper.get('.history').text()).toContain('历史报价')
    expect(wrapper.get('.quote').text()).toContain('我要报价')
    expect(wrapper.find('.composer').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('按原求购预算下单')
  })
  it.each([['incoming', 'decline', '.decision button'], ['available', 'request', '.recovery button']])(
    '%s 提交动作 %s 并按服务端结果刷新', async (state, action, selector) => {
      const data = { viewerRole: 'provider', session: { ...closed, recovery: { state, version: 'first' } } }
      await render(data)
      mocks.confirm.mockResolvedValue(true)
      mocks.recover.mockResolvedValue(response({ status: 'closed' }))
      mocks.detail.mockResolvedValue(response({
        ...data, request, session: { ...closed, recovery: { version: 'next', state: 'pending' } }
      }))
      await wrapper.get(selector).trigger('click')
      await flushPromises()
      expect(mocks.recover).toHaveBeenCalledWith(7, action, 'first')
      expect(wrapper.find('.composer').exists()).toBe(false)
      expect(wrapper.find('.recovery button').exists()).toBe(false)
    }
  )
  it('切换服务方时放弃旧弹窗的确认', async () => {
    const first = { ...closed, role: 'requester', counterpartyPublicUsername: '甲' }
    await render({ viewerRole: 'requester', sessions: [first, { ...first, id: 8, counterpartyPublicUsername: '乙' }] })
    let resolve
    mocks.confirm.mockReturnValue(new Promise(done => { resolve = done }))
    await wrapper.get('.decision .primary').trigger('click')
    await wrapper.findAll('.choices button')[1].trigger('click')
    resolve(true)
    await flushPromises()
    expect(mocks.recover).not.toHaveBeenCalled()
    expect(wrapper.get('.thread header').text()).toContain('乙')
  })
  it.each(['24', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'])('从历史链接 %s 打开原会话', async session => {
    mocks.route.query = { session }
    const history = { ...closed, id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', recovery: null }
    mocks.history.mockResolvedValue(response({ request, session: history }))
    await render({ viewerRole: 'provider', session: { ...closed } })
    expect(mocks.history).toHaveBeenCalledWith(session === '24' ? 24 : session, undefined, request.id)
    expect(wrapper.get('.history').text()).toContain(history.id)
    expect(wrapper.find('.decision').exists()).toBe(false)
    expect(wrapper.text()).toContain('查看最新洽谈')
    expect(wrapper.get('.fold').attributes('aria-expanded')).toBe('false')
  })
  it.each(['expired', 'pending', 'declined', 'cooldown'])('%s 无重复申请操作', state => {
    const session = { ...closed, recovery: { ...closed.recovery, state } }
    wrapper = mount(BuySessionRecovery, { props: { session, now: Date.now() } })
    expect(wrapper.find('button').exists()).toBe(false)
    if (state === 'pending') expect(buyLabel(session)).toContain('等待对方')
  })
  it('后台页加载不消除未读，回到前台只确认已显示的游标', async () => {
    const visibility = vi.spyOn(globalThis.document, 'visibilityState', 'get').mockReturnValue('hidden')
    await render({ viewerRole: 'provider', session: { ...closed } })
    expect(mocks.read).not.toHaveBeenCalled()
    visibility.mockReturnValue('visible')
    globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange'))
    await flushPromises()
    expect(mocks.read).toHaveBeenCalledWith(7, 1)
    mocks.receive({ type: 'buy-message.created', data: { sessionId: 7 } })
    await flushPromises()
    expect(mocks.read).toHaveBeenCalledTimes(1)
  })
  it('翻历史期间的恢复通知触发增量补查，按服务端游标顺序读到最新消息', async () => {
    await render({ viewerRole: 'provider', session: { ...closed } })
    mocks.messages.mockResolvedValueOnce(response({
      messages: [{id: 2, content: '已申请', createdAt: 123}], pagination: { hasMoreBefore: true }
    }))
    await wrapper.vm.loadMessages(true)
    let release
    mocks.messages.mockReturnValueOnce(new Promise(done => { release = done }))
    const history = wrapper.vm.loadOlderMessages()
    mocks.receive({ type: 'buy-message.created', data: { sessionId: 7 } })
    mocks.messages.mockResolvedValueOnce(response({
      session: { ...closed, status: 'negotiating', recovery: null, canSendMessage: true, roundVersion: 'next' },
      messages: [{id: 3, messageType: 'recovery_accepted', content: '已恢复', createdAt: 120}],
      pagination: { latestMessageId: 3 }
    }))
    release(response({ messages: [{id: 1, content: '早期记录', createdAt: 118}], pagination: {} }))
    await history
    await flushPromises()
    expect(mocks.messages).toHaveBeenLastCalledWith(7, expect.objectContaining({ sinceId: 2 }))
    expect(wrapper.get('.history').text()).toMatch(/早期记录.*已申请.*已恢复/)
    expect(mocks.read).toHaveBeenLastCalledWith(7, 3)
    await wrapper.get('.composer input').setValue('确认新的交付细节')
    await wrapper.get('.composer').trigger('submit')
    await flushPromises()
    expect(mocks.send).toHaveBeenCalledWith(7, '确认新的交付细节', 'next')
  })
  it('历史会话不存在时不自动打开另一人的洽谈或确认其已读', async () => {
    mocks.route.query = { session: '25' }
    mocks.history.mockResolvedValue({ success: false, status: 404 })
    await render({ viewerRole: 'requester', sessions: [{ ...closed, role:'requester' }] })
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.messages).not.toHaveBeenCalled()
    expect(wrapper.find('.decision').exists()).toBe(false)
    expect(wrapper.text()).toContain('无法打开指定会话')
  })
  it('会话在屏幕下方或正在查看旧消息时保留未读，滑到末尾再回执', async () => {
    const visibility = vi.spyOn(globalThis.document, 'visibilityState', 'get').mockReturnValue('hidden')
    await render({ viewerRole: 'provider', session: { ...closed } })
    const history = wrapper.get('.history')
    const bounds = vi.spyOn(history.element, 'getBoundingClientRect').mockReturnValue({ bottom: globalThis.window.innerHeight + 100 })
    visibility.mockReturnValue('visible')
    globalThis.window.dispatchEvent(new globalThis.Event('scroll'))
    expect(mocks.read).not.toHaveBeenCalled()
    bounds.mockReturnValue({ bottom: 300 })
    Object.defineProperty(history.element, 'scrollHeight', {value: 600})
    await history.trigger('scroll')
    expect(mocks.read).not.toHaveBeenCalled()
    await wrapper.get('.summary .primary').trigger('click')
    await flushPromises()
    expect(history.element.scrollTop).toBe(600)
    expect(mocks.read).toHaveBeenCalledWith(7, 1)
  })
  it('买家停留在刚发布的详情时，收到首条洽谈通知会加载记录', async () => {
    await render({ viewerRole: 'requester', sessions: [] })
    mocks.detail.mockResolvedValue(response({request, viewerRole: 'requester', sessions: [
      { ...closed, role: 'requester', status: 'negotiating', recovery: null, canSendMessage: true }
    ]}))
    mocks.receive({ type: 'buy-message.created', data: { sessionId: 7 } })
    await flushPromises()
    expect(wrapper.get('.history').text()).toContain('以往报价 7')
  })
  it('重审撤回访问后不继续展示旧的报价和发送入口', async () => {
    await render({ viewerRole: 'provider', session: { ...closed, status:'negotiating', canSendMessage:true, recovery:null } })
    mocks.messages.mockResolvedValueOnce({ success:false, status:404 })
    mocks.detail.mockResolvedValueOnce({ success:false, status:404, error:'暂不可见' })
    mocks.receive({type:'buy-message.created',data:{sessionId:7}})
    await flushPromises()
    expect(wrapper.text()).toContain('暂时不可见')
    expect(wrapper.find('.quote').exists()).toBe(false)
    expect(wrapper.find('.composer').exists()).toBe(false)
  })
  it('申请到期即移除确认入口', async () => {
    wrapper = mount(BuySessionRecovery, { props: { session: closed, now: Date.now() } })
    expect(wrapper.find('.decision').exists()).toBe(true)
    await wrapper.setProps({ now: closed.recovery.until })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
