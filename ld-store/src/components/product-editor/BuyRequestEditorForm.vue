<template>
  <div class="buy-flow b-stack editor">
    <div class="b-row spread">
      <router-link to="/?section=buy" class="b-back"><ArrowLeft :size="16" />求购广场</router-link>
      <button v-if="!editing" class="b-btn" :disabled="busy" @click="save">
        <Save :size="16" />存为草稿
      </button>
    </div>
    <div class="edit-heading">
      <h1>{{ editing ? '修改求购' : '发布求购' }}</h1>
      <p>审核通过后会展示在求购广场</p>
    </div>
    <div v-if="loading" role="status">正在读取求购…</div>
    <div v-else-if="unavailable" role="alert" class="b-note" data-tone="notice">
      该求购暂时无法编辑，请返回详情核对状态
    </div>
    <div v-else class="b-cols">
      <form ref="editor" class="b-panel b-stack" novalidate @input="onInput" @submit.prevent="submit">
        <p v-if="reason" class="b-note" data-tone="danger">审核未通过 · {{ reason }}</p>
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
            rows="3"
            minlength="10"
            maxlength="2000"
            placeholder="说明使用场景、预期效果、现有材料与限制条件"
          />
        </BuyRequestField>
        <div class="fields">
          <BuyRequestField v-slot="field" name="category" label="服务分类" :error="errors.category">
            <select v-bind="field" v-model="form.category" :disabled="!categories.length">
              <option v-if="!form.category" disabled value="">{{ loadingCategories ? '正在加载…' : '请选择分类' }}</option>
              <option v-for="c in categories" :key="c.id" :value="c.name">{{ c.icon }} {{ c.name }}</option>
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
        <div v-if="!loadingCategories && !categories.length" class="b-row" role="alert">
          <span class="form-error">暂无可用分类，请重新加载后再提交</span>
          <button type="button" class="b-btn" @click="loadCategories(true)">重新加载分类</button>
        </div>
        <BuyRequestField
          v-slot="field"
          name="deliverables"
          label="需要交付什么？"
          :error="errors.deliverables"
        >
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
        <p class="mobile-safety">请在士多内洽谈，公开内容请勿填写联系方式。</p>
        <div class="formfoot">
          <div class="stepnote" id="buy-publish-state" aria-live="polite">
            <button v-if="!ready" class="jump" type="button" @click="jumpTo(nextField)">
              <CircleDashed :size="17" /><span>{{
                missing.length === 1
                  ? '还需完善' + fieldNames[nextField]
                  : '还有 ' + missing.length + ' 项待完善'
              }}</span
              ><span class="goto">去填写<ChevronRight :size="14" /></span>
            </button>
            <div v-else class="ok"><CircleCheck :size="17" />已填写完整，可以提交审核</div>
          </div>
          <button
            type="submit"
            class="b-btn primary go"
            aria-describedby="buy-publish-state"
            :disabled="busy || !ready"
          >
            <LockKeyhole v-if="!ready" :size="16" /><Send v-else :size="16" />{{
              busy ? '提交中…' : '提交审核'
            }}
          </button>
        </div>
      </form>
      <aside class="b-stack">
        <div class="b-panel prebox">
          <h3><Eye :size="17" />广场预览</h3>
          <div class="previewContents">
            <div class="precat">
              <BuyArt :category="form.category || '其他'" :symbol="selectedCategory?.icon" width="40" height="40" /><b>{{ form.category || '待选分类' }}</b
              ><span><Clock3 :size="14" />{{ form.days ? form.days + ' 天后截止' : '原截止时间' }}</span>
            </div>
            <h3>{{ form.title || '你的求购标题' }}</h3>
            <p class="b-muted preview">{{ form.details || '在这里预览服务方会看到的内容' }}</p>
            <div class="b-price">{{ form.price || '—' }} <small>LDC</small></div>
          </div>
          <div class="charge"><ShieldCheck :size="16" />发布免费，士多不抽成</div>
        </div>
        <div class="b-panel checkcard">
          <h3>
            发布前检查 <span>{{ completed }} / {{ requiredItems.length }}</span>
          </h3>
          <div class="meter" aria-hidden="true">
            <span v-for="k in requiredItems" :key="k" :class="{ filled: !issues[k] }"></span>
          </div>
          <div class="checks">
            <button
              :aria-label="fieldNames[k] + (issues[k] ? '，待完善' : '，已填写')"
              v-for="k in requiredItems"
              type="button"
              @click="jumpTo(k)"
              :key="k"
              :class="{ miss: issues[k] }"
            >
              <CircleCheck v-if="!issues[k]" :size="15" /><CircleDashed v-else :size="15" />{{
                fieldNames[k]
              }}
            </button>
          </div>
          <p>请在士多内洽谈，公开内容请勿填写联系方式。</p>
        </div>
        <div class="payline">
          <Info :size="17" />
          <div>
            <b>什么时候需要支付？</b>
            <p>可与多人洽谈。选定一位服务方并确认最终报价后，再通过 Credit 支付。</p>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>
