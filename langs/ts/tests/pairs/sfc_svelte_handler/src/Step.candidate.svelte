<script lang="ts">
	let { start }: { start: number } = $props();
	let n = $state(start);
</script>

<button onclick={() => (n += 2)}>{n}</button>
