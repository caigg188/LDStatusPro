<template>
  <div class="buy-flow b-stack">
    <div class="b-row spread">
      <router-link to="/?section=buy" class="b-back"><ArrowLeft :size="16" />求购广场</router-link>
      <button v-if="!editing" class="b-btn" @click="save"><Save :size="16" />存为草稿</button>
    </div>
    <div v-if="loading" role="status">正在读取求购…</div>
    <div v-else-if="unavailable" role="alert" class="b-note">该求购暂时无法编辑，请返回详情核对状态</div>
    <div v-else class="b-cols">
      <form ref="editor" class="b-panel b-stack" novalidate @input="onInput" @submit.prevent="submit">
        <p v-if="reason" class="b-note">审核未通过 · {{ reason }}</p>
        <BuyRequestField v-slot="field" name="title" label="想找什么服务？" :error="errors.title">
          <input
            v-bind="field"
            v-model.trim="form.title"
            required
            minlength="4"
            maxlength="60"
            placeholder="例如，给开源项目画 12 枚线性图标"
          />
        </BuyRequestField>
        <BuyRequestField v-slot="field" name="details" label="需求说明" :error="errors.details">
          <textarea
            v-bind="field"
            v-model.trim="form.details"
            required
            rows="4"
            minlength="10"
            maxlength="2000"
            placeholder="说明使用场景、预期效果、现有材料与限制条件"
          />
        </BuyRequestField>
        <div class="fields">
          <BuyRequestField v-slot="field" name="category" label="服务分类" :error="errors.category">
            <select v-bind="field" v-model="form.category">
              <option v-for="c in categories" :key="c">{{ c }}</option>
            </select>
          </BuyRequestField>
          <BuyRequestField v-slot="field" name="price" label="参考预算（LDC）" :error="errors.price">
            <input
              v-bind="field"
              v-model.number="form.price"
              type="number"
              inputmode="decimal"
              required
              min="0.01"
              step="0.01"
              max="99999.99"
              placeholder="120"
            />
          </BuyRequestField>
          <BuyRequestField v-slot="field" name="days" label="报价截止" :error="errors.days">
            <select v-bind="field" v-model="form.days">
              <option v-if="originalDeadline" :value="0">保留原截止时间</option>
              <option v-for="n in dayOptions" :key="n" :value="n">{{ n }} 天后</option>
            </select>
          </BuyRequestField>
        </div>
        <BuyRequestField v-slot="field" name="deliverables" label="需要交付什么？" :error="errors.deliverables">
          <textarea
            v-bind="field"
            v-model.trim="form.deliverables"
            rows="2"
            required
            minlength="4"
            maxlength="500"
            placeholder="12 枚 SVG 图标及可编辑的源文件"
          />
        </BuyRequestField>
        <BuyRequestField v-slot="field" name="acceptance" label="怎样算完成？" :error="errors.acceptance">
          <textarea
            v-bind="field"
            v-model.trim="form.acceptance"
            rows="2"
            required
            minlength="4"
            maxlength="500"
            placeholder="统一 24px 网格，明暗两种背景下都清晰"
          />
        </BuyRequestField>
        <p v-if="error" role="alert" class="form-error">{{ error }}</p>
        <div class="b-row spread">
          <small class="b-muted">{{
            editing ? '重新提交后须再次审核，原报价失效' : '公开内容请勿填写联系方式，通过人工审核后展示'
          }}</small>
          <button type="submit" class="b-btn primary" :disabled="busy">
            {{ busy ? '提交中…' : '提交审核' }}<ArrowRight :size="16" />
          </button>
        </div>
      </form>
      <aside class="b-stack">
        <div class="b-panel b-stack">
          <h3 class="b-row"><Eye :size="18" />广场预览</h3>
          <div class="b-row b-muted">
            <BuyArt :category="form.category" width="44" height="44" />{{ form.category }}
          </div>
          <h3>{{ form.title || '你的求购标题' }}</h3>
          <p class="b-muted preview">{{ form.details || '在这里预览服务方会看到的内容' }}</p>
          <div class="b-row spread">
            <strong class="b-price">{{ form.price || '—' }} <small>LDC</small></strong
            ><small>{{
              form.days ? form.days + ' 天后截止' : new Date(originalDeadline).toLocaleString() + ' 截止'
            }}</small>
          </div>
          <div class="b-row b-muted"><ShieldCheck :size="16" />发布免费，士多不抽成</div>
        </div>
        <div class="b-panel b-stack">
          <h3>什么时候需要支付？</h3>
          <p class="b-muted">
            可以同时与多人洽谈。选定一位服务方，确认最新报价、交付内容和验收标准后，再通过 Credit 支付。
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>
<script setup>
import { computed, nextTick, ref, reactive, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Save, Eye, ArrowLeft, ArrowRight, ShieldCheck } from '@lucide/vue'
import BuyRequestField from './BuyRequestField.vue'
import { validateBuyRequest } from './buyRequestValidation'
import BuyArt from '@/components/buy/BuyArt.vue'
import { categories } from '@/components/buy/presentation'
import '@/components/buy/buy.css'
import { useToast } from '@/composables/useToast'
import { useUserStore } from '@/stores/user'
import { normalizeResourceId } from '@/utils/resourceId'
import {
  createBuyRequestRequest,
  editBuyRequest,
  fetchBuyRequestDetailRequest
} from '@/services/shop/buyRequestService'
const emit = defineEmits(['busy'])
const router = useRouter(),
  toast = useToast(),
  user = useUserStore()
