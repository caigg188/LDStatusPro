import { describe, expect, it } from 'vitest'
import { CONTRACT_LAYOUT_FILES, spacingTokenViolations, validateStylePolicy } from '../scripts/check-style-tokens.mjs'

describe('semantic style token policy', () => {
  it('rejects altered spacing steps and off-scale density overrides', () => {
    const steps = Array.from({ length: 8 }, (_, i) => `--space-${i + 1}: ${(i + 1) * 4}px;`).join(' ')
    const valid = `:root { ${steps} --banner-pad: var(--space-4) var(--space-3); }`
    expect(spacingTokenViolations(valid)).toEqual([])
    expect(spacingTokenViolations(valid.replace('12px', '10px'))).toHaveLength(1)
    expect(spacingTokenViolations(`${valid} @media (min-width: 768px) { :root { --card-pad: 10px; } }`))
      .toEqual([expect.stringContaining('--card-pad')])
    expect(spacingTokenViolations(valid.replace('var(--space-3)', 'var(--space-9)')))
      .toEqual([expect.stringContaining('--banner-pad')])
  })

  it('keeps component styles free of raw colors, broad transitions, and off-contract layout queries', () => {
    const result = validateStylePolicy()

    expect(result.files).toBeGreaterThan(70)
    expect(CONTRACT_LAYOUT_FILES).toContain('src/styles/tokens.css')
    expect(CONTRACT_LAYOUT_FILES).toContain('src/views/OrderConfirm.vue')
    expect(result.violations).toEqual([])
  })
})
