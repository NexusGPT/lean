<script lang="ts">
	let { start }: { start: number } = $props();
	let n = $state(start);

	const bump = () => {
		n += 1;
	};
</script>

<button onclick={bump}>{n}</button>
