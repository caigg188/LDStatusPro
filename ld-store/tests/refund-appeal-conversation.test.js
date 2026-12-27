// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import AppealConversation from '@/components/order/AppealConversation.vue'
import { replyToRefundAppeal } from '@/services/shop/refundService'

vi.mock('@/services/shop/refundService', () => ({ replyToRefundAppeal: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: vi.fn() }) }))

describe('订单申诉会话', () => {
  it.each(['buyer', 'seller'])('%s 视角仅本人靠右，三方身份和输入框收件人保持一致', async role => {
    const messages = [
      { id: 1, actorType: 'buyer', actorName: '@spring', message: '请问进度？' },
      { id: 2, actorType: 'admin', actorName: 'private-admin', message: '请双方核实。' },
      { id: 3, actorType: 'seller', actorName: 'river', message: '已经核实。' }
    ].map(event => ({ ...event, createdAt: '2026-12-27T01:41:00Z' }))
    const wrapper = mount(AppealConversation, { props: { role, messages, orderNo: 'TEST-1', version: '3' } })
    const [buyer, platform, seller] = wrapper.findAll('li')
    expect(buyer.classes()).toContain('buyer')
    expect(seller.classes()).toContain('seller')
    expect(buyer.get('strong').text()).toContain('@spring')
    expect(buyer.text()).not.toContain('@@spring')
    expect(seller.get('strong').text()).toContain('@river')
    expect(platform.get('strong').text()).toBe('平台')
    expect(wrapper.text()).not.toContain('private-admin')
    expect(wrapper.findAll('li.own')).toHaveLength(1)
    expect(wrapper.get('.own').classes()).toContain(role)
    expect(wrapper.get('.own .self').text()).toBe('我')
    expect(wrapper.get('time').text()).toBe('12/27 09:41')
    expect(wrapper.get('time').attributes('title')).toBe('2026-12-27 09:41')
    expect(wrapper.get('textarea').attributes('placeholder')).toContain(role === 'buyer' ? '卖家和平台' : '买家和平台')
    await wrapper.get('textarea').setValue('回复草稿')
    expect(wrapper.text()).toContain('请勿发送密钥、卡密或个人隐私')
    wrapper.unmount()
  })

  it('展开并收起历史时按原顺序保留最近三条和草稿，刷新只发出刷新事件', async () => {
    const messages = Array.from({ length: 5 }, (_, i) => ({ id: i, actorType: 'seller', message: '回复' + i }))
    const wrapper = mount(AppealConversation, { props: { role: 'buyer', messages, orderNo: 'TEST-1', version: '4' } })
    const shown = () => wrapper.findAll('li p').map(p => p.text())
    expect(shown()).toEqual(['回复2', '回复3', '回复4'])
    await wrapper.get('textarea').setValue('还没写完')
    await wrapper.get('.older').trigger('click')
    expect(wrapper.get('.older').attributes('aria-expanded')).toBe('true')
    expect(shown()).toEqual(messages.map(m => m.message))
    await wrapper.get('.older').trigger('click')
    await wrapper.get('.refresh').trigger('click')
    expect(shown()).toEqual(['回复2', '回复3', '回复4'])
    expect(wrapper.get('textarea').element.value).toBe('还没写完')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
    wrapper.unmount()
  })

  it.each(['buyer', 'seller'])('标明三方可见，%s 在冲突后保留草稿并主动重发', async role => {
    const messages = ['buyer', 'seller', 'admin'].map((actorType, id) => ({
      id, actorType, message: '<strong>联系平台</strong>', createdAt: '2026-12-26T10:00:00Z'
    }))
    const wrapper = mount(AppealConversation, { props: { role, messages, orderNo: 'TEST-1', version: '22' } })
    expect(wrapper.text()).toContain('买家、卖家和平台都能看到')
    expect(wrapper.get('.own .identity').text()).toBe(role === 'buyer' ? '买家' : '卖家')
    expect(wrapper.get('.own .self').text()).toBe('我')
    expect(wrapper.get('.platform strong').text()).toBe('平台')
    expect(wrapper.find('li p strong').exists()).toBe(false)
    const input = wrapper.get('textarea')
    await input.setValue('  补充情况  ')
    replyToRefundAppeal.mockReset().mockResolvedValueOnce({ success: false, status: 409 }).mockResolvedValueOnce({ success: true })
    const form = wrapper.get('form')
    await form.trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('会话有更新')
    expect(input.element.value.trim()).toBe('补充情况')
    await wrapper.setProps({ version: '23' })
    expect(replyToRefundAppeal).toHaveBeenCalledTimes(1)
    await Promise.all([form.trigger('submit'), form.trigger('submit')])
    await flushPromises()
    expect(replyToRefundAppeal).toHaveBeenCalledTimes(2)
    expect(replyToRefundAppeal).toHaveBeenLastCalledWith('TEST-1', '23', '补充情况')
    expect(wrapper.emitted('refresh')).toHaveLength(2)
    expect(input.element.value).toBe('')
    wrapper.unmount()
  })
})
