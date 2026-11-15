<script setup lang="ts">
interface CardProps {
	title: string;
	count: number;
}
const props = defineProps<CardProps>();

function heading(): string {
	return props.title;
}
</script>

<template>
	<h2>{{ heading() }}</h2>
</template>
