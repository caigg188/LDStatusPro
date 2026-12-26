// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import router from '../src/router'
import { MAINTENANCE_STATE, MAINTENANCE_MODES, ensureMaintenanceStatusLoaded } from '../src/config/maintenance'

vi.mock('../src/config/maintenance', async importOriginal => ({
  ...await importOriginal(),
  ensureMaintenanceStatusLoaded: vi.fn()
}))
vi.mock('../src/views/Home.vue', () => ({ default: { name: 'Home' } }))
vi.mock('../src/views/Maintenance.vue', () => ({ default: { name: 'Maintenance' } }))
vi.mock('../src/views/Support.vue', () => ({ default: { name: 'Support' } }))
vi.mock('../src/views/PaymentSignal.vue', () => ({ default: { name: 'PaymentSignal' } }))

const { NORMAL, FULL, LDC_RESTRICTED } = MAINTENANCE_MODES

beforeEach(async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  MAINTENANCE_STATE.mode = NORMAL
  ensureMaintenanceStatusLoaded.mockReset().mockResolvedValue(MAINTENANCE_STATE)
  await router.push('/')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('缓存命中时由当前导航完成维护切换，不再按离开的页面反复跳转', async () => {
  // 拦住额外跳转，回归时避免无限循环。
  const replace = vi.spyOn(router, 'replace').mockResolvedValue(undefined)
  MAINTENANCE_STATE.mode = FULL
  await router.push('/user/orders')
  expect(router.currentRoute.value.name).toBe('Maintenance')
  await router.push('/pay/signal')
  expect(router.currentRoute.value.name).toBe('PaymentSignal')
  await router.push('/maintenance')
  MAINTENANCE_STATE.mode = NORMAL
  await router.push('/')
  expect(router.currentRoute.value.name).toBe('Home')
  expect(replace).not.toHaveBeenCalled()
})

it('页面提交前收到维护状态，在提交后检查新页面', async () => {
  const remove = router.beforeResolve(() => { MAINTENANCE_STATE.mode = FULL })
  const replace = vi.spyOn(router, 'replace').mockResolvedValue(undefined)
  try {
    await router.push('/support')
    expect(replace).toHaveBeenCalledExactlyOnceWith({ name: 'Maintenance', replace: true })
  } finally {
    remove()
  }
})

it('页面提交后收到维护状态，仍然执行一次维护跳转', async () => {
  let finish
  ensureMaintenanceStatusLoaded.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  const replace = vi.spyOn(router, 'replace').mockResolvedValue(undefined)
  await router.push('/support')
  expect(replace).not.toHaveBeenCalled()
  MAINTENANCE_STATE.mode = FULL
  finish(MAINTENANCE_STATE)
  await Promise.resolve()
  expect(replace).toHaveBeenCalledExactlyOnceWith({ name: 'Maintenance', replace: true })
})

it('受限维护仍允许访问帮助入口，禁止的页面回到首页', async () => {
  MAINTENANCE_STATE.mode = LDC_RESTRICTED
  await router.push('/support')
  expect(router.currentRoute.value.name).toBe('Support')
  await router.push('/user/favorites')
  expect(router.currentRoute.value.name).toBe('Home')
})
