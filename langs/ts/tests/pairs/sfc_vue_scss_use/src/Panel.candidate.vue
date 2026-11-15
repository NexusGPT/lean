<script setup lang="ts">
const props = defineProps<{ title: string }>();
</script>

<template>
	<section :class="$style.panel">{{ props.title }}</section>
</template>

<style lang="scss" module>
@use './tokens' as t;

.panel {
	padding: t.$gap * 2;
	&:hover {
		color: red;
	}
}
</style>
