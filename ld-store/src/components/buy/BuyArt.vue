<template>
  <img v-if="icon" :src="icon" alt="" aria-hidden="true" />
  <ClipboardList v-else aria-hidden="true" />
</template>
<script setup>
import { computed } from 'vue'
import { ClipboardList } from '@lucide/vue'
import { categories } from './presentation'
import art0 from '@/assets/buy/0.svg'
import art1 from '@/assets/buy/1.svg'
import art2 from '@/assets/buy/2.svg'
import art3 from '@/assets/buy/3.svg'
import art4 from '@/assets/buy/4.svg'
import art5 from '@/assets/buy/5.svg'
import art6 from '@/assets/buy/6.svg'
const props = defineProps({ category: String })
const icon = computed(() =>
  props.category ? [art1, art2, art3, art4, art5, art6][categories.indexOf(props.category)] : art0
)
</script>
