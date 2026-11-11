<script setup lang="ts">
const props = defineProps<{ count: number }>();

function label(n: number): string {
	return n > 9 ? '9+' : String(n);
}
</script>

<template>
	<span class="counter">{{ label(props.count) }}</span>
</template>
