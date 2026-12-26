import { categories } from '@/components/buy/presentation'

// 与 API 的 requestSchema 保持一致。内容审核仍由服务端执行。
function compact(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\p{M}\p{P}\p{S}\s]/gu, '')
}

const textRules = {
  title: ['求购标题', 4, 60, '请写明需要的服务'],
  details: ['需求说明', 10, 2000, '请说明具体需求和预期效果'],
  deliverables: ['交付内容', 4, 500, '请列出要交付的成果'],
  acceptance: ['验收标准', 4, 500, '请说明如何验收成果']
}
const placeholder = /^(?:详聊|私聊|如题|见标题|同上|随便|测试|待定|不知道|无|暂无)+$/u

export function validateBuyRequest(form, deadline, now) {
  const errors = {}
  const normalized = {}
  for (const [key, [label, min, max, hint]] of Object.entries(textRules)) {
    const text = typeof form[key] === 'string' ? form[key].trim() : ''
    const value = compact(text)
    normalized[key] = value
    if (!text) errors[key] = `请填写${label}`
    else if (text.length > max) errors[key] = `${label}不能超过 ${max} 个字符`
    else if (placeholder.test(value) || (value.length >= min && new Set(value).size < 4))
      errors[key] = `${hint}，避免重复或占位文字`
    else if (value.length < min) errors[key] = `${label}至少需要 ${min} 个有效字符，空格和标点不计入`
  }
  if (!errors.details && normalized.details === normalized.title)
    errors.details = '需求说明与标题相同，请补充使用场景和预期效果'
  if (!errors.acceptance && normalized.acceptance === normalized.deliverables)
    errors.acceptance = '验收标准与交付内容相同，请说明怎样才算合格'

  if (!categories.includes(form.category)) errors.category = '请选择服务分类'
  const price = String(form.price ?? '').trim()
  if (!price) errors.price = '请填写参考预算'
  else if (!Number.isFinite(Number(price)) || Number(price) < 0.01 || Number(price) > 99999.99)
    errors.price = '预算须在 0.01 到 99999.99 LDC 之间'
  else if (!/^\d+(?:\.\d{1,2})?$/.test(price)) errors.price = '预算最多保留两位小数'
  if (!Number.isFinite(deadline) || deadline <= now || deadline > now + 90 * 86400000 + 60000)
    errors.days = '请重新选择 90 天内的截止时间'
  return errors
}
