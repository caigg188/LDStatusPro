<template>
  <section class="seller-page-toolbar">
    <div class="seller-page-lead">
      <div>
        <p v-if="eyebrow">{{ eyebrow }}</p>
        <div class="seller-page-description"><slot name="description">{{ description }}</slot></div>
      </div>
      <div v-if="$slots.actions" class="seller-page-actions"><slot name="actions" /></div>
    </div>
    <SellerFilterBar v-if="$slots.default"><slot /></SellerFilterBar>
    <div v-if="$slots.summary" class="seller-filter-summary"><slot name="summary" /></div>
  </section>
</template>

<script setup>
import SellerFilterBar from '@/components/seller/SellerFilterBar.vue'

defineProps({
  eyebrow: { type: String, default: '' },
  description: { type: String, default: '' }
})
</script>

<style scoped>
.seller-page-toolbar { margin-bottom: var(--space-4); }
.seller-page-lead { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
.seller-page-lead:not(:last-child) { margin-bottom: var(--space-3); }
.seller-page-lead > :first-child { min-width: 0; }
.seller-page-lead p { margin: 0 0 var(--space-1); color: var(--seller-jade); font-size: 11px; font-weight: 750; letter-spacing: .14em; }
.seller-page-description { max-width: 720px; color: var(--seller-muted); font-size: 14px; line-height: 1.65; }
.seller-page-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; flex-shrink: 0; max-width: 100%; }
.seller-filter-summary { display: flex; gap: 8px; flex-wrap: wrap; margin-top: var(--space-2); }
@media (max-width: 767px) {
  .seller-page-lead { align-items: flex-start; flex-direction: column; gap: var(--space-3); }
  .seller-page-actions { width: 100%; justify-content: stretch; }
  .seller-page-actions :deep(> *) { flex: 1; }
}
</style>
