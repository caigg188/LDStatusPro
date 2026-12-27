// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import CardTilt from '@/components/common/CardTilt.vue'

let wrapper

function setup(disabled = false) {
  vi.useFakeTimers()
  const media = Object.assign(new globalThis.EventTarget(), { matches: disabled })
  vi.stubGlobal('matchMedia', () => media)
  vi.stubGlobal('requestAnimationFrame', cb => globalThis.setTimeout(cb, 16))
  vi.stubGlobal('cancelAnimationFrame', id => globalThis.clearTimeout(id))
  wrapper = mount({ render: () => h('article', [h(CardTilt)]) })
  const card = wrapper.element
  vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 200, height: 100 })
  function point(type, x = 150, pointerType = 'mouse') {
    card.dispatchEvent(Object.assign(new globalThis.MouseEvent(type, { clientX: x, clientY: 25 }), { pointerType }))
  }
  return { point, media, style: card.style, glare: card.firstElementChild.style }
}

afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('指针移动时倾斜与高光跟随，静止后停止排帧，快速移回不受旧复位任务影响', () => {
  const { point, style, glare } = setup()
  point('pointerenter')
  vi.advanceTimersByTime(3000)
  expect(style.transform).toContain('rotateX(-5deg) rotateY(-5deg)')
  expect(style.transform).toContain('scale3d(1.02, 1.02, 1.02)')
  expect(glare.getPropertyValue('--glare-x')).toBe('75%')
  expect(vi.getTimerCount()).toBe(0)
  point('pointermove', 50)
  vi.advanceTimersByTime(3000)
  expect(glare.getPropertyValue('--glare-x')).toBe('25%')
  point('pointerleave')
  expect(glare.opacity).toBe('0')
  point('pointerenter')
  vi.advanceTimersByTime(500)
  expect(style.willChange).toBe('transform')
  point('pointerleave')
  vi.advanceTimersByTime(400)
  expect(style.transform).toBe('')
  expect(style.willChange).toBe('')
  expect(vi.getTimerCount()).toBe(0)
})

it('触摸、无悬停能力或偏好减少动效时不启用倾斜', () => {
  const { point, style, media } = setup(true)
  point('pointerenter')
  media.matches = false
  point('pointerenter', 50, 'touch')
  expect(style.willChange).toBe('')
  expect(vi.getTimerCount()).toBe(0)
})

it('悬停期间切换到减少动效时立即复位并取消待执行帧', () => {
  const { point, style, media } = setup()
  point('pointerenter')
  vi.advanceTimersByTime(48)
  expect(style.transform).toContain('perspective')
  media.matches = true
  media.dispatchEvent(new globalThis.Event('change'))
  expect(style.transform).toBe('')
  expect(vi.getTimerCount()).toBe(0)
})
