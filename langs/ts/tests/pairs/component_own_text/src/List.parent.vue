<script setup lang="ts">
import { computed } from 'vue';
import type { Item, Other } from './types';

const props = defineProps<{ items: Item[] }>();

function labelOf(item: Item): string {
	return item.label;
}

function count(): number {
	return props.items.length;
}

const total = computed(() => count());
</script>

<template>
	<ul :data-total="total"><li v-for="i in props.items" :key="i.id">{{ labelOf(i) }}</li></ul>
</template>
