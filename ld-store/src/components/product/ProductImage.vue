<template>
  <span class="product-picture" :class="{ 'with-skeleton': $slots.loading, 'is-loaded': status === 'loaded' }">
    <img
      v-if="status !== 'error'"
      :key="src"
      ref="image"
      :src="src"
      :alt="alt"
      :loading="loading"
      :fetchpriority="fetchpriority"
      :aria-hidden="status === 'slow' || undefined"
      @load="settle($event, 'loaded')"
      @error="settle($event, 'error')"
    />
    <span v-if="status === 'slow' || status === 'error'" class="product-image-fallback" role="img" aria-label="图片暂不可用">
      <svg class="clouds" viewBox="0 0 380 220" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">
        <path opacity=".42" d="M0 130C25 121 49 134 55 152Q82 146 100 167Q129 163 133 195L92 220H0ZM380 109C356 102 330 123 330 148Q295 143 289 168Q257 168 247 201L210 220H380Z" />
        <path opacity=".56" d="M0 160Q29 154 50 174C69 170 80 174 88 190Q110 178 127 205Q146 193 165 220H0ZM380 163C357 159 346 165 337 181Q309 173 299 194Q273 187 260 208Q221 201 216 220H380Z" />
      </svg>
      <span class="cloud-art" aria-hidden="true"></span>
      <span class="cloud-caption" aria-hidden="true">图片暂不可用</span>
    </span>
    <slot v-else-if="status === 'loading'" name="loading" />
  </span>
</template>

<script setup lang="ts">
import { ref, watch, watchPostEffect } from 'vue'

const props = defineProps<{
  src: string
  alt: string
  loading?: 'eager' | 'lazy'
  fetchpriority?: 'high' | 'low' | 'auto'
}>()
const emit = defineEmits<{ load: [event: Event] }>()
const image = ref<HTMLImageElement>()
const status = ref<'loading' | 'slow' | 'loaded' | 'error'>('loading')

watch(() => props.src, () => { status.value = 'loading' })

function settle(event: Event, result: 'loaded' | 'error') {
  if (event.target !== image.value) return
  status.value = result
  if (result === 'loaded') emit('load', event)
}

// 只给已进入视口的懒加载图片计时。慢请求保留原 img，成功后直接恢复，无需重发。
watchPostEffect((onCleanup) => {
  const element = image.value
  if (!element || status.value !== 'loading') return
  let timer: number | undefined
  let observer: IntersectionObserver | undefined
  function startTimer() {
    if (element !== image.value || status.value !== 'loading' || timer !== undefined) return
    observer?.disconnect()
    timer = window.setTimeout(() => { status.value = 'slow' }, 10_000)
  }
  if (props.loading === 'lazy' && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) startTimer()
    })
    observer.observe(element)
  } else {
    startTimer()
  }
  onCleanup(() => {
    observer?.disconnect()
    window.clearTimeout(timer)
  })
})
</script>

<style scoped>
.product-picture {
  position: relative;
  display: block;
  overflow: hidden;
}

.product-picture > img {
  display: block;
  width: 100%;
  height: 100%;
  max-height: inherit;
  object-fit: inherit;
}

.with-skeleton > img {
  opacity: 0;
  transform: scale(1.02);
  transition: opacity 0.4s ease, transform 0.4s ease;
}

.with-skeleton.is-loaded > img {
  opacity: 1;
  transform: scale(1);
}

@media (prefers-reduced-motion: reduce) {
  .with-skeleton > img { transition: none; }
}

.product-image-fallback {
  position: absolute;
  inset: 0;
  container-type: size;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(4px, 4%, 13px);
  background: var(--product-fallback-sky);
  color: var(--product-fallback-text);
  pointer-events: none;
}

.clouds {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: var(--product-fallback-clouds);
  opacity: .36;
}

.cloud-art {
  position: relative;
  width: min(86%, 75cqh, 210px);
  height: min(50cqh, 56cqw, 140px);
  background: url('@/assets/product-image-cloud.webp') center / contain no-repeat;
}

.cloud-caption {
  position: relative;
  font: 500 clamp(12px, 8.2cqh, 16px) / 1.45 var(--font-sans);
  letter-spacing: .055em;
  white-space: nowrap;
}

/* 窄卡片给左右角标留位，缩略图只保留云朵。 */
@container (max-width: 205px) {
  .cloud-art { width: calc(100% - 98px); height: max(54px, 46cqh); margin-top: 10px; }
}
@container (max-height: 105px) {
  .cloud-art { height: 54px; margin-top: 6px; }
}
@container (max-width: 155px) and (min-height: 106px) {
  .cloud-art { width: 80%; height: 54px; margin-top: 28px; }
}
/* 双角标之间宽度不足时，整朵云移到角标下方。 */
@container (max-width: 256px) {
  .product-card--featured .cloud-art { width: 80%; height: clamp(30px, 100cqh - 68px, 70px); margin-top: 30px; }
}
@container (max-width: 120px) or (max-height: 78px) {
  .clouds, .cloud-caption { display: none; }
  .cloud-art { width: 96%; height: min(62cqh, 62cqw); margin: 0; }
}
</style>
