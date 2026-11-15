<script setup lang="ts">
const props = defineProps<{ title: string }>();
</script>

<template>
	<section :class="$style.panel">{{ props.title }}</section>
</template>

<style lang="scss" module>
@use '@theme/gap' as g;

.panel {
	margin: g.$gap * 3;
}
</style>
