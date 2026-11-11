<script setup lang="ts">
const props = defineProps<{ count: number }>();
</script>

<template>
	<span v-if="props.count >= 0" class="badge">{{ props.count }}</span>
</template>
