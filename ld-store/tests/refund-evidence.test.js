// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import RefundEvidenceForm from '@/components/order/RefundEvidenceForm.vue'
import { submitRefundEvidence } from '@/services/shop/refundService'
import { getRefundStatusMeta } from '@/utils/refund'
import { orderStatusLabel } from '@/utils/orderPresentation'
vi.mock('@/services/shop/refundService', () => ({ submitRefundEvidence: vi.fn(async () => ({ success: true })) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: vi.fn() }) }))
function render(options) {
  return mount(RefundEvidenceForm, { props: {
    options: { version: '48', appeal: true, ...options }, orderNo: 'TEST-1', amount: 80,
    status: 'failed', disabled: false
  }, global: { stubs: { RouterLink: true } } })
}
describe('人工核对', () => {
  it('没有会话时联系平台直达管理员论坛主页', () => {
    const wrapper = render({ appeal: false, original: true })
    expect(wrapper.get('.links a').attributes('href')).toBe('https://linux.do/u/jackyliii')
    wrapper.unmount()
  })
  it('只提交全额转账链接，编辑后必须重新确认', async () => {
    const wrapper = render({ original: true, transfer: true, expired: true })
    const url = wrapper.get('[type=url]')
    const check = wrapper.get('[type=checkbox]')
    await url.setValue('http://example.org/a')
    await check.setValue(true)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.text()).toContain('HTTPS')
    expect(submitRefundEvidence).not.toHaveBeenCalled()
    await url.setValue('https://example.org/a')
    expect(check.element.checked).toBe(false)
    await check.setValue(true)
    await wrapper.get('form').trigger('submit')
    expect(submitRefundEvidence).toHaveBeenCalledWith('TEST-1', { version: '48', kind: 'transfer', url: 'https://example.org/a', confirmed: true })
    expect(wrapper.emitted('updated')).toHaveLength(1)
    wrapper.unmount()
  })
  it('买家可以申诉，不能提交卖家凭据', async () => {
    const wrapper = render({ original: false, transfer: false })
    await wrapper.get('button').trigger('click')
    expect(wrapper.find('[type=url]').exists()).toBe(false)
    await wrapper.get('textarea').setValue('请核对买家流水')
    await wrapper.get('form').trigger('submit')
    expect(submitRefundEvidence).toHaveBeenLastCalledWith('TEST-1', { version: '48', reason: '请核对买家流水' })
    wrapper.unmount()
  })
  it('单独补偿与原路退款分开显示', () => {
    expect(orderStatusLabel('compensated')).toBe('已另行补偿')
    expect(getRefundStatusMeta('compensated').description).toContain('原交易未原路退款')
  })
})
