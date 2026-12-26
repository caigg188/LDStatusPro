// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import AppealConversation from '@/components/order/AppealConversation.vue'
import { replyToRefundAppeal } from '@/services/shop/refundService'

vi.mock('@/services/shop/refundService', () => ({ replyToRefundAppeal: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: vi.fn() }) }))

describe('订单申诉会话', () => {
  it.each(['buyer', 'seller'])('标明三方可见，%s 在冲突后保留草稿并主动重发', async role => {
    const messages = ['buyer', 'seller', 'admin'].map((actorType, id) => ({
      id, actorType, message: '<strong>联系平台</strong>', createdAt: '2026-12-26T10:00:00Z'
    }))
    const wrapper = mount(AppealConversation, { props: { role, messages, orderNo: 'TEST-1', version: '22' } })
    expect(wrapper.text()).toContain('买家、卖家和平台都能看到')
    expect(wrapper.get('.own strong').text()).toContain(role === 'buyer' ? '买家（我）' : '卖家（我）')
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
