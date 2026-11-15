<script lang="ts">
	import Btn from './Btn.svelte';
	let { next, end }: { next: () => void; end: () => void } = $props();
</script>

<Btn onclick={next} label="cancel" />
<Btn onclick={next} label="next" />
