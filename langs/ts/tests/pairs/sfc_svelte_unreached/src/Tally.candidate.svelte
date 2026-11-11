<script lang="ts">
	let { start }: { start: number } = $props();
	let n = $state(start);

	const bump = () => {
		n += 2;
	};
</script>

<button onclick={bump}>{n}</button>
