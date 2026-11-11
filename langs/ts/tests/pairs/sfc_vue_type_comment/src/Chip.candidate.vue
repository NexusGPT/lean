<script setup lang="ts">
const props = defineProps<{
	/** the text the chip shows, as given (never trimmed) */
	text: string;
}>();
</script>

<template>
	<em>{{ props.text }}</em>
</template>
