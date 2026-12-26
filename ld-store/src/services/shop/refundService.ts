import { api, type JsonValue } from '@/utils/api'
import { AppealReplySchema, OrderRefundResponseSchema, SellerRefundListResponseSchema } from '@/contracts/commerce'
import { validateServiceResult, withServiceFailure } from '@/services/serviceContract'

interface RefundPayload extends Record<string, JsonValue> {
  reasonCode: string
  reasonDetail: string
  buyerContactedSeller: boolean
}

interface SellerRefundListOptions {
  page?: number
  pageSize?: number
  status?: string
  search?: string
  signal?: AbortSignal
}

function orderPath(orderNo: string): string {
  return `/api/shop/orders/${encodeURIComponent(String(orderNo || ''))}/refund`
}

function validatedRefundRequest(result: Awaited<ReturnType<typeof api.get>>, endpoint: string) {
  return validateServiceResult(result, OrderRefundResponseSchema, endpoint, 'OrderRefundResponse')
}

export async function fetchOrderRefundRequest(orderNo: string, options: { signal?: AbortSignal } = {}) {
  return withServiceFailure(async () => validatedRefundRequest(
    await api.get(orderPath(orderNo), { auth: 'required', signal: options.signal }),
    '/api/shop/orders/:orderNo/refund'
  ), '加载退款状态失败，请稍后重试')
}

export async function createRefundRequest(orderNo: string, payload: RefundPayload) {
  return withServiceFailure(async () => validatedRefundRequest(
    await api.post(orderPath(orderNo), payload, { auth: 'required' }),
    '/api/shop/orders/:orderNo/refund'
  ), '提交退款申请失败，请稍后重试')
}

export async function contactRefundBuyerRequest(orderNo: string, message = '') {
  return withServiceFailure(async () => validatedRefundRequest(
    await api.post(`${orderPath(orderNo)}/contact`, { message }, { auth: 'required' }),
    '/api/shop/orders/:orderNo/refund/contact'
  ), '更新协商状态失败，请稍后重试')
}

export async function rejectRefundRequest(orderNo: string, message: string) {
  return withServiceFailure(async () => validatedRefundRequest(
    await api.post(`${orderPath(orderNo)}/reject`, { message }, { auth: 'required' }),
    '/api/shop/orders/:orderNo/refund/reject'
  ), '拒绝退款申请失败，请稍后重试')
}

export async function approveRefundRequest(orderNo: string, message = '') {
  return withServiceFailure(async () => validatedRefundRequest(
    await api.post(`${orderPath(orderNo)}/approve`, { message }, { auth: 'required' }),
    '/api/shop/orders/:orderNo/refund/approve'
  ), '执行退款失败，请稍后重试')
}

export async function fetchSellerRefundsRequest(options: SellerRefundListOptions = {}) {
  const params = new URLSearchParams({
    page: String(options.page || 1),
    pageSize: String(options.pageSize || 20)
  })
  if (options.status) params.set('status', String(options.status))
  if (options.search) params.set('search', String(options.search).trim())
  return withServiceFailure(async () => validateServiceResult(
    await api.get(`/api/shop/refunds?${params.toString()}`, { auth: 'required', signal: options.signal }),
    SellerRefundListResponseSchema,
    '/api/shop/refunds',
    'SellerRefundListResponse'
  ), '加载退款售后列表失败，请稍后重试')
}

export async function proactiveRefundRequest(orderNo: string, expected: { mode: 'start' | 'reopen' | 'retry'; attempt: number }) {
  return withServiceFailure(async () => validatedRefundRequest(
    await api.post(`${orderPath(orderNo)}/proactive`, { confirm: true, ...expected }, { auth: 'required' }),
    '/api/shop/orders/:orderNo/refund/proactive'
  ), '执行主动退款失败，请查看退款状态')
}

export function replyToRefundAppeal(orderNo: string, version: string, message: string) {
  return withServiceFailure(async () => validateServiceResult(
    await api.post(`${orderPath(orderNo)}/reply`, { version, message }, { auth: 'required' }),
    AppealReplySchema, '/api/shop/orders/:orderNo/refund/reply', 'AppealReply'
  ), '发送结果未确认，请刷新会话查看')
}

export function submitRefundEvidence(orderNo: string, payload:
  | { version: string; reason: string }
  | { version: string; kind: 'original' | 'transfer'; url: string; confirmed: true }
) {
  const action = 'reason' in payload ? 'appeal' : 'proof'
  return withServiceFailure(async () => validatedRefundRequest(
    await api.post(`${orderPath(orderNo)}/${action}`, payload, { auth: 'required' }),
    `/api/shop/orders/:orderNo/refund/${action}`
  ), '提交失败，请刷新核对处理进度')
}
