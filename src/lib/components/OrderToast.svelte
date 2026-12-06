<script lang="ts">
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';
  import type { OrderSnapshot } from '../types';

  let {
    order,
    onDismiss,
    onView
  }: {
    order: OrderSnapshot | null;
    onDismiss: () => void;
    onView: (id: string) => void;
  } = $props();

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const important = $derived(
    order?.status === 'rejected' || order?.status === 'cancelled'
  );
  const title = $derived(
    order?.status === 'rejected' ? 'Order could not be accepted'
      : order?.status === 'cancelled' ? 'Order was cancelled'
      : 'Your order is ready'
  );
  const detail = $derived(
    important
      ? 'Ask the team at the counter for help.'
      : `Order ${order?.id} · Table ${order?.tableId} · collect at the counter`
  );
</script>

{#if order}
  <div
    class="toast-layer"
    role="status"
    aria-live="polite"
    transition:fly={{ y: reduceMotion ? 0 : 28, duration: reduceMotion ? 0 : 260, easing: cubicOut }}
  >
    <div class="toast" class:important>
      <span class="toast-icon"><Icon name={important ? 'alert' : 'check-circle'} size={24} /></span>
      <div class="toast-copy">
        <strong>{title}</strong>
        <span>{detail}</span>
      </div>
      <button type="button" class="view" onclick={() => onView(order.id)}>View order</button>
      <button type="button" class="close" onclick={onDismiss} aria-label="Dismiss notification">
        <Icon name="close" size={18} />
      </button>
    </div>
  </div>
{/if}

<style>
  .toast-layer {
    position: fixed;
    inset-inline: 0;
    bottom: calc(env(safe-area-inset-bottom) + var(--space-4));
    z-index: 55;
    display: flex;
    justify-content: center;
    padding-inline: var(--gutter);
    pointer-events: none;
  }

  .toast {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    max-width: 460px;
    padding: var(--space-3);
    border: 1px solid rgb(255 255 255 / 26%);
    border-radius: var(--radius-reg);
    background: rgb(89 51 29 / 90%);
    box-shadow: var(--shadow-lift);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    color: var(--ink-inverse);
  }
  .toast.important { border-color: var(--secondary); }

  @supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
    .toast { background: var(--ink); }
  }

  .toast-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    flex: none;
    border-radius: 50%;
    background: var(--cta);
  }
  .toast.important .toast-icon { background: var(--secondary); }

  .toast-copy { display: grid; gap: 2px; min-width: 0; flex: 1; }
  .toast-copy strong { font-size: var(--text-sm); }
  .toast-copy span { font-size: var(--text-xs); opacity: 0.9; }

  .view {
    flex: none;
    min-height: 40px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink);
    font-size: var(--text-xs);
    font-weight: 700;
  }
  .view:hover { background: var(--bg); }

  .close {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    flex: none;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink-inverse);
  }
  .close:hover { background: rgb(255 255 255 / 14%); }
  .close:focus-visible, .view:focus-visible { outline-color: var(--ink-inverse); }

  @media (max-width: 400px) {
    .toast { gap: var(--space-2); padding: var(--space-2); }
    .toast-icon { width: 36px; height: 36px; }
    .view { padding: 0 var(--space-2); }
  }
</style>
