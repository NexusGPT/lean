<script setup lang="ts">
import type { Count } from './types';

const props = defineProps<{ n: Count }>();
</script>

<template>
	<b>{{ props.n > 0 ? 'some' : 'none' }}</b>
</template>
