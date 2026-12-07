<script lang="ts">
  import { onMount } from 'svelte';
  import Sheet from './Sheet.svelte';
  import Icon from './Icon.svelte';
  import { cart } from '../state/cart.svelte';
  import { lookupLoyalty, submitOrder, type LoyaltyLookup } from '../services/api';
  import { orderContext } from '../state/context.svelte';
  import type { OrderSnapshot } from '../types';

  let {
    open,
    tableId,
    tableToken,
    onClose,
    onSubmitted
  }: {
    open: boolean;
    /** Human-readable table, e.g. "Table 12". */
    tableId: string | null;
    /** Opaque QR token sent to the server. */
    tableToken: string | null;
    onClose: () => void;
    onSubmitted: (order: OrderSnapshot) => void;
  } = $props();

  let submitting = $state(false);
  let error = $state('');
  let phone = $state('');
  let reward = $state<LoyaltyLookup | null>(null);
  let useReward = $state(false);
  const PHONE_KEY = 'reco-phone';

  const hasDrink = $derived(cart.lines.some((line) => line.drink));
  const discount = $derived(
    useReward && reward && reward.rewardsReady > 0 && hasDrink
      ? Math.min(
          Math.max(...cart.lines.filter((line) => line.drink).map((line) => line.unitPrice), 0),
          cart.estimatedTotal
        )
      : 0
  );
  const payable = $derived(Math.max(0, cart.estimatedTotal - discount));

  async function refreshCard() {
    const value = phone.trim();
    if (!value) {
      reward = null;
      useReward = false;
      return;
    }
    try {
      reward = await lookupLoyalty(value);
    } catch {
      reward = null;
    }
    if ((reward?.rewardsReady ?? 0) === 0 || !hasDrink) useReward = false;
  }

  onMount(() => {
    try {
      phone = localStorage.getItem(PHONE_KEY) ?? '';
    } catch {
      phone = '';
    }
    if (phone) void refreshCard();
  });

  async function send() {
    if (!tableToken || submitting) return;
    submitting = true;
    error = '';
    try {
      const order = await submitOrder({
        tableId: tableToken,
        lines: cart.toRequest(),
        customerPhone: phone.trim() || undefined,
        useReward: useReward || undefined
      });
      try {
        if (phone.trim()) localStorage.setItem(PHONE_KEY, phone.trim());
      } catch {
        // Remembering the number is a convenience only.
      }
      cart.clear();
      orderContext.remember(order.id, order.tableId);
      onSubmitted(order);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The order could not be sent. Please try again.';
    } finally {
      submitting = false;
    }
  }
</script>

<Sheet {open} title="Send your order" onClose={onClose}>
  <div class="checkout">
    <div class="table-card">
      <Icon name="map-pin" size={20} label="Table" />
      <div>
        <strong>{tableId ? `Table ${tableId}` : 'No table detected'}</strong>
        <span>The kitchen will bring your order here.</span>
      </div>
    </div>

    <label class="phone-field">
      <span>Stamp card phone <em>optional</em></span>
      <input
        name="phone"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        bind:value={phone}
        onblur={refreshCard}
        placeholder="01xxxxxxxxx"
        maxlength="18"
      />
      <small>Earn a stamp with every order · 8 stamps = a free drink</small>
    </label>

    {#if reward && reward.rewardsReady > 0}
      <label class="reward-field">
        <input type="checkbox" bind:checked={useReward} disabled={!hasDrink} />
        <span>
          Use your free drink <em>({reward.cost} stamps)</em>
          {#if !hasDrink}<small>Add a drink to use it.</small>{/if}
        </span>
      </label>
    {/if}

    <dl class="summary">
      <div><dt>Items</dt><dd>{cart.count}</dd></div>
      {#if discount > 0}
        <div class="discount"><dt>Stamp reward</dt><dd>−{discount} EGP</dd></div>
      {/if}
      <div><dt>Estimated total</dt><dd>{payable} EGP</dd></div>
    </dl>

    <div class="cash-note">
      <Icon name="info" size={20} label="Payment" />
      <p><strong>Pay in cash at the counter.</strong> No online payment is needed. The final total is confirmed by the café.</p>
    </div>

    {#if error}
      <div class="error" role="alert">
        <Icon name="alert" size={20} label="Order not sent" />
        <p>{error}</p>
      </div>
    {/if}

    <button type="button" class="send" onclick={send} disabled={submitting || !tableToken || cart.count === 0} aria-busy={submitting}>
      {submitting ? 'Sending order…' : `Send order · ${payable} EGP`}
      {#if !submitting}<Icon name="arrow-right" size={18} />{/if}
    </button>

    <p class="small-print">Sending places your order with the café. You can follow its status afterwards.</p>
  </div>
</Sheet>

<style>
  .checkout { display: grid; gap: var(--space-6); }

  .table-card {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-reg);
  }
  .table-card :global(svg) { color: var(--cta); flex: none; }
  .table-card div { display: grid; }
  .table-card strong { font-size: var(--text-base); }
  .table-card span { font-size: var(--text-sm); opacity: 0.88; }

  .phone-field { display: grid; gap: var(--space-1); font-size: var(--text-sm); font-weight: 700; }
  .phone-field em { font-style: normal; font-weight: 400; opacity: 0.7; }
  .phone-field input {
    min-height: 48px;
    padding: 0 var(--space-3);
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-s);
    font-weight: 400;
  }
  .phone-field small { font-size: var(--text-xs); font-weight: 400; opacity: 0.75; }

  .reward-field { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-3); background: var(--surface); border: 1px solid var(--cta); border-radius: var(--radius-s); font-size: var(--text-sm); }
  .reward-field input { width: 20px; height: 20px; flex: none; accent-color: var(--cta); }
  .reward-field em { font-style: normal; opacity: 0.75; }
  .reward-field small { display: block; font-size: var(--text-xs); opacity: 0.75; }
  .summary .discount dd { color: var(--cta); }

  .summary { display: grid; gap: var(--space-2); margin: 0; }
  .summary div { display: flex; justify-content: space-between; gap: var(--space-4); padding-block: var(--space-2); border-bottom: 1px solid var(--border); }
  dt { font-size: var(--text-sm); }
  dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }

  .cash-note, .error { display: flex; gap: var(--space-3); font-size: var(--text-sm); }
  .cash-note :global(svg) { color: var(--cta); flex: none; }
  .error { color: var(--cta); }
  .error :global(svg) { flex: none; }

  .send {
    display: flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 52px; padding: 0 var(--space-6); border: 0; border-radius: 999px;
    background: var(--cta); color: var(--ink-inverse); font-weight: 700;
  }
  .send:hover:not(:disabled) { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
  .send:disabled { opacity: 0.55; cursor: not-allowed; }
  .small-print { font-size: var(--text-xs); opacity: 0.88; text-align: center; }
</style>
