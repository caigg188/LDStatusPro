<template>
  <div class="empty-box" role="status">
    <svg viewBox="0 0 164 96" fill="none" class="empty-pic" aria-hidden="true">
      <ellipse cx="82" cy="88" rx="58" ry="4" fill="var(--tint)" />
      <path
        d="M11 56Q8 36 42 30M132 83Q157 77 152 58"
        stroke="var(--buy-edge)"
        stroke-dasharray="3 5"
        stroke-width="1.8"
        stroke-linecap="round"
      />
      <g stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <path d="M35 57L46 30H110L124 57V79Q124 86 117 86H43Q35 86 35 79Z" fill="var(--buy-edge)" />
        <g transform="rotate(-8 80 40)">
          <rect x="54" y="11" width="51" height="55" rx="7" fill="var(--paper)" />
          <path d="M65 24h21M65 34h28M65 44h14" stroke="var(--buy-edge)" stroke-width="4" />
        </g>
        <path
          d="M35 56H62Q66 56 68 62Q69 66 75 66H85Q92 66 93 61Q95 56 99 56H124V79Q124 86 117 86H42Q35 86 35 79Z"
          fill="var(--tint)"
        />
        <path d="M49 70H58" stroke-width="3.6" stroke="var(--accent)" />
        <g v-if="filtered">
          <path d="M120 46l14 14" stroke-width="7" />
          <circle cx="110" cy="34" r="18" fill="var(--paper)" />
          <path d="M99 34q1-9 11-10" stroke="var(--buy-edge)" stroke-width="4" />
        </g>
        <g v-else>
          <circle cx="113" cy="36" r="18.5" fill="var(--buy-peach)" />
          <path d="M107 33v2M119 33v2M110 40q3 4 6 0" stroke="var(--buy-on-primary)" />
        </g>
      </g>
      <path
        d="M26 13Q27 24 39 25Q28 26 26 37Q24 26 14 25Q25 24 26 13M136 7Q137 16 146 17Q137 18 136 27Q134 18 125 17Q134 16 136 7"
        fill="var(--buy-peach)"
      />
    </svg>
    <h2>{{ title }}</h2>
    <p v-if="hint">{{ hint }}</p>
    <slot />
  </div>
</template>
<script setup>
defineProps({ filtered: Boolean, title: { type: String, required: true }, hint: String })
</script>
<style scoped>
.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  background: color-mix(in srgb, var(--paper) 88%, transparent);
  padding: 32px 16px 36px;
  border: 1px dashed var(--line);
  border-radius: 18px;
  text-align: center;
}
.empty-pic {
  width: 142px;
}
.empty-box p {
  color: var(--muted);
  margin-bottom: 8px;
}
@media (max-width: 767px) {
  .empty-box {
    padding: 24px 16px;
    font-size: 13px;
  }
  .empty-pic {
    width: 112px;
  }
  .empty-box h2 {
    font-size: 16px;
  }
}
</style>
