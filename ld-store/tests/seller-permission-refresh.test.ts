// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { authToken } from './helpers/auth'
import { useUserStore } from '../src/stores/user'
import { useMerchantEnforcementStore } from '../src/stores/merchantEnforcement'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/utils/api', async original => ({
  ...await original<typeof import('@/utils/api')>(),
  api: { get: mocks.get },
  default: { get: mocks.get }
}))
const state = (disabled: boolean) => ({ success: true, status: 200, data: {
  enforcement: { status: disabled ? 'disabled' : 'active', sellingAllowed: !disabled }, history: []
} })
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); mocks.get.mockReset() })

it('coalesces navigation, preserves freshness and drops results from the previous account', async () => {
  const user = useUserStore()
  user.login(authToken('11'), { id: '11', site: 'linux.do' })
  const store = useMerchantEnforcementStore()
  let resolveOld!: (result: ReturnType<typeof state>) => void
  mocks.get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
  const previous = store.refresh()
  const otherNavigation = store.refresh()
  expect(mocks.get).toHaveBeenCalledTimes(1)
  expect(mocks.get.mock.calls[0][0]).toBe('/api/shop/merchant/enforcement?includeHistory=false')

  user.login(authToken('22'), { id: '22', site: 'linux.do' })
  mocks.get.mockResolvedValueOnce(state(true))
  expect(await store.refresh()).toBe(true)
  resolveOld(state(false))
  expect(await Promise.all([previous, otherNavigation])).toEqual([false, false])
  expect(store.sellingDisabled).toBe(true)
  await store.refresh()
  expect(mocks.get).toHaveBeenCalledTimes(2)

  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 15_001)
  try {
    mocks.get.mockResolvedValueOnce(state(false))
    await store.refresh()
    expect(store.sellingDisabled).toBe(false)
    expect(mocks.get).toHaveBeenCalledTimes(3)
  } finally { clock.mockRestore() }
})
