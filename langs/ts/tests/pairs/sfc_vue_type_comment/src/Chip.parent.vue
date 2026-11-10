<script setup lang="ts">
const props = defineProps<{
	/** the text the chip shows */
	text: string;
}>();
</script>

<template>
	<em>{{ props.text }}</em>
</template>