<script setup>
import { computed, nextTick, ref, reactive, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Save,
  Eye,
  ArrowLeft,
  ShieldCheck,
  LockKeyhole,
  CircleCheck,
  CircleDashed,
  Clock3,
  Send,
  Info,
  ChevronRight
} from '@lucide/vue'
import BuyRequestField from './BuyRequestField.vue'
import { validateBuyRequest } from './buyRequestValidation'
import BuyArt from '@/components/buy/BuyArt.vue'
import { useCatalogStore } from '@/stores/catalog'
import { marketCategoriesFor } from '@/utils/catalogFilters'
import { chatWarning } from '@/components/buy/presentation'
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
  category: '',
  price: '',
  days: 7,
  deliverables: '',
  acceptance: ''
})
const catalog = useCatalogStore()
const categories = ref([])
const loadingCategories = ref(true)
const selectedCategory = computed(() => categories.value.find(c => c.name === form.category))
let restoredCategoryId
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
// 分类和截止时间有默认值。旧草稿的这两项也必须通过校验才能提交。
const fieldNames = {
  title: '求购标题',
  details: '需求说明',
  category: '服务分类',
  price: '参考预算',
  days: '报价截止',
  deliverables: '交付内容',
  acceptance: '验收标准'
}
const requiredItems = computed(() =>
  Object.keys(fieldNames).filter((key) => !['category', 'days'].includes(key) || issues.value[key])
)
const issues = computed(() => {
  const validation = validateBuyRequest(form, deadline.value, now.value, categories.value)
  for (const key of ['title', 'details', 'deliverables', 'acceptance']) {
    if (!validation[key]) {
      const warning = chatWarning(form[key])
      if (warning) validation[key] = warning
    }
  }
  return validation
})
const missing = computed(() => Object.keys(fieldNames).filter((key) => issues.value[key]))
const ready = computed(() => !loadingCategories.value && missing.value.length === 0)
const completed = computed(() => requiredItems.value.filter((key) => !issues.value[key]).length)
const nextField = computed(() => missing.value[0])

function jumpTo(key) {
  if (!key) return
  touched.add(key)
  const target = editor.value?.querySelector('[name="' + key + '"]')
  target?.scrollIntoView?.({ block: 'center' })
  target?.focus({ preventScroll: true })
}

