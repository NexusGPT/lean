<script setup lang="ts">
const props = defineProps<{ count: number }>();

function label(n: number): string {
	return n > 99 ? '99+' : String(n);
}
</script>

<template>
	<span class="counter">{{ label(props.count) }}</span>
</template>
