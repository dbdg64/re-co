<script lang="ts">
  import Sheet from './Sheet.svelte';
  import Icon from './Icon.svelte';
  import { cart } from '../state/cart.svelte';
  import type { CartLine } from '../types';

  let {
    open,
    tableId,
    onClose,
    onCheckout,
    onBrowse
  }: {
    open: boolean;
    tableId: string | null;
    onClose: () => void;
    onCheckout: () => void;
    onBrowse: () => void;
  } = $props();

  function optionSummary(line: CartLine) {
    return line.options.map((o) => o.choiceLabel).join(' · ');
  }
</script>

<Sheet {open} title="Your order" onClose={onClose} side="side">
  {#if cart.lines.length === 0}
    <div class="empty">
      <span class="empty-mark"><Icon name="cup" size={32} /></span>
      <h3>Nothing here yet</h3>
      <p>Add something from the menu and it will appear here.</p>
      <button type="button" onclick={onBrowse}>Browse the menu</button>
    </div>
  {:else}
    <ul class="lines">
      {#each cart.lines as line (line.id)}
        <li class="line">
          <div class="line-main">
            <h3>{line.name}</h3>
            {#if optionSummary(line)}<p class="options">{optionSummary(line)}</p>{/if}
            {#if line.note}<p class="note">“{line.note}”</p>{/if}
            <span class="unit">{line.unitPrice} EGP each</span>
          </div>
          <div class="line-side">
            <strong>{line.unitPrice * line.quantity} EGP</strong>
            <div class="stepper" role="group" aria-label={`Quantity for ${line.name}`}>
              <button type="button" onclick={() => cart.setQuantity(line.id, line.quantity - 1)} aria-label={`Remove one ${line.name}`}>
                <Icon name="minus" size={16} />
              </button>
              <span aria-live="polite">{line.quantity}</span>
              <button type="button" onclick={() => cart.setQuantity(line.id, line.quantity + 1)} aria-label={`Add one ${line.name}`}>
                <Icon name="plus" size={16} />
              </button>
            </div>
            <button type="button" class="remove" onclick={() => cart.remove(line.id)} aria-label={`Remove ${line.name} from cart`}>
              <Icon name="trash" size={16} /> Remove
            </button>
          </div>
        </li>
      {/each}
    </ul>

    <div class="drawer-foot">
      <div class="totals">
        <span>Estimated total</span>
        <strong>{cart.estimatedTotal} EGP</strong>
      </div>
      <p class="disclaimer">The café confirms the final total. You pay in cash at the counter.</p>
      <p class="table-line">
        <Icon name="map-pin" size={16} label="Table" />
        {tableId ? `Table ${tableId}` : 'No table detected'}
      </p>
      <button type="button" class="checkout" onclick={onCheckout} disabled={!tableId}>
        Review &amp; send order
        <Icon name="arrow-right" size={18} />
      </button>
      {#if !tableId}
        <p class="inline-error">Open this page using your table QR code to place an order.</p>
      {/if}
      <button type="button" class="keep-browsing" onclick={onBrowse}>Keep browsing</button>
    </div>
  {/if}
</Sheet>

<style>
  .empty { display: grid; justify-items: center; gap: var(--space-3); text-align: center; padding-block: var(--space-12); }
  .empty-mark { display: grid; place-items: center; width: 72px; height: 72px; border-radius: 50%; background: var(--surface); color: var(--ink); }
  h3 { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; }
  .empty p { font-size: var(--text-sm); color: color-mix(in srgb, var(--ink) 88%, transparent); }
  .empty button { min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: var(--radius-s); background: var(--ink); color: var(--ink-inverse); font-weight: 700; }

  .lines { display: grid; gap: var(--space-3); }
  .line {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-4);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-reg);
  }
  .line-main { min-width: 0; }
  .line-main h3 { font-family: var(--font-ui); font-weight: 700; font-size: var(--text-base); }
  .options, .note, .unit { font-size: var(--text-sm); line-height: 1.4; margin-top: var(--space-1); }
  .options { color: color-mix(in srgb, var(--ink) 88%, transparent); }
  .note { font-style: italic; }
  .unit { font-size: var(--text-xs); opacity: 0.88; }

  .line-side { display: grid; justify-items: end; align-content: start; gap: var(--space-2); flex: none; }
  .line-side strong { font-variant-numeric: tabular-nums; }

  .stepper { display: flex; align-items: center; border: 1px solid var(--border-strong); border-radius: 999px; }
  .stepper button { display: grid; place-items: center; width: 42px; height: 42px; border: 0; border-radius: 50%; background: transparent; }
  .stepper button:hover { background: var(--bg); }
  .stepper span { min-width: 20px; text-align: center; font-variant-numeric: tabular-nums; font-weight: 700; }

  .remove { display: inline-flex; align-items: center; gap: 4px; border: 0; background: none; padding: 4px; font-size: var(--text-xs); color: var(--cta); }
  .remove:hover { text-decoration: underline; }

  .drawer-foot { display: grid; gap: var(--space-3); margin-top: var(--space-6); padding-top: var(--space-4); border-top: 1px solid var(--border); }
  .totals { display: flex; justify-content: space-between; align-items: baseline; font-size: var(--text-sm); }
  .totals strong { font-family: var(--font-display); font-size: var(--text-2xl); font-weight: 400; font-variant-numeric: tabular-nums; }
  .disclaimer, .inline-error { font-size: var(--text-xs); }
  .inline-error { color: var(--cta); }
  .table-line { display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); }

  .checkout {
    display: flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 52px; padding: 0 var(--space-4); border: 0; border-radius: 999px;
    background: var(--cta); color: var(--ink-inverse); font-weight: 700;
  }
  .checkout:hover:not(:disabled) { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
  .checkout:disabled { opacity: 0.5; cursor: not-allowed; }
  .keep-browsing { min-height: 44px; border: 0; background: none; text-decoration: underline; text-underline-offset: 4px; }
</style>
