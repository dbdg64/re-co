<script lang="ts">
  type IconName =
    | 'cup'
    | 'cart'
    | 'plus'
    | 'minus'
    | 'close'
    | 'arrow-right'
    | 'arrow-down'
    | 'chevron-left'
    | 'chevron-right'
    | 'star'
    | 'check'
    | 'clock'
    | 'check-circle'
    | 'alert'
    | 'map-pin'
    | 'external'
    | 'receipt'
    | 'back'
    | 'trash'
    | 'search'
    | 'info';

  let { name, size = 20, label = '' }: { name: IconName; size?: number; label?: string } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden={label ? undefined : 'true'}
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  class:star={name === 'star'}
>
  {#if name === 'cup'}
    <path d="M5 8h11v5a5.5 5.5 0 0 1-11 0V8Z" />
    <path d="M16 9h1.6a2.4 2.4 0 0 1 0 4.8H16" />
    <path d="M4 20h13" />
    <path d="M9 3.5c0 .8.8 1.2.8 2M12.5 3.5c0 .8.8 1.2.8 2" />
  {:else if name === 'cart'}
    <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.4a2 2 0 0 0 2-1.6L20 7H6" />
    <circle cx="9.5" cy="20" r="1.2" />
    <circle cx="17" cy="20" r="1.2" />
  {:else if name === 'plus'}
    <path d="M12 5v14M5 12h14" />
  {:else if name === 'minus'}
    <path d="M5 12h14" />
  {:else if name === 'close'}
    <path d="M6 6l12 12M18 6 6 18" />
  {:else if name === 'arrow-right'}
    <path d="M4 12h15M13 6l6 6-6 6" />
  {:else if name === 'arrow-down'}
    <path d="M12 4v15M6 13l6 6 6-6" />
  {:else if name === 'chevron-left'}
    <path d="m14.5 5-7 7 7 7" />
  {:else if name === 'chevron-right'}
    <path d="m9.5 5 7 7-7 7" />
  {:else if name === 'check'}
    <path d="m5 12.5 4.5 4.5L19 7" />
  {:else if name === 'clock'}
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3.2 2" />
  {:else if name === 'check-circle'}
    <circle cx="12" cy="12" r="8.5" />
    <path d="m8 12 2.7 2.7L16.5 9" />
  {:else if name === 'alert'}
    <path d="M12 4 3 19.5h18L12 4Z" />
    <path d="M12 10v4.2M12 17h.01" />
  {:else if name === 'map-pin'}
    <path d="M19 10.5c0 5-7 10.5-7 10.5S5 15.5 5 10.5a7 7 0 1 1 14 0Z" />
    <circle cx="12" cy="10.5" r="2.4" />
  {:else if name === 'external'}
    <path d="M13 5h6v6M19 5l-8 8" />
    <path d="M18 14.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5" />
  {:else if name === 'receipt'}
    <path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8v-17Z" />
    <path d="M9.5 8h5M9.5 12h5" />
  {:else if name === 'back'}
    <path d="M20 12H5M11 6l-6 6 6 6" />
  {:else if name === 'trash'}
    <path d="M4.5 7h15M9.5 7V4.5h5V7M7 7l.8 13h8.4L17 7" />
  {:else if name === 'search'}
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 5 5" />
  {:else if name === 'info'}
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8h.01" />
  {:else if name === 'star'}
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" />
  {/if}
</svg>

<style>
  svg.star { fill: currentColor; stroke-width: 1; }
</style>