// 仅保留原截止时间时需要唤醒校验，长于浏览器计时上限时分段等待。
watch([originalDeadline, () => form.days], ([original, days], _, onCleanup) => {
  if (!original || days !== 0) return
  let timer
  function refresh() {
    now.value = Date.now()
    const left = original - now.value
    if (left > 0) timer = setTimeout(refresh, Math.min(left, 2147483647))
    else touched.add('days')
  }
  refresh()
  onCleanup(() => clearTimeout(timer))
})
const errors = computed(() => {
  if (!attempted.value && !touched.size) return {}
  if (attempted.value) return issues.value
  return Object.fromEntries(Object.entries(issues.value).filter(([field]) => touched.has(field)))
})
function onInput(event) {
  touched.add(event.target.name)
  error.value = ''
}
function save() {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...form, categoryId: selectedCategory.value?.id }))
    toast.success('已保存在当前浏览器标签页')
  } catch {
    toast.error('浏览器无法保存草稿')
  }
}
let categoryLoad = 0
watch(() => user.trustLevel, () => {
  if (loading.value) return
  restoredCategoryId = selectedCategory.value?.id
  categories.value = []
  loadCategories(true)
})
async function loadCategories(force = false) {
  const load = ++categoryLoad
  loadingCategories.value = true
  try {
    const result = await catalog.fetchCategories(force)
    if (load !== categoryLoad) return
    categories.value = result.success ? marketCategoriesFor(result.data.categories) : []
    if (!categories.value.length) return
    const previous = restoredCategoryId != null
      ? categories.value.find(c => String(c.id) === String(restoredCategoryId))
      : selectedCategory.value
    const reselect = !!(restoredCategoryId != null || form.category) && !previous
    form.category = reselect ? '' : (previous || categories.value[0]).name
    if (reselect) touched.add('category')
    restoredCategoryId = undefined
  } finally {
    if (load === categoryLoad) loadingCategories.value = false
  }
}
onMounted(async () => {
  if (!editing) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null')
      if (cached) {
        restoredCategoryId = cached.categoryId
        for (const field of Object.keys(fieldNames)) {
          if (Object.hasOwn(cached, field)) form[field] = cached[field]
        }
      }
    } catch {
      /* no draft */
    }
    await loadCategories()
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
    restoredCategoryId = r.categoryId
    reason.value = r.reviewReason
    await loadCategories()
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
  if (!ready.value) {
    await nextTick()
    jumpTo(nextField.value)
    return
  }
  busy.value = true
  emit('busy', true)
  try {
    const { days: _days, ...payload } = form
    payload.categoryId = selectedCategory.value.id
    payload.deadline = deadline.value
    const result = await (editing
      ? editBuyRequest(String(editing), payload)
      : createBuyRequestRequest(payload))
    if (!result.success) {
      error.value = result.error || '请检查填写的内容'
      if (error.value.includes('分类')) {
        restoredCategoryId = payload.categoryId
        await loadCategories(true)
        jumpTo('category')
      }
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
}
.preview {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.edit-heading,
.formfoot,
.jump,
.ok,
.goto,
.precat,
.precat span,
.charge,
.checks,
.checks button,
.prebox > h3,
.checkcard h3 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mobile-safety {
  display: none;
}
.edit-heading {
  align-items: baseline;
  flex-wrap: wrap;
  margin-bottom: 4px;
}
.edit-heading p,
.charge,
.precat span,
.checkcard p,
.payline {
  font-size: 13px;
  color: var(--muted);
}
.formfoot {
  justify-content: space-between;
  border-top: 1px solid var(--line);
  padding-top: 16px;
}
.formfoot .go {
  min-width: 132px;
}
.stepnote,
.checks button {
  font-size: 13px;
}
.jump,
.checks button {
  padding: 0;
  border: none;
  cursor: pointer;
  background: transparent;
  text-align: left;
  font: inherit;
  min-height: 44px;
}
.jump,
.checks button.miss,
.checks button.miss svg {
  color: var(--muted);
}
.ok,
.goto,
.checks button svg,
.charge svg,
.checkcard h3 span,
.payline b,
.payline svg {
  color: var(--accent);
}
.goto {
  gap: 2px;
  font-weight: 600;
  white-space: nowrap;
}
.jump:hover .goto,
.checks button:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.jump svg,
.payline svg {
  flex: none;
}
.b-panel.prebox {
  padding: 0;
  overflow: hidden;
}
.prebox > h3 {
  color: var(--buy-heading);
  background: var(--buy-banner);
  font-size: 15px;
  padding: 14px 20px;
}
.previewContents {
  padding: 16px 20px;
}
.precat {
  font-size: 13px;
  margin-bottom: 12px;
}
.precat span {
  margin-left: auto;
  gap: 4px;
}
.previewContents .preview {
  margin: 6px 0 16px;
  min-height: 42px;
}
.charge {
  margin: 0 20px;
  border-top: 1px solid var(--line);
  padding: 12px 0;
}
.b-panel.checkcard {
  padding: 18px 20px;
}
.checkcard h3 {
  justify-content: space-between;
  font-size: 15px;
}
.checkcard h3 span {
  font-size: 13px;
}
.meter {
  height: 5px;
  display: flex;
  gap: 5px;
  margin: 12px 0 6px;
}
.meter span {
  flex: 1;
  background: var(--line);
  border-radius: 6px;
}
.meter .filled {
  background: var(--buy-primary);
}
.checks {
  gap: 0 16px;
  flex-wrap: wrap;
  font-size: 13px;
}
.checks button {
  color: var(--ink);
  gap: 4px;
}
.checkcard p {
  margin-top: 6px;
}
.payline {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 15px 16px;
  background: var(--tint);
  border-radius: 14px;
  color: var(--buy-heading);
}
.payline svg {
  margin-top: 3px;
}
.payline b {
  font-weight: 600;
  font-size: 14px;
}
.payline p {
  margin-top: 4px;
}
@media (max-width: 1023px) {
  .fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fields > :first-child {
    grid-column: 1/-1;
  }
}
@media (max-width: 767px) {
  .checkcard,
  .edit-heading p {
    display: none;
  }
  .editor .mobile-safety {
    display: block;
    font-size: 12px;
    color: var(--muted);
  }
  .formfoot {
    gap: 6px;
    padding-top: 10px;
    flex-wrap: wrap;
  }
  .formfoot .go {
    min-width: 106px;
    padding-inline: 10px;
    margin-left: auto;
  }
  .jump {
    gap: 4px;
    flex-wrap: wrap;
  }
  .jump > svg {
    display: none;
  }
  .stepnote {
    font-size: 12px;
  }
  .editor form {
    padding: 16px 14px;
    gap: 14px;
  }
  .editor .fields {
    gap: 10px;
  }
}
@media (max-width: 359px) {
  .formfoot .go {
    width: 100%;
  }
  .formfoot .stepnote {
    margin-inline: auto;
  }
}
</style>
