<script lang="ts">
  import { onMount } from 'svelte';
  import '../app.css';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();

  onMount(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // The in-page order toast still works if registration fails.
      });
    }
  });
</script>

{@render children()}
