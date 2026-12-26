<template>
  <div>
    <label :for="id">
      {{ label }}
      <slot v-bind="{ id, name, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error ? errorId : undefined }" />
    </label>
    <p v-if="error" :id="errorId" class="form-error">{{ error }}</p>
  </div>
</template>

<script setup>
import { useId } from 'vue'

defineProps({
  name: { type: String, required: true },
  label: { type: String, required: true },
  error: String
})
const id = useId()
const errorId = id + '-error'
</script>
