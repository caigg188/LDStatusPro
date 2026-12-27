<template>
  <span ref="glare" class="tilt-glare" aria-hidden="true"></span>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, onDeactivated } from 'vue'

// Place directly inside the card. Only the hovered card needs a compositing layer.
const glare = ref(null)
const maxTilt = 10
const perspective = 1000
const scale = 1.02
const speed = 400
let card
let frame, resetTimer, motion
let hovering = false
let x = 0, y = 0, targetX = 0, targetY = 0, zoom = 1, opacity = 0

function approach(current, target, factor) {
  return Math.abs(target - current) < 0.001 ? target : current + (target - current) * factor
}

function animate() {
  frame = null
  if (!hovering) return
  x = approach(x, targetX, 0.08)
  y = approach(y, targetY, 0.08)
  zoom = approach(zoom, scale, 0.06)
  opacity = approach(opacity, 1, 0.05)
  card.style.transform = `perspective(${perspective}px) rotateX(${y * maxTilt}deg) rotateY(${-x * maxTilt}deg) scale3d(${zoom}, ${zoom}, ${zoom})`
  glare.value.style.setProperty('--glare-x', (x + 1) * 50 + '%')
  glare.value.style.setProperty('--glare-y', (y + 1) * 50 + '%')
  glare.value.style.opacity = String(opacity)
  if (x !== targetX || y !== targetY || zoom !== scale || opacity !== 1) {
    frame = requestAnimationFrame(animate)
  }
}

function move(event) {
  if (!hovering || event.pointerType === 'touch') return
  const rect = card.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  targetX = ((event.clientX - rect.left) / rect.width) * 2 - 1
  targetY = ((event.clientY - rect.top) / rect.height) * 2 - 1
  if (frame == null) frame = requestAnimationFrame(animate)
}

function enter(event) {
  if (hovering || event.pointerType === 'touch') return
  motion = window.matchMedia?.('(prefers-reduced-motion: reduce), (hover: none), (pointer: coarse)')
  if (motion?.matches) return
  motion?.addEventListener?.('change', reset)
  clearTimeout(resetTimer)
  resetTimer = null
  card.style.transition = ''
  card.style.willChange = 'transform'
  hovering = true
  move(event)
}

function stop() {
  hovering = false
  motion?.removeEventListener?.('change', reset)
  motion = null
  if (frame != null) cancelAnimationFrame(frame)
  frame = null
  x = y = targetX = targetY = opacity = 0
  zoom = 1
  glare.value.style.opacity = '0'
}

function leave() {
  if (!hovering) return
  stop()
  card.style.transition = `transform ${speed}ms cubic-bezier(0.23, 1, 0.32, 1)`
  card.style.transform = `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`
  resetTimer = window.setTimeout(reset, speed)
}

function reset() {
  if (!card || (!hovering && !resetTimer)) return
  clearTimeout(resetTimer)
  resetTimer = null
  stop()
  card.style.transform = ''
  card.style.transition = ''
  card.style.willChange = ''
}

onMounted(() => {
  card = glare.value.parentElement
  card.addEventListener('pointerenter', enter)
  card.addEventListener('pointermove', move)
  card.addEventListener('pointerleave', leave)
})
onDeactivated(reset)
onBeforeUnmount(() => {
  reset()
  card?.removeEventListener('pointerenter', enter)
  card?.removeEventListener('pointermove', move)
  card?.removeEventListener('pointerleave', leave)
})
</script>

<style scoped>
.tilt-glare {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  z-index: 20;
  opacity: 0;
  background: radial-gradient(circle at var(--glare-x, 50%) var(--glare-y, 50%), var(--palette-rgba-255-255-255-0p25), transparent 60%);
  transition: opacity 0.3s ease;
}
@media (prefers-reduced-motion: reduce) {
  .tilt-glare { transition: none; }
}
</style>
