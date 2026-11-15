<script setup lang="ts">
const props = defineProps<{ title: string }>();
</script>

<template>
	<section :class="$style.panel">{{ props.title }}</section>
</template>

<style lang="less" module>
.panel {
	display: flex;
}
</style>
