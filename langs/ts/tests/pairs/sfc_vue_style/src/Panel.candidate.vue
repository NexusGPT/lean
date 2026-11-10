<script setup lang="ts">
const props = defineProps<{ title: string }>();
</script>

<template>
	<section :class="$style.panel">{{ props.title }}</section>
</template>

<style module>
.panel {
	display: flex;
	overflow-x: hidden;
}
</style>
