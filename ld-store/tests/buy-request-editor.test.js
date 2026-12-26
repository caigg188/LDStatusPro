// @vitest-environment jsdom
/* global document, sessionStorage */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BuyRequestEditorForm from '@/components/product-editor/BuyRequestEditorForm.vue'
import { createBuyRequestRequest, editBuyRequest, fetchBuyRequestDetailRequest } from '@/services/shop/buyRequestService'

const { query, push } = vi.hoisted(() => ({ query: {}, push: vi.fn() }))
vi.mock('vue-router', () => ({ useRoute: () => ({ query }), useRouter: () => ({ push }) }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ currentUser: { id: 8 } }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/services/shop/buyRequestService', () => ({
  createBuyRequestRequest: vi.fn(),
  editBuyRequest: vi.fn(),
  fetchBuyRequestDetailRequest: vi.fn()
}))

const { fetchCategories } = vi.hoisted(() => ({ fetchCategories: vi.fn() }))
vi.mock('@/stores/catalog', () => ({ useCatalogStore: () => ({ fetchCategories }) }))
const valid = {
  title: '新求购测试功能',
  details: '需要在一台新服务器上部署博客并开启自动备份',
  category: '部署运维',
  price: 1000,
  days: 30,
  deliverables: '部署脚本和备份说明',
  acceptance: '重启后可以正常访问博客'
}
let wrapper
const input = (name) => wrapper.get(`[name="${name}"]`)
const invalid = () => wrapper.findAll('[aria-invalid="true"]').map((el) => el.attributes('name'))
async function open() {
  fetchCategories.mockResolvedValue({ success: true, data: { categories: [
    { id: 33, name: '部署运维', icon: '🖥️' }, { id: 18, name: '域名' },
    { id: 11, name: '小店' }, { id: 12, name: '友情小店' }
  ] } })
  wrapper = mount(BuyRequestEditorForm, { attachTo: document.body, global: { stubs: { RouterLink: true } } })
  await flushPromises()
}
async function fill(values) {
  for (const [name, value] of Object.entries(values)) await input(name).setValue(String(value))
}
async function submit() {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}
afterEach(() => {
  wrapper.unmount()
  sessionStorage.clear()
  delete query.edit
  vi.useRealTimers()
  vi.resetAllMocks()
})

