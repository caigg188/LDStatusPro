import { api, type JsonValue } from '@/utils/api'
import {
  CommerceActionResponseSchema,
  MerchantConfigMutationSchema,
  MerchantConfigSchema,
  MerchantExposureSchema,
  MerchantEnforcementResponseSchema
} from '@/contracts/commerce'
import { validateServiceResult, withServiceFailure } from '@/services/serviceContract'

export async function fetchMerchantConfigRequest() {
  return withServiceFailure(async () => validateServiceResult(
    await api.get('/api/shop/merchant/config', { auth: 'required' }),
    MerchantConfigSchema,
    '/api/shop/merchant/config',
    'MerchantConfig'
  ), '加载商户配置失败，请稍后重试')
}

export async function fetchMerchantExposure() {
  const path = '/api/shop/merchant/refund-exposure'
  return withServiceFailure(async () => validateServiceResult(
    await api.get(path, { auth: 'required' }), MerchantExposureSchema, path, 'MerchantExposure'
  ), '暂时无法核对退款范围，请重试')
}

export async function createMerchantConfigRequest(config: Record<string, JsonValue>) {
  return withServiceFailure(async () => validateServiceResult(
    await api.post('/api/shop/merchant/config', config, { auth: 'required' }),
    MerchantConfigMutationSchema,
    '/api/shop/merchant/config',
    'MerchantConfigMutation'
  ), '保存商户配置失败，请稍后重试')
}

export async function updateMerchantConfigRequest(config: Record<string, JsonValue>) {
  return withServiceFailure(async () => validateServiceResult(
    await api.put('/api/shop/merchant/config', config, { auth: 'required' }),
    MerchantConfigMutationSchema,
    '/api/shop/merchant/config',
    'MerchantConfigMutation'
  ), '更新商户配置失败，请稍后重试')
}

export async function deleteMerchantConfigRequest() {
  return withServiceFailure(async () => validateServiceResult(
    await api.delete('/api/shop/merchant/config', { auth: 'required' }),
    CommerceActionResponseSchema,
    '/api/shop/merchant/config',
    'CommerceActionResponse'
  ), '删除商户配置失败，请稍后重试')
}

export async function testMerchantCallbackRequest() {
  return withServiceFailure(async () => validateServiceResult(
    await api.post('/api/shop/merchant/test-callback', undefined, { auth: 'required' }),
    MerchantConfigMutationSchema,
    '/api/shop/merchant/test-callback',
    'MerchantCallbackResponse'
  ), '本地配置检查失败，请稍后重试')
}

export async function fetchMerchantEnforcementRequest({ includeHistory = true } = {}) {
  const url = '/api/shop/merchant/enforcement'
  return withServiceFailure(async () => validateServiceResult(
    await api.get(includeHistory ? url : `${url}?includeHistory=false`, { auth: 'required' }),
    MerchantEnforcementResponseSchema,
    '/api/shop/merchant/enforcement',
    'MerchantEnforcementResponse'
  ), '卖家权限状态加载失败')
}
