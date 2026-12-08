<script lang="ts">
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>Audy</title>
</svelte:head>

{@render children()}
