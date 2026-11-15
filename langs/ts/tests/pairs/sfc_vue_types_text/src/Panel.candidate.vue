<script setup lang="ts">
import type { Count, Label } from './types';

// what the panel shows when nothing is counted
type Empty = Label;
const props = defineProps<{ n: Count }>();
</script>

<template>
	<b>{{ props.n >= 0 ? 'some' : 'none' }}</b>
</template>
