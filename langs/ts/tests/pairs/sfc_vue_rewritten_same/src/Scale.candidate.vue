<script setup lang="ts">
const props = defineProps<{ n: number }>();
const factor = 4 / 2;
function double(): number {
	return props.n * factor;
}
</script>

<template>
	<button class="b" @click="double">{{ props.n * factor }}</button>
</template>
