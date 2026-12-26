export function normalizePriceFilterInput(value) {
  const text = String(value ?? '').trim()
  if (!text) return null
  const parsed = Number.parseFloat(text)
  if (!Number.isFinite(parsed)) return null
  return Math.max(0, Math.round(parsed * 100) / 100)
}

export function normalizePriceFilterRange(priceMin, priceMax) {
  let normalizedMin = normalizePriceFilterInput(priceMin)
  let normalizedMax = normalizePriceFilterInput(priceMax)
  if (normalizedMin !== null && normalizedMax !== null && normalizedMin > normalizedMax) {
    ;[normalizedMin, normalizedMax] = [normalizedMax, normalizedMin]
  }
  return { priceMin: normalizedMin, priceMax: normalizedMax }
}

// Both marketplaces consume the server's viewer-specific ordering and icons.
export function marketCategoriesFor(categories) {
  if (!Array.isArray(categories)) return []
  return categories.filter(item => item?.name && !['小店', '友情小店'].includes(item.name))
}
