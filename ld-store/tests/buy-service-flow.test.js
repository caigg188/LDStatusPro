// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import BuyQuote from '@/components/buy/BuyQuote.vue'
import BuyFulfillment from '@/components/buy/BuyFulfillment.vue'
import { buyLabel, buyTone, canPayBuyOrder, chatWarning } from '@/components/buy/presentation'
import { changeBuyService } from '@/services/shop/buyRequestService'

vi.mock('@/composables/useToast', () => ({ useToast: () => ({ error: vi.fn() }) }))
vi.mock('@/services/shop/buyRequestService', () => ({
  submitBuyOffer: vi.fn(),
  changeBuyService: vi.fn(async () => ({ success: true }))
}))
const offer = {
  version: 'first',
  scope: '绘制矢量图标',
  acceptance: '图层可以编辑',
  days: 2,
  role: 'provider',
  cents: 852,
  expiresAt: Date.now() + 60000
}
const session = { status: 'negotiating', role: 'requester', offer, id: 4, canSendMessage: true }
const order = {
  myRole: 'requester',
  orderNo: 'LB-fixture',
  status: 'paid',
  amount: 8.52,
  serviceStage: 'delivered',
  revision: 'delivered-1',
  agreement: { ...offer, title: '交付图标' }
}
const button = (wrapper, label) => wrapper.findAll('button').find((b) => b.text() === label)
describe('求购服务成交', () => {
  it('保留历史订单的补付资格，新协议、暂停、核账及退款状态不误导付款', () => {
    const pending = { status: 'pending', myRole: 'requester' }
    expect(canPayBuyOrder(pending)).toBe(true)
    expect(canPayBuyOrder({ ...pending, agreement: offer })).toBe(false)
    expect(canPayBuyOrder({ ...pending, agreement: offer, canPay: true })).toBe(true)
    for (const update of [
      {status:'paid'}, {canPay:false}, {myRole:'provider'}, {paymentBlocked:true}, {receiptPending:true},
      {paymentOverdue:true}, {reversalStatus:'processing'}, {paidAt:Date.now()}, {receivedAmount:8.52}
    ]) expect(canPayBuyOrder({...pending,canPay:true,...update})).toBe(false)
    expect(buyTone({ ...order, reversalStatus: 'failed' })).toBe('danger')
    expect(buyTone({ ...order, reversalStatus: 'refunded' })).toBe('neutral')
    expect(buyTone({ ...order, receiptPending: true })).toBe('notice')
  })

  it('修改中向服务方展示修改要求，重新交付后不再显示旧要求', async () => {
    const revising = { ...order, myRole: 'provider', delivery: '初版图标', serviceStage: 'revision', revisionNote: '请缩短箭头' }
    const w = mount(BuyFulfillment, { props: { order: revising } })
    expect(w.text()).toContain('请缩短箭头')
    expect(w.text()).toContain('上一版交付')
    await w.setProps({ order: { ...revising, serviceStage: 'delivered' } })
    expect(w.text()).not.toContain('请缩短箭头')
  })

  it('退款走二次确认，说明不完整时不能提交，退款处理中隐藏验收', async () => {
    const w = mount(BuyFulfillment, { props: { order } })
    await button(w,'申请退款').trigger('click')
    const confirm = button(w,'确认申请退款')
    expect(confirm.classes()).toContain('danger')
    expect(confirm.element.disabled).toBe(true)
    await w.get('textarea').setValue('交付数量不足')
    expect(confirm.element.disabled).toBe(false)
    await w.setProps({order:{...order,reversalStatus:'processing'}})
    expect(button(w,'确认申请退款')).toBeUndefined()
    expect(button(w,'验收完成')).toBeUndefined()
    expect(w.find('ol').exists()).toBe(false)
    expect(w.text()).toContain('退款处理中')
    expect(changeBuyService).not.toHaveBeenCalled()
    w.unmount()
  })

  it('给显式联系或敏感凭据输入即时提示，正常技术需求可发送', () => {
    expect(chatWarning('联 系 我 Ｖ 信，微 信号是abc')).toContain('联系')
    expect(chatWarning('请增加微调功能')).toBe('')
    expect(chatWarning('请加 Vue 路由')).toBe('')
    expect(chatWarning('私聊 @example')).toContain('联系')
    expect(chatWarning('验证码：123456')).toContain('凭据')
    expect(chatWarning('请给我三套配色，支持 HTTPS 部署')).toBe('')
  })
  it.each(['paymentOverdue', 'paymentBlocked', 'receiptPending'])('不向买家展示不可支付订单 %s 的付款按钮', (flag) => {
    const pending = { ...order, status: 'pending', serviceStage:null, [flag]:true }
    const w = mount(BuyFulfillment, { props: { order: pending, canPay:true } })
    expect(w.text()).not.toContain('支付 8.52 LDC')
    expect(w.text()).toContain(flag === 'paymentBlocked' ? '支付已暂停' : '请勿重复付款')
    expect(button(w, '刷新支付状态')).toBeTruthy()
    w.unmount()
  })
  it('买家能在正常待付状态发起支付，核账期间不能重复付款', async () => {
    const pending = { ...order, status:'pending', canPay:true, serviceStage:null }
    const w = mount(BuyFulfillment, { props: {order:pending,canPay:true} })
    await button(w, '支付 8.52 LDC').trigger('click')
    expect(w.emitted('pay')).toHaveLength(1)
    await w.setProps({refreshing:true})
    expect(button(w,'支付 8.52 LDC').element.disabled).toBe(true)
    await w.setProps({refreshing:false,order:{...pending,reversalStatus:'review'}})
    expect(button(w,'支付 8.52 LDC')).toBeUndefined()
    w.unmount()
  })

  it('传递实际报价，切换版本后不能发送旧还价', async () => {
    const w = mount(BuyQuote, { props: { session, request: { status: 'negotiating', budgetPrice: 100 } } })
    await button(w, '确认并下单').trigger('click')
    expect(w.emitted('order')[0][0]).toMatchObject({ version: 'first', cents: 852 })
    await button(w, '还价').trigger('click')
    expect(w.get('input').element.value).toBe('8.52')
    await w.get('input').setValue('0.001')
    expect(button(w, '发送还价').element.disabled).toBe(true)
    expect(w.get('[role="alert"]').text()).toContain('两位小数')
    await w.get('input').setValue('12.50')
    expect(button(w, '发送还价').element.disabled).toBe(false)
    await w.setProps({ session: { ...session, offer: { ...offer, version: 'second' } } })
    expect(w.get('[role="alert"]').text()).toContain('已更新')
    expect(button(w, '发送还价').element.disabled).toBe(true)
    w.unmount()
  })
  it('长还价按版本展开，服务方核对条款后才可直接同意', async () => {
    const counter = { ...offer, role: 'requester', scope: '交付可编辑源文件及完整说明'.repeat(6) }
    const peer = { ...session, role: 'provider', offer: counter }
    const w = mount(BuyQuote, { props: { session: peer, request: { status: 'negotiating' } } })
    expect(w.text()).not.toContain(counter.scope)
    expect(button(w, '同意并重新报价')).toBeUndefined()
    await button(w, '展开服务范围和验收标准').trigger('click')
    expect(w.text()).toContain(counter.scope)
    expect(button(w, '同意并重新报价')).toBeDefined()
    await w.setProps({ session: { ...peer, offer: { ...counter, version: 'updated' } } })
    expect(button(w, '同意并重新报价')).toBeUndefined()
    w.unmount()
  })
  it('占用、买家自己还价、过期报价都不显示买家确认入口', async () => {
    for (const [reserved, changes] of [
      [true, {}],
      [false, { role: 'requester' }],
      [false, { expiresAt: 1 }]
    ]) {
      const w = mount(BuyQuote, {
        props: { session: { ...session, offer: { ...offer, ...changes } }, request: { status: 'negotiating', reserved } }
      })
      expect(button(w, '确认并下单')).toBeUndefined()
      w.unmount()
    }
  })
  it('已退款的订单可查洽谈记录，但不能再次还价或确认下单', () => {
    const after = { ...session, status: 'paid', paymentOrderStatus: 'cancelled', reversalStatus: 'refunded' }
    const w = mount(BuyQuote, { props: { session: after, request: { status: 'matched' } } })
    expect(w.find('.quote').exists()).toBe(false)
    expect(buyLabel({ ...after, status: after.paymentOrderStatus })).toBe('已退款')
    w.unmount()
  })
  it('验收二次确认带上已阅版本，服务方与争议单不能验收', async () => {
    const w = mount(BuyFulfillment, { props: { order } })
    await button(w, '验收完成').trigger('click')
    expect(w.text()).toContain('退款申请入口将关闭')
    expect(changeBuyService).not.toHaveBeenCalled()
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(changeBuyService).toHaveBeenCalledWith(order.orderNo, 'accept', order.revision, '')
    expect(w.emitted('reload')).toHaveLength(1)
    await w.setProps({ order: { ...order, myRole: 'provider', serviceStage: 'refund_requested' } })
    expect(button(w, '同意退款')).toBeTruthy()
    expect(button(w, '验收完成')).toBeUndefined()
    await w.setProps({ order: { ...order, serviceStage: 'disputed' } })
    expect(button(w, '验收完成')).toBeUndefined()
    expect(buyLabel({ ...order, reversalStatus: 'unknown' })).toBe('退款待核实')
    w.unmount()
  })
})
