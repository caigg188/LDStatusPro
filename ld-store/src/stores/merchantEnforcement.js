import { useSessionScope } from '@/composables/useSessionScope'
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchMerchantEnforcementRequest } from '@/services/shop/merchantService'

const ACTIVE_STATE = Object.freeze({
  status: 'active',
  sellingAllowed: true,
  version: 0,
  reasonCode: null,
  reason: null,
  changedByName: null,
  changedAt: null
})

export const useMerchantEnforcementStore = defineStore('merchantEnforcement', () => {
  const enforcement = ref({ ...ACTIVE_STATE })
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  const refreshedAt = ref(0)
  let pendingRequest = null
  let requestId = 0
  const session = useSessionScope(reset)

  const sellingDisabled = computed(() => enforcement.value.status === 'disabled')

  async function refresh({ force = false } = {}) {
    if (!force && loaded.value && Date.now() - refreshedAt.value < 15_000) return true
    if (pendingRequest) return pendingRequest

    const currentRequestId = ++requestId
    loading.value = true
    error.value = ''
    pendingRequest = (async () => {
      const result = await session.run(() => fetchMerchantEnforcementRequest({ includeHistory: false }))
      if (session.isStale(result)) return false
      const payload = result?.success ? result.data : null
      if (result?.success === false || !payload?.enforcement) {
        error.value = result?.error || '卖家权限状态加载失败'
        return false
      }
      enforcement.value = { ...ACTIVE_STATE, ...payload.enforcement }
      loaded.value = true
      refreshedAt.value = Date.now()
      return true
    })()

    try {
      return await pendingRequest
    } finally {
      if (currentRequestId === requestId) {
        pendingRequest = null
        loading.value = false
      }
    }
  }

  function reset() {
    requestId++
    enforcement.value = { ...ACTIVE_STATE }
    loading.value = false
    loaded.value = false
    error.value = ''
    refreshedAt.value = 0
    pendingRequest = null
  }

  return { enforcement, loading, loaded, refreshedAt, error, sellingDisabled, refresh, reset }
})
