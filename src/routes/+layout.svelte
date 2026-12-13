<script lang="ts">
	// Bundled fonts (SIL Open Font License): every computer, and every PNG, looks the same
	import '@fontsource-variable/fraunces/standard.css';
	import '@fontsource-variable/fraunces/standard-italic.css';
	import '@fontsource-variable/literata/standard.css';
	import '@fontsource-variable/literata/standard-italic.css';
	import '@fontsource-variable/inter';
	import '@fontsource-variable/inter/wght-italic.css';
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>Audy</title>
</svelte:head>

{@render children()}
