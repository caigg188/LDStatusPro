// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
const { fetchRequest, fetchStates } = vi.hoisted(() => ({ fetchRequest: vi.fn(), fetchStates: vi.fn() }))
vi.mock('@/services/announcementService', () => ({ fetchAnnouncementsRequest: fetchRequest, fetchAnnouncementStates: fetchStates }))
afterEach(() => { vi.useRealTimers(); vi.resetModules(); fetchRequest.mockReset(); fetchStates.mockReset() })
it('expires locally and retains valid content after failed refresh', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-09-05T00:00:00Z'))
  const timestamp = Date.now()
  fetchRequest.mockResolvedValue({ success: true, data: { timestamp, items: [
    { id: 1, content: '短期', expiresAt: timestamp + 2000 }, { id: 2, content: '长期' }
  ] } })
  const state = (await import('./useAnnouncement')).useAnnouncement()
  state.startAnnouncements()
  await state.fetchAnnouncements()
  expect(state.announcementItems.value).toHaveLength(2)
  await vi.advanceTimersByTimeAsync(2100)
  expect(state.announcementItems.value.map(x => x.id)).toEqual([2])
  fetchRequest.mockRejectedValue(new Error('offline'))
  await vi.advanceTimersByTimeAsync(30000)
  expect(state.announcementError.value).toBe('offline')
  expect(state.announcementItems.value.map(x => x.id)).toEqual([2])
  state.stopAnnouncements()
  const calls = fetchRequest.mock.calls.length
  await vi.advanceTimersByTimeAsync(60000)
  expect(fetchRequest).toHaveBeenCalledTimes(calls)
})
it('discards delayed responses after an audience context change', async () => {
  let resolveOld
  fetchRequest.mockImplementationOnce(() => new Promise(resolve => {resolveOld=resolve}))
  const state = (await import('./useAnnouncement')).useAnnouncement()
  const old = state.fetchAnnouncements(true)
  state.configureAnnouncements('guest', 'seller')
  fetchRequest.mockResolvedValue({success:true,data:{timestamp:Date.now(),items:[{id:2,content:'卖家位置'}]}})
  await state.fetchAnnouncements(true)
  resolveOld({success:true,data:{timestamp:Date.now(),items:[{id:1,content:'旧位置'}]}})
  await old
  expect(state.announcementItems.value.map(item=>item.id)).toEqual([2])
})

it('ignores an old account state response after new account preferences are ready', async () => {
  const state = (await import('./useAnnouncement')).useAnnouncement()
  let resolveOld
  const pending = new Promise(resolve => { resolveOld = resolve })
  fetchRequest.mockResolvedValue({ success: true, data: { timestamp: Date.now(), items: [{ id: 12, content: '正文', mode: 'popup' }] } })
  fetchStates.mockReturnValueOnce(pending).mockResolvedValue({ success: true, data: { items: [] } })
  state.configureAnnouncements('linux.do:old', 'storefront')
  const old = state.fetchAnnouncements(true)
  await vi.waitFor(() => expect(fetchStates).toHaveBeenCalledTimes(1))
  state.configureAnnouncements('linux.do:new', 'seller')
  await state.fetchAnnouncements(true)
  expect(state.announcementPreferencesReady.value).toBe(true)
  resolveOld({ success: true, data: { items: [] } }); await old
  expect(state.announcementPreferencesReady.value).toBe(true)
})

it('coalesces a visible refresh with online recovery and installs embedded preferences for the current account', async () => {
  const state = (await import('./useAnnouncement')).useAnnouncement()
  const { isAnnouncementDismissed } = await import('@/utils/announcementPreferences')
  state.configureAnnouncements('linux.do:refresh', 'storefront')
  let finish
  fetchRequest.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  state.startAnnouncements()
  try {
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    const loaded = state.fetchAnnouncements(true)
    expect(fetchRequest).toHaveBeenCalledTimes(1)
    expect(fetchRequest).toHaveBeenCalledWith(undefined, 'storefront', true)
    finish({ success: true, data: { items: [{ id: 7, content: '公告' }], timestamp: Date.now(), states: {
      items: [{ announcementId: 7, reminderVersion: 1, forever: true, dismissedUntil: null }],
    } } })
    await loaded
    expect(fetchStates).not.toHaveBeenCalled()
    expect(state.announcementPreferencesReady.value).toBe(true)
    expect(isAnnouncementDismissed('linux.do:refresh', { id: 7 })).toBe(true)
    state.configureAnnouncements('guest', 'storefront')
    expect(fetchRequest).toHaveBeenLastCalledWith(undefined, 'storefront', false)
    expect(isAnnouncementDismissed('guest', { id: 7 })).toBe(false)
  } finally { state.stopAnnouncements() }
})
it('keeps personalized popups gated when optional authentication expires', async () => {
  const state = (await import('./useAnnouncement')).useAnnouncement()
  state.configureAnnouncements('linux.do:expired', 'storefront')
  fetchRequest.mockResolvedValue({success:true,data:{items: [{id: 1, content:'公开公告'}], timestamp: Date.now(), states:null}})
  await state.fetchAnnouncements(true)
  expect(state.announcementPreferencesReady.value).toBe(false)
  expect(state.announcementItems.value).toHaveLength(1)
  expect(fetchStates).not.toHaveBeenCalled()
})
