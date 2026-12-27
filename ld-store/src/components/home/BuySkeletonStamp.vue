<template>
  <span class="skeleton-stamp" :class="motif" aria-hidden="true">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <g v-if="motif === 'letter'">
        <rect x="3.5" y="7" width="25" height="18.5" rx="4" fill="var(--wash)" />
        <path d="m4.6 9 9.1 7.2c1.4 1.1 3.2 1.1 4.6 0l9.1-7.2M4.9 23.5l7.2-7.9m15 7.9-7.2-7.9" />
        <circle cx="16" cy="17" r="3.25" fill="currentColor" stroke="var(--tile)" stroke-width="1.2" />
      </g>
      <g v-else-if="motif === 'chat'">
        <path d="M16 5C8.8 5 3.8 9 3.8 15.1c0 3.1 1.5 5.7 4.1 7.5L6.5 28l6.6-3.1c.9.2 1.9.3 2.9.3 6.9 0 12.1-4.1 12.1-10.1S23.1 5 16 5Z" fill="var(--wash)" />
        <g stroke="none" fill="currentColor">
          <circle cx="11" cy="15" r="1.35" />
          <circle cx="16" cy="15" r="1.35" />
          <circle cx="21" cy="15" r="1.35" />
        </g>
      </g>
      <g v-else-if="motif === 'plane'">
        <path d="M3.5 14 28 4l-6.4 24-7.7-8.6-4.1 4.3.9-7Z" fill="var(--wash)" />
        <path d="M10.7 16.7 28 4 13.9 19.4" />
      </g>
      <g v-else>
        <path d="M6.7 7.2a3.2 3.2 0 0 1 3.2-3.3H20l5.4 5.6v15.2a3.2 3.2 0 0 1-3.2 3.2H9.9a3.2 3.2 0 0 1-3.2-3.2Z" fill="var(--wash)" />
        <path d="M19.5 4v4a2 2 0 0 0 2 2h3.8M11 14h10M11 18.3h10M11 22.6h5.5" />
      </g>
    </svg>
  </span>
</template>

<script setup>
defineProps({ motif: { type: String, required: true } })
</script>

<style scoped>
.skeleton-stamp {
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--tile);
}
svg {
  width: 61%;
  height: 61%;
}
.letter {
  --tile: var(--buy-skeleton-letter-tile);
  --wash: var(--buy-skeleton-letter-wash);
  color: var(--buy-skeleton-letter-ink);
}
.chat {
  --tile: var(--buy-skeleton-chat-tile);
  --wash: var(--buy-skeleton-chat-wash);
  color: var(--buy-skeleton-chat-ink);
}
.plane {
  --tile: var(--buy-skeleton-plane-tile);
  --wash: var(--buy-skeleton-plane-wash);
  color: var(--buy-skeleton-plane-ink);
}
.note {
  --tile: var(--buy-skeleton-note-tile);
  --wash: var(--buy-skeleton-note-wash);
  color: var(--buy-skeleton-note-ink);
}
@media (max-width: 767px) {
  .skeleton-stamp {
    border-radius: 10px;
  }
}
</style>
