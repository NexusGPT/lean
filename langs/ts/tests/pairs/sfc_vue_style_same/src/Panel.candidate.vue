<script setup lang="ts">
const props = defineProps<{ title: string }>();
</script>

<template>
	<section :class="$style.panel">{{ props.title }}</section>
</template>

<style scoped>
/* the panel scrolls sideways */
.panel {
	display: flex;
	overflow-x:   auto;
}
</style>
