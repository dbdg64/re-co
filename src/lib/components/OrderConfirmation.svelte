<script lang="ts">
  import Sheet from './Sheet.svelte';
  import Icon from './Icon.svelte';
  import { notifications } from '../state/notifications.svelte';
  import type { OrderSnapshot } from '../types';

  let {
    order,
    onClose,
    onTrack
  }: {
    order: OrderSnapshot | null;
    onClose: () => void;
    onTrack: (id: string) => void;
  } = $props();
</script>

<Sheet open={!!order} title="Order received" onClose={onClose}>
  {#if order}
    <div class="confirmation">
      <span class="seal"><Icon name="check-circle" size={38} /></span>
      <p class="lead">The café has your order.</p>
      <p class="order-id">Order <strong>{order.id}</strong> · Table {order.tableId}</p>

      <div class="receipt">
        {#each order.lines as line (line.id)}
          <div class="receipt-line">
            <span>{line.quantity} × {line.name}</span>
            <span>{line.unitPrice * line.quantity} EGP</span>
          </div>
        {/each}
        <div class="receipt-total"><span>Total</span><strong>{order.total} EGP</strong></div>
      </div>

      {#if order.loyalty}
        <p class="loyalty-line">
          <Icon name="star" size={16} />
          {#if order.loyalty.rewardsReady > 0}
            A free drink is ready on your stamp card.
          {:else}
            Stamp card: {order.loyalty.available} stamps · {order.loyalty.needed} more for a free drink.
          {/if}
        </p>
      {/if}

      <p class="status-note"><Icon name="clock" size={18} /> Status: <strong>Pending</strong> — the café will accept it shortly.</p>
      <p class="cash">Pay {order.total} EGP in cash at the counter when your order is ready.</p>

      {#if notifications.permission === 'default'}
        <button type="button" class="alerts" onclick={() => notifications.enable()}>
          <Icon name="check-circle" size={16} /> Enable order alerts
        </button>
      {:else if notifications.permission === 'unsupported'}
        <p class="alert-note">Browser alerts need HTTPS. You'll still see updates in the page.</p>
      {/if}

      <div class="actions">
        <button type="button" class="primary" onclick={() => onTrack(order.id)}>Track this order</button>
        <button type="button" class="secondary" onclick={onClose}>Keep browsing</button>
      </div>
    </div>
  {/if}
</Sheet>

<style>
  .confirmation { display: grid; justify-items: center; gap: var(--space-3); text-align: center; }
  .seal { display: grid; place-items: center; width: 72px; height: 72px; border-radius: 50%; background: var(--cta); color: var(--ink-inverse); }
  .lead { font-family: var(--font-display); font-size: var(--text-2xl); }
  .order-id { font-size: var(--text-sm); }
  .receipt { width: 100%; display: grid; gap: var(--space-2); padding: var(--space-4); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-reg); text-align: left; }
  .receipt-line { display: flex; justify-content: space-between; gap: var(--space-4); font-size: var(--text-sm); }
  .receipt-total { display: flex; justify-content: space-between; align-items: baseline; margin-top: var(--space-2); padding-top: var(--space-3); border-top: 1px solid var(--border-strong); }
  .receipt-total strong { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; font-variant-numeric: tabular-nums; }
  .status-note { display: inline-flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); }
  .status-note :global(svg) { color: var(--cta); }
  .cash { font-size: var(--text-sm); color: color-mix(in srgb, var(--ink) 88%, transparent); }
  .loyalty-line { display: inline-flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: 999px; background: var(--surface); font-size: var(--text-xs); font-weight: 700; }
  .loyalty-line :global(svg) { color: var(--cta); }
  .alerts {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: transparent;
    font-size: var(--text-sm);
  }
  .alerts:hover { background: var(--surface); }
  .alert-note { font-size: var(--text-xs); opacity: 0.88; text-align: center; }

  .actions { display: grid; gap: var(--space-2); width: 100%; margin-top: var(--space-3); }
  .actions button { min-height: 48px; border-radius: 999px; font-weight: 700; }
  .primary { border: 0; background: var(--cta); color: var(--ink-inverse); }
  .primary:hover { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
  .secondary { border: 1px solid var(--border-strong); background: transparent; }
  .secondary:hover { background: var(--surface); }
</style>
