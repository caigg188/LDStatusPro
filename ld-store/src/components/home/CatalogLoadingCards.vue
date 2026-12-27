<template>
  <span class="catalog-loading" role="img" :aria-label="label">
    <span class="card-stack" aria-hidden="true">
      <svg
        v-for="tone in ['slate', 'sage', 'amber']"
        :key="tone"
        :class="['mini-card', tone]"
        viewBox="0 0 23 28"
        fill="none"
        focusable="false"
      >
        <rect x="1.4" y="2" width="20.4" height="24.2" rx="3.2" fill="currentColor" opacity=".08" />
        <rect x=".7" y=".7" width="20.5" height="24.7" rx="3.15" fill="var(--catalog-card-paper)" stroke="var(--catalog-card-edge)" stroke-width="1.05" />
        <rect x="3.15" y="3.05" width="15.65" height="10.45" rx="1.55" fill="var(--cover)" />
        <path d="m3.2 11.2 3.25-2.9a1.6 1.6 0 0 1 2.05 0l2.5 2.12 2.2-1.6a1.35 1.35 0 0 1 1.7.02l3.85 2.76v.45c0 .84-.68 1.52-1.52 1.52H4.7c-.83 0-1.5-.67-1.5-1.5z" fill="var(--ridge)" />
        <circle cx="14.5" cy="6.25" r="1.25" fill="var(--accent)" />
        <path d="M3.7 16.8h11.6" stroke="var(--catalog-card-ink)" stroke-width="1.1" stroke-linecap="round" />
        <path d="M3.7 20.4h5.3" stroke="var(--accent)" stroke-width="1.4" stroke-linecap="round" />
      </svg>
    </span>
  </span>
</template>

<script setup>
defineProps({ label: { type: String, default: '正在加载商品' } })
</script>

<style scoped>
.catalog-loading {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  width: min(244px, 68vw);
  height: 54px;
  color: var(--text-muted-semantic);
}

.catalog-loading::before {
  content: "";
  position: absolute;
  inset: -8px 0;
  z-index: -1;
  background: radial-gradient(ellipse at center, var(--surface-canvas) 14%, color-mix(in srgb, var(--surface-canvas) 95%, transparent) 44%, transparent 74%);
}

.card-stack {
  position: relative;
  width: 59px;
  height: 33px;
  mask-image: linear-gradient(90deg, transparent, currentColor 14%, currentColor 94%, transparent);
}

.mini-card {
  position: absolute;
  top: 3px;
  left: 19px;
  width: 23px;
  height: 28px;
  overflow: visible;
  transform-origin: 50% 77%;
}

.amber {
  --cover: var(--catalog-card-amber-cover);
  --ridge: var(--catalog-card-amber-ridge);
  --accent: var(--catalog-card-amber-ink);
  z-index: 3;
  transform: translate(-6.2px, 1.8px) rotate(-6deg);
  animation-delay: -2.4s;
}

.sage {
  --cover: var(--catalog-card-sage-cover);
  --ridge: var(--catalog-card-sage-ridge);
  --accent: var(--catalog-card-sage-ink);
  z-index: 2;
  transform: translate(1.8px, -.8px) rotate(2deg) scale(.94);
  animation-delay: -1.2s;
}

.slate {
  --cover: var(--catalog-card-slate-cover);
  --ridge: var(--catalog-card-slate-ridge);
  --accent: var(--catalog-card-slate-ink);
  z-index: 1;
  transform: translate(8.5px, -2.5px) rotate(10deg) scale(.87);
}

@media (prefers-reduced-motion: no-preference) {
  .mini-card {
    animation-name: advance-card;
    animation-duration: 3.6s;
    animation-iteration-count: infinite;
  }
}

@keyframes advance-card {
  0% { opacity: 0; z-index: 0; transform: translate(15px, -3px) rotate(12deg) scale(.83); animation-timing-function: ease-out; }
  13%, 23% { opacity: 1; z-index: 1; transform: translate(8.5px, -2.5px) rotate(10deg) scale(.87); animation-timing-function: cubic-bezier(.33, 0, .19, 1); }
  39%, 51% { opacity: 1; z-index: 2; transform: translate(1.8px, -.8px) rotate(2deg) scale(.94); animation-timing-function: cubic-bezier(.36, 0, .2, 1); }
  68%, 79% { opacity: 1; z-index: 3; transform: translate(-6.2px, 1.8px) rotate(-6deg); animation-timing-function: cubic-bezier(.47, .02, .72, .75); }
  89% { opacity: 1; z-index: 4; transform: translate(-20px, -2.8px) rotate(-12deg) scale(.98); animation-timing-function: ease-out; }
  97%, 100% { opacity: 0; z-index: 4; transform: translate(-26px, -4.8px) rotate(-15deg) scale(.95); }
}
</style>
