import { array, boolean, looseObject, nullable, number, optional, string, type InferOutput } from 'valibot'

export const FulfillmentInfoSchema = looseObject({
  policyVersion: nullable(string()), source: nullable(string()), deadlineAt: nullable(string()), serverNow: string(),
  remainingSeconds: nullable(number()), canDeliver: boolean(), deliveryDisabledReason: nullable(string()),
  canProactivelyRefund: boolean(), ruleUrl: string()
})
export const FulfillmentPolicySchema = looseObject({ version: string(), enabled: boolean(), enabledAt: nullable(string()),
  deliveryHours: number(), offlineHours: number(), strikeWindowDays: number(), strikeThreshold: number(), restrictionHours: number(), ruleUrl: string() })
// api2 开启 SHOP_PUBLIC_IDS_ENABLED 后会按公共编号投影响应：非公共资源上下文里的内部自增 id
// （违约记录、处罚记录）会被移除，只有 orderId 等外键改写成公共编号。内部 id 仅后台接口使用，
// 卖家端只用 orderNo 定位记录，因此这里按可选字段声明，两种响应形状都接受。
export const FulfillmentPenaltySchema = looseObject({ id: optional(number()), startedAt: string(), endsAt: string(), releasedAt: nullable(string()) })
export const SellerFulfillmentSchema = looseObject({
  validCount: number(), threshold: number(), windowDays: number(), restrictionHours: number(), accepted: boolean(), enabled: boolean(),
  policyVersion: string(), activeRestriction: nullable(FulfillmentPenaltySchema), restrictions: array(FulfillmentPenaltySchema),
  history: array(looseObject({ id: optional(number()), orderNo: string(), occurredAt: string(), penaltyId: nullable(number()),
    exemptReason: nullable(string()), revokedAt: nullable(string()), revokeReason: optional(nullable(string())) })), ruleUrl: string(), supportUrl: string()
})
export type FulfillmentInfo = InferOutput<typeof FulfillmentInfoSchema>
export type FulfillmentPolicy = InferOutput<typeof FulfillmentPolicySchema>
export type SellerFulfillment = InferOutput<typeof SellerFulfillmentSchema>
