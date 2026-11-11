<script setup lang="ts">
import type { Props } from './types';
const props = defineProps<Props>();

function label(n: number): string {
	return n > 99 ? '99+' : String(n);
}
</script>

<template>
	<span class="counter">{{ label(props.count) }}</span>
</template>
