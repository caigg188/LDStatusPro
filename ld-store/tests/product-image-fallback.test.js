// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount, RouterLinkStub } from '@vue/test-utils'
import { nextTick } from 'vue'
import { PackageOpen } from '@lucide/vue'
import ProductImage from '@/components/product/ProductImage.vue'
import ProductCard from '@/components/product/ProductCard.vue'
import ProductMedia from '@/components/product-detail/ProductMedia.vue'
import HotboardProductRow from '@/components/home/HotboardProductRow.vue'

vi.mock('@/stores/product', () => ({ useProductStore: () => ({ isProductBlocked: () => false }) }))
enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const product = { id: 32, name: '模拟物品', imageUrl: '/broken.webp', price: 10, stock: 5 }
const global = { stubs: { RouterLink: RouterLinkStub, AvatarImage: true } }
const fallback = '.product-image-fallback'

describe('物品封面加载失败', () => {
  it('从骨架切换到云朵，换图后重新加载并保留原有优先级', async () => {
    const card = mount(ProductCard, { props: { product, imageLoading: 'eager', fetchPriority: 'high' }, global })
    expect(card.find('.cover-skeleton').exists()).toBe(true)
    const first = card.get('.product-cover img')
    expect(first.attributes()).toMatchObject({ loading: 'eager', fetchpriority: 'high', alt: product.name })
    await first.trigger('error')
    expect(card.find('.cover-skeleton').exists()).toBe(false)
    expect(card.find('.product-cover img').exists()).toBe(false)
    expect(card.get(fallback).attributes('aria-label')).toBe('图片暂不可用')

    await card.setProps({ product: { ...product, imageUrl: '/fixed.webp' } })
    expect(card.find('.cover-skeleton').exists()).toBe(true)
    const next = card.get('.product-cover img')
    expect(next.attributes('src')).toBe('/fixed.webp')
    await next.trigger('load')
    expect(card.find('.cover-skeleton').exists()).toBe(false)
    expect(card.find(fallback).exists()).toBe(false)
    await card.setProps({ product: { ...product, imageUrl: '' } })
    expect(card.find('.cover-placeholder').exists()).toBe(true)
    expect(card.find(fallback).exists()).toBe(false)
  })

  it('懒加载图片进入视口才计时，超时后保留原请求，迟到的成功响应可恢复封面', async () => {
    vi.useFakeTimers()
    let notify
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) { notify = callback }
      observe() {}
      disconnect() {}
    })
    const view = mount(ProductImage, {
      props: { src: '/slow.webp', alt: '慢图', loading: 'lazy' },
      slots: { loading: '<i class="waiting"></i>' }
    })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(view.find('.waiting').exists()).toBe(true)
    notify([{ isIntersecting: true }])
    await vi.advanceTimersByTimeAsync(9999)
    expect(view.find(fallback).exists()).toBe(false)
    const image = view.get('img')
    await vi.advanceTimersByTimeAsync(1)
    expect(view.find('.waiting').exists()).toBe(false)
    expect(view.find(fallback).exists()).toBe(true)
    expect(view.get('img').element).toBe(image.element)
    await image.trigger('load')
    expect(view.find(fallback).exists()).toBe(false)
    expect(view.emitted('load')).toHaveLength(1)
    expect(view.get('img').attributes('aria-hidden')).toBeUndefined()
  })

  it('旧地址的响应与计时器不会覆盖新图，卸载后取消计时', async () => {
    vi.useFakeTimers()
    const view = mount(ProductImage, { props: { src: '/old.webp', alt: '' } })
    const old = view.get('img')
    await vi.advanceTimersByTimeAsync(8000)
    await view.setProps({ src: '/new.webp' })
    await old.trigger('error')
    await old.trigger('load')
    await vi.advanceTimersByTimeAsync(3000)
    expect(view.get('img').attributes('src')).toBe('/new.webp')
    expect(view.emitted('load')).toBeUndefined()
    expect(view.find(fallback).exists()).toBe(false)
    view.unmount()
    await nextTick()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('失效的详情图不提供大图入口，折扣信息仍可见', async () => {
    const view = mount(ProductMedia, { props: {
      product, categoryIcon: PackageOpen, coverStyle: {}, landscape: false,
      hasDiscount: true, discountPercent: 20, canPreview: false
    } })
    await view.get('img').trigger('error')
    expect(view.find(fallback).exists()).toBe(true)
    expect(view.get('button').element.disabled).toBe(true)
    expect(view.find('.media-zoom-hint').exists()).toBe(false)
    expect(view.get('.discount-tag').text()).toBe('-20%')
    await view.get('button').trigger('click')
    expect(view.emitted('open')).toBeUndefined()
    await view.setProps({ product: { ...product, imageUrl: '/fixed.webp' } })
    await view.get('img').trigger('load')
    expect(view.emitted('load')).toHaveLength(1)
    await view.setProps({ canPreview: true })
    await view.get('button').trigger('click')
    expect(view.emitted('open')).toHaveLength(1)
  })

  it('榜单坏图保留缩略图位置和物品链接', async () => {
    const row = mount(HotboardProductRow, { props: { item: product, metric: 'views' }, global })
    await row.get('img').trigger('error')
    expect(row.find('.product-image .cloud-art').exists()).toBe(true)
    expect(row.getComponent(RouterLinkStub).props('to')).toBe('/product/32')
  })
})