const editing = normalizeResourceId(useRoute().query.edit)
const account = () => [user.currentUser?.site || 'linux.do', user.currentUser?.id].join(':')
const key = 'buy-service-draft:' + account()
const form = reactive({
  title: '',
  details: '',
  category: categories[0],
  price: '',
  days: 7,
  deliverables: '',
  acceptance: ''
})
const busy = ref(false),
  loading = ref(!!editing),
  unavailable = ref(false),
  reason = ref(''),
  error = ref('')
const editor = ref(null)
const dayOptions = [1, 3, 7, 14, 30, 60, 90]
const originalDeadline = ref(0)
const now = ref(Date.now())
const deadline = computed(() => {
  if (form.days === 0) return originalDeadline.value
  return dayOptions.includes(form.days) ? now.value + form.days * 86400000 : NaN
})
const attempted = ref(false)
const touched = reactive(new Set())
const errors = computed(() => {
  if (!attempted.value && !touched.size) return {}
  const issues = validateBuyRequest(form, deadline.value, now.value)
  if (attempted.value) return issues
  return Object.fromEntries(Object.entries(issues).filter(([field]) => touched.has(field)))
})
function onInput(event) {
  touched.add(event.target.name)
  error.value = ''
}
function save() {
  try {
    sessionStorage.setItem(key, JSON.stringify(form))
    toast.success('已保存在当前浏览器标签页')
  } catch {
    toast.error('浏览器无法保存草稿')
  }
}
onMounted(async () => {
  if (!editing) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null')
      if (cached) Object.assign(form, cached)
    } catch {
      /* no draft */
    }
    return
  }
  try {
    const result = await fetchBuyRequestDetailRequest(editing)
    if (!result.success || !result.data?.canEdit) {
      unavailable.value = true
      return
    }
    const r = result.data.request
    if (Number(r.deadline) > Date.now()) {
      originalDeadline.value = Number(r.deadline)
      form.days = 0
    }
    Object.assign(form, {
      title: r.title,
      details: r.details,
      category: r.category || '其他',
      price: r.budgetPrice,
      deliverables: r.deliverables || '',
      acceptance: r.acceptance || ''
    })
    reason.value = r.reviewReason
  } finally {
    loading.value = false
  }
})
async function submit() {
  if (busy.value) return
  if (key !== 'buy-service-draft:' + account()) {
    error.value = '账号已切换，请刷新页面'
    return
  }
  error.value = ''
  now.value = Date.now()
  attempted.value = true
  if (Object.keys(errors.value).length) {
    await nextTick()
    const first = editor.value?.querySelector('[aria-invalid="true"]')
    first?.scrollIntoView?.({ block: 'center' })
    first?.focus({ preventScroll: true })
    return
  }
  busy.value = true
  emit('busy', true)
  try {
    const { days: _days, ...payload } = form
    payload.deadline = deadline.value
    const result = await (editing ? editBuyRequest(String(editing), payload) : createBuyRequestRequest(payload))
    if (!result.success) {
      error.value = result.error || '请检查填写的内容'
      return
    }
    if (!editing) {
      try {
        sessionStorage.removeItem(key)
      } catch {
        /* storage disabled */
      }
    }
    toast.success('已提交人工审核')
    await router.push('/user/buy-requests')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
    emit('busy', false)
  }
}
</script>
<style scoped>
.buy-flow [aria-invalid='true'] {
  border-color: var(--color-danger);
}
.buy-flow [aria-invalid='true']:focus-visible {
  outline: 1px solid var(--color-danger);
  outline-offset: 0;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-danger) 12%, transparent);
}
.buy-flow :deep(.form-error) {
  margin: 8px 0 0;
  color: var(--color-danger);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
}
.fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  border-bottom: 1px solid var(--line);
  padding-bottom: 20px;
}
.preview {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
@media (max-width: 767px) {
  .fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fields > :first-child {
    grid-column: 1/-1;
  }
}
</style>
