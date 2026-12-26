// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import SellerDrawer from './SellerDrawer.vue'

it('keeps the drawer above the seller navigation and returns focus to its trigger', async () => {
  const shell = document.createElement('div')
  shell.className = 'seller-shell'
  shell.innerHTML = '<main class="seller-workspace"><div class="seller-view-stage"><button>详情</button></div></main>'
  document.body.append(shell)
  const stage = shell.querySelector('.seller-view-stage')
  const trigger = stage.querySelector('button')
  const overflow = document.body.style.overflow
  const wrapper = mount(SellerDrawer, { attachTo: stage, props: { open: false } })
  try {
    trigger.focus()
    await wrapper.setProps({ open: true })
    await flushPromises()
    const dialog = shell.querySelector('[role="dialog"]')
    expect(dialog.closest('.seller-workspace')).toBeNull()
    expect(document.activeElement).toBe(dialog)
    dialog.querySelector('[aria-label="关闭详情"]').click()
    expect(wrapper.emitted('close')).toHaveLength(1)
    await wrapper.setProps({ open: false })
    expect(document.activeElement).toBe(trigger)
    expect(document.body.style.overflow).toBe(overflow)
    await wrapper.setProps({ open: true })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('close')).toHaveLength(2)
  } finally {
    wrapper.unmount()
    shell.remove()
  }
  expect(document.body.style.overflow).toBe(overflow)
})
