<script lang="ts">
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';
  import { cart } from '../state/cart.svelte';

  let { onOpen }: { onOpen: () => void } = $props();
</script>

{#if cart.count > 0}
  <div class="cart-bar" transition:fly={{ y: 60, duration: 260, easing: cubicOut }}>
    <div class="container bar-inner">
      <div class="summary">
        <span class="count"><Icon name="cart" size={18} /> {cart.count} {cart.count === 1 ? 'item' : 'items'}</span>
        <span class="estimate">{cart.estimatedTotal} EGP <small>est.</small></span>
      </div>
      <button type="button" onclick={onOpen}>
        Review order
        <Icon name="arrow-right" size={18} />
      </button>
    </div>
  </div>
{/if}

<style>
  .cart-bar {
    position: fixed;
    inset-inline: 0;
    bottom: 0;
    z-index: 40;
    background: var(--ink);
    color: var(--ink-inverse);
    border-top: 1px solid rgb(255 255 255 / 16%);
    box-shadow: 0 -12px 32px -20px rgb(89 51 29 / 50%);
    padding-bottom: env(safe-area-inset-bottom);
  }

  .bar-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding-block: var(--space-2);
  }

  .summary { display: grid; gap: 2px; }
  .count { display: inline-flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); }
  .count :global(svg) { color: var(--surface); }
  .estimate { font-family: var(--font-display); font-size: var(--text-lg); font-variant-numeric: tabular-nums; }
  .estimate small { font-family: var(--font-ui); font-size: var(--text-xs); opacity: 0.7; }

  button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 48px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--cta);
    color: var(--ink-inverse);
    font-weight: 700;
  }
  button:hover { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
  button:focus-visible, .cart-bar :global(button:focus-visible) { outline-color: var(--ink-inverse); }

  @media (min-width: 1024px) { .cart-bar { display: none; } }
</style>
