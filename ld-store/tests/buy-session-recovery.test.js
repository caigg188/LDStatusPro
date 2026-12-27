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
  replace: vi.fn(async () => {})
}))
vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({ replace: mocks.replace })
}))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ isLoggedIn: true }) }))
vi.mock('@/stores/notificationSummary', () => ({
  useNotificationSummaryStore: () => ({ isRealtimeConnected: true, subscribeEvents: vi.fn() })
}))
vi.mock('@/composables/useDialog', () => ({ useDialog: () => ({ confirm: mocks.confirm }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ error: vi.fn(), success: vi.fn() }) }))
vi.mock('@/services/shop/buyRequestService', () => ({
  fetchBuyRequestDetailRequest: mocks.detail,
  fetchBuySessionDetailRequest: mocks.history,
  fetchBuySessionMessagesRequest: mocks.messages,
  reopenBuySessionRequest: mocks.recover,
  markBuySessionReadRequest: vi.fn()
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
  it('申请到期即移除确认入口', async () => {
    wrapper = mount(BuySessionRecovery, { props: { session: closed, now: Date.now() } })
    expect(wrapper.find('.decision').exists()).toBe(true)
    await wrapper.setProps({ now: closed.recovery.until })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
