import { afterEach, describe, expect, it, vi } from 'vitest'
import { validateApiResult } from './apiContract'
import { SellerFulfillmentSchema } from './fulfillment'
import type { ApiResult } from '@/utils/api'

function success(data: unknown, status = 200): ApiResult<unknown> {
  return { success: true, status, data }
}

function statusPayload(overrides: Record<string, unknown> = {}) {
  return {
    validCount: 1, threshold: 3, windowDays: 30, restrictionHours: 168,
    activeRestriction: null, restrictions: [], accepted: true, policyVersion: 'shipment-72h-v1',
    enabled: true, ruleUrl: '/docs/shipping-deadline', supportUrl: '/support', history: [],
    ...overrides
  }
}

function validate(data: unknown) {
  return validateApiResult(success(data), SellerFulfillmentSchema, {
    endpoint: '/api/shop/merchant/fulfillment', schemaName: 'SellerFulfillment'
  })
}

describe('seller fulfillment contract', () => {
  afterEach(() => vi.restoreAllMocks())

  it('accepts the public-id projection api2 returns once a merchant has a violation', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    // api2 开启 SHOP_PUBLIC_IDS_ENABLED 后，违约记录的内部自增 id 被移除，orderId 改写为订单号。
    const result = validate(statusPayload({
      history: [{
        orderId: 'LS20261123144102797569', orderNo: 'LS20261123144102797569', sellerSite: 'linux.do',
        sellerUserId: '368778', occurredAt: '2026-11-26T06:42:01.034Z', paidAt: '2026-11-23T06:41:15.873Z',
        penaltyId: null, exemptReason: null, revokedAt: null, revokedBy: null, revokeReason: null
      }]
    }))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.history[0]).toMatchObject({ orderNo: 'LS20261123144102797569', penaltyId: null })
    expect(result.data.history[0]).not.toHaveProperty('id')
  })

  it('accepts restriction rows without an internal id', () => {
    const penalty = { startedAt: '2026-11-30T00:00:00.000Z', endsAt: '2026-12-07T00:00:00.000Z', releasedAt: null }
    const result = validate(statusPayload({ activeRestriction: penalty, restrictions: [penalty] }))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.activeRestriction).toMatchObject({ endsAt: '2026-12-07T00:00:00.000Z' })
    expect(result.data.restrictions).toHaveLength(1)
  })

  it('still accepts the legacy shape that carries internal ids', () => {
    const result = validate(statusPayload({
      activeRestriction: { id: 5, startedAt: '2026-11-30T00:00:00.000Z', endsAt: '2026-12-07T00:00:00.000Z', releasedAt: null },
      restrictions: [{ id: 5, startedAt: '2026-11-30T00:00:00.000Z', endsAt: '2026-12-07T00:00:00.000Z', releasedAt: null }],
      history: [{
        id: 46, orderNo: 'LS20261123144102797569', occurredAt: '2026-11-26T06:42:01.034Z',
        penaltyId: null, exemptReason: null, revokedAt: null, revokeReason: null
      }]
    }))
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.history[0]).toMatchObject({ id: 46, orderNo: 'LS20261123144102797569' })
  })

  it('rejects a payload that drops a required field', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = validate(statusPayload({ history: [{ orderNo: 'LS-1', occurredAt: '2026-11-26T06:42:01.034Z' }] }))
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.errorCode).toBe('INVALID_RESPONSE')
  })
})