describe('发布求购的逐项校验', () => {
  it('提交随校验状态切换，定位缺项并阻止站外信息，草稿仍能保存', async () => {
    await open()
    const submitButton = () => wrapper.get('button[type="submit"]').element
    expect(submitButton().disabled).toBe(true)
    await fill({ ...valid, acceptance: '' })
    expect(wrapper.get('.jump').text()).toContain('还需完善验收标准')
    await wrapper.get('.jump').trigger('click')
    expect(document.activeElement).toBe(input('acceptance').element)
    await fill({ acceptance: valid.acceptance })
    expect(submitButton().disabled).toBe(false)
    await fill({ details: valid.details + '，加 微 信 详谈' })
    expect(submitButton().disabled).toBe(true)
    expect(invalid()).toEqual(['details'])
    await submit()
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
    await fill({ details: valid.details, price: 1.005 })
    expect(submitButton().disabled).toBe(true)
    await fill({ price: 1.01 })
    expect(submitButton().disabled).toBe(false)
  })

  it('编辑页停留到原截止时间时主动禁用，重新选择期限后恢复', async () => {
    vi.useFakeTimers({toFake:['Date','setTimeout','clearTimeout']})
    query.edit = '23'
    fetchBuyRequestDetailRequest.mockResolvedValueOnce({
      success: true, data: { canEdit: true, request: { ...valid, budgetPrice: 1000, deadline: Date.now() + 5000 } }
    })
    await open()
    const submitButton = wrapper.get('button[type="submit"]').element
    expect(submitButton.disabled).toBe(false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(submitButton.disabled).toBe(true)
    expect(invalid()).toEqual(['days'])
    await fill({ days: 7 })
    expect(submitButton.disabled).toBe(false)
  })

  it('只标出重复填写的三个字段，逐项改正后才能提交', async () => {
    await open()
    const repeated = '测试'.repeat(12)
    await fill({ ...valid, details: repeated, deliverables: repeated, acceptance: repeated })
    await submit()
    expect(invalid()).toEqual(['details', 'deliverables', 'acceptance'])
    expect(document.activeElement).toBe(input('details').element)
    for (const name of invalid()) {
      const description = input(name).attributes('aria-describedby')
      expect(document.getElementById(description).textContent).toContain('重复')
    }
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await fill({ details: valid.details })
    expect(invalid()).toEqual(['deliverables', 'acceptance'])
    expect(input('details').attributes('aria-describedby')).toBeUndefined()
    await submit()
    expect(document.activeElement).toBe(input('deliverables').element)
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
    await fill({ deliverables: valid.deliverables, acceptance: valid.acceptance })
    expect(invalid()).toEqual([])
    createBuyRequestRequest.mockResolvedValueOnce({ success: true })
    const start = Date.now()
    await submit()
    expect(createBuyRequestRequest).toHaveBeenCalledOnce()
    const payload = createBuyRequestRequest.mock.calls[0][0]
    expect(payload).toMatchObject({ price: 1000, categoryId: 33, category: '部署运维', details: valid.details })
    expect(payload).not.toHaveProperty('days')
    expect(payload.deadline).toBeGreaterThanOrEqual(start + 30 * 86400000)
    expect(push).toHaveBeenCalledWith('/user/buy-requests')
  })

  it('按后台顺序展示可见分类，失败可重试，旧草稿用 ID 恢复改名的分类', async () => {
    fetchCategories.mockResolvedValueOnce({ success: false })
    sessionStorage.setItem('buy-service-draft:linux.do:8', JSON.stringify({ ...valid, category: '旧域名', categoryId: 18 }))
    await open()
    expect(input('category').element.disabled).toBe(true)
    expect(wrapper.get('button[type="submit"]').element.disabled).toBe(true)
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(fetchCategories).toHaveBeenLastCalledWith(true)
    expect(input('category').findAll('option').map(o => o.element.value)).toEqual(['部署运维', '域名'])
    expect(input('category').element.value).toBe('域名')
    expect(wrapper.get('button[type="submit"]').element.disabled).toBe(false)
  })

  it('首次打开不报错，允许保存不完整的草稿，提交后一次性提示全部缺项', async () => {
    await open()
    expect(invalid()).toEqual([])
    expect(wrapper.get('form').element.noValidate).toBe(true)
    await fill({ title: '如题' })
    expect(invalid()).toEqual(['title'])
    await wrapper.get('button').trigger('click')
    expect(sessionStorage.getItem('buy-service-draft:linux.do:8')).toContain('如题')
    await submit()
    expect(invalid()).toEqual(['title', 'details', 'price', 'deliverables', 'acceptance'])
    expect(input('title').element).toBe(document.activeElement)
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
  })

  it('识别标点、大小写和全角差异，修改前一个字段也能解除关联报错', async () => {
    await open()
    await fill({
      ...valid, title: '部署 Node 应用并配置备份',
      details: '部署ＮＯＤＥ应用，并配置备份！', acceptance: valid.deliverables + '。'
    })
    await submit()
    expect(invalid()).toEqual(['details', 'acceptance'])
    expect(wrapper.text()).toContain('需求说明与标题相同')
    expect(wrapper.text()).toContain('验收标准与交付内容相同')
    await fill({ title: valid.title, deliverables: '部署脚本及配置文件' })
    expect(invalid()).toEqual([])
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
  })

  it('区分有效字数、占位、预算范围与小数精度，不会错标其他输入', async () => {
    await open()
    await fill({ ...valid, details: '具体需求。。。。。。！', deliverables: '如题，待定！', price: 0 })
    await submit()
    expect(invalid()).toEqual(['details', 'price', 'deliverables'])
    expect(wrapper.text()).toContain('10 个有效字符')
    expect(wrapper.text()).toContain('占位')
    expect(wrapper.text()).toContain('99999.99')
    await fill({ ...valid, price: 1.001 })
    expect(invalid()).toEqual(['price'])
    expect(wrapper.text()).toContain('两位小数')
    await fill({ price: 0.01 })
    expect(invalid()).toEqual([])
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
  })

  it('旧草稿的分类或期限已失效时提示重选，保留其他内容', async () => {
    sessionStorage.setItem('buy-service-draft:linux.do:8', JSON.stringify({ ...valid, category: '失效分类', days: 120 }))
    await open()
    expect(invalid()).toEqual(['category'])
    await submit()
    expect(invalid()).toEqual(['category', 'days'])
    expect(input('details').element.value).toBe(valid.details)
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
    await fill({ category: valid.category, days: 7 })
    expect(invalid()).toEqual([])
  })

  it('编辑时保留有效的原报价截止时间', async () => {
    const deadline = Date.now() + 3600000
    query.edit = '18'
    fetchBuyRequestDetailRequest.mockResolvedValueOnce({
      success: true, data: { canEdit: true, request: { ...valid, budgetPrice: 1000, deadline } }
    })
    await open()
    editBuyRequest.mockResolvedValueOnce({ success: true })
    await submit()
    expect(editBuyRequest).toHaveBeenCalledWith('18', expect.objectContaining({ deadline }))
  })

  it('编辑时重新检查已过期的原截止时间，改选后可以重新送审', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const deadline = Date.now() + 60000
    query.edit = '17'
    fetchBuyRequestDetailRequest.mockResolvedValueOnce({
      success: true, data: { canEdit: true, request: { ...valid, budgetPrice: 1000, deadline, reviewReason: '请补充细节' } }
    })
    await open()
    expect(input('days').element.value).toBe('0')
    expect(wrapper.text()).toContain('请补充细节')
    vi.setSystemTime(deadline)
    await submit()
    expect(invalid()).toEqual(['days'])
    expect(editBuyRequest).not.toHaveBeenCalled()
    await fill({ days: 90 })
    editBuyRequest.mockResolvedValueOnce({ success: true })
    await submit()
    expect(editBuyRequest).toHaveBeenCalledWith('17', expect.objectContaining({ deadline: deadline + 90 * 86400000 }))
    expect(createBuyRequestRequest).not.toHaveBeenCalled()
  })

  it('无法归属到单个字段的服务端错误保留为表单提示，修改后清除', async () => {
    await open()
    await fill(valid)
    createBuyRequestRequest.mockResolvedValueOnce({ success: false, error: '包含平台限制内容，请修改后再提交' })
    await submit()
    expect(wrapper.get('[role="alert"]').classes()).toContain('form-error')
    expect(wrapper.get('[role="alert"]').text()).toContain('平台限制内容')
    expect(invalid()).toEqual([])
    expect(input('title').element.value).toBe(valid.title)
    await fill({ title: '求助搭建个人博客' })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
