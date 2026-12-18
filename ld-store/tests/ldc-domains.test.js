import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ldcNotifyUrl, ldcReturnUrl } from '../src/config/ldc'

describe('storefront public endpoints', () => {
  it('uses one canonical pair for both merchant entry points', () => {
    expect(ldcNotifyUrl).toBe('https://api2.ldcstore.com/api/shop/ldc/notify')
    expect(ldcReturnUrl).toBe('https://api2.ldcstore.com/api/shop/ldc/return')
    for (const name of ['Settings', 'Publish']) {
      const page = readFileSync(`src/views/${name}.vue`, 'utf8')
      expect(page).toContain('{{ ldcNotifyUrl }}')
      expect(page).toContain('{{ ldcReturnUrl }}')
      expect(page).not.toContain('ldspro.qzz.io/api/shop/ldc/')
    }
  })

  it('permits both sets of endpoints in both response policies', () => {
    for (const file of ['public/_headers', 'public/_worker.js']) {
      const policy = readFileSync(file, 'utf8').match(/connect-src [^;]+/)[0].split(' ')
      for (const zone of ['ldcstore.com', 'ldspro.qzz.io']) {
        for (const host of ['api', 'api1', 'api2']) expect(policy).toContain(`https://${host}.${zone}`)
      }
    }
  })
})
