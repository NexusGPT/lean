<script lang="ts">
	let { n }: { n: number } = $props();
</script>

{#if n >= 0}
	<b class="count">{n}</b>
{/if}
