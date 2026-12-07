<script lang="ts">
  import Sheet from './Sheet.svelte';
  import Icon from './Icon.svelte';
  import { cancelOrder, getOrder, subscribeToOrder, submitReview } from '../services/api';
  import { myRatings } from '../state/ratings.svelte';
  import { orderContext } from '../state/context.svelte';
  import type { OrderSnapshot, OrderStatus } from '../types';

  let {
    open,
    orderId,
    onClose
  }: {
    open: boolean;
    orderId: string | null;
    onClose: () => void;
  } = $props();

  const stages: { key: OrderStatus; label: string; hint: string }[] = [
    { key: 'pending', label: 'Pending', hint: 'Sent to the café' },
    { key: 'accepted', label: 'Accepted', hint: 'The café has your order' },
    { key: 'preparing', label: 'Preparing', hint: 'Being made now' },
    { key: 'ready', label: 'Ready', hint: 'Collect at the counter' },
    { key: 'completed', label: 'Completed', hint: 'Enjoy your order' }
  ];

  let order = $state<OrderSnapshot | null>(null);
  let loading = $state(false);
  let error = $state('');
  let checking = $state(false);
  let lastCheck = 0;

  let draftRatings = $state<Record<string, number>>({});
  let sendingReviews = $state(false);
  let reviewError = $state('');
  let reviewNotice = $state('');
  let cancelling = $state(false);
  let cancelError = $state('');

  const canRate = $derived(order?.status === 'ready' || order?.status === 'completed');
  const ratingOrderId = $derived(order?.id ?? '');
  const draftCount = $derived(Object.values(draftRatings).filter((value) => value > 0).length);

  $effect(() => {
    if (!order?.id) return;
    draftRatings = {};
    reviewError = '';
    reviewNotice = '';
  });

  // One subscription per open panel. Cleanup runs on close, unmount and HMR.
  $effect(() => {
    if (!open || !orderId) return;
    const id = orderId;
    loading = true;
    error = '';
    const unsubscribe = subscribeToOrder(id, (snapshot) => {
      if (!snapshot) {
        error = 'We could not find that order. Check the order number and try again.';
      } else {
        order = snapshot;
        error = '';
      }
      loading = false;
    });
    return unsubscribe;
  });

  /** Manual refresh is throttled and cannot overlap with an in-flight check. */
  async function checkNow() {
    if (!orderId || checking || Date.now() - lastCheck < 1000) return;
    lastCheck = Date.now();
    checking = true;
    try {
      const result = await getOrder(orderId);
      order = result;
      error = '';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not load this order.';
    } finally {
      checking = false;
    }
  }

  async function cancelCurrent() {
    if (!order || cancelling) return;
    if (!confirm('Cancel this order? The café will stop preparing it.')) return;
    cancelling = true;
    cancelError = '';
    try {
      order = await cancelOrder(order.id);
      orderContext.forget();
    } catch (cause) {
      cancelError = cause instanceof Error ? cause.message : 'The order could not be cancelled.';
    } finally {
      cancelling = false;
    }
  }

  async function sendRatings() {
    if (!order || sendingReviews || draftCount === 0) return;
    sendingReviews = true;
    reviewError = '';
    reviewNotice = '';
    const entries = Object.entries(draftRatings).filter(([, value]) => value > 0);
    try {
      for (const [productId, rating] of entries) {
        await submitReview({ orderId: order.id, productId, rating });
        myRatings.set(order.id, productId, rating);
      }
      reviewNotice = `Thanks — ${entries.length} ${entries.length === 1 ? 'rating' : 'ratings'} saved on this device.`;
      draftRatings = {};
    } catch (cause) {
      reviewError = cause instanceof Error ? cause.message : 'Your rating could not be saved.';
    } finally {
      sendingReviews = false;
    }
  }

  function starState(productId: string, score: number): 'on' | 'off' {
    const value = draftRatings[productId] ?? myRatings.get(ratingOrderId, productId)?.rating ?? 0;
    return value >= score ? 'on' : 'off';
  }

  function starPressed(productId: string, score: number): boolean {
    return (draftRatings[productId] ?? myRatings.get(ratingOrderId, productId)?.rating ?? 0) === score;
  }

  const EXTRA_LABELS: Partial<Record<OrderStatus, string>> = {
    rejected: 'Rejected',
    cancelled: 'Cancelled'
  };

  function statusLabel(status: OrderStatus): string {
    return stages.find((stage) => stage.key === status)?.label ?? EXTRA_LABELS[status] ?? status;
  }

  function stageIndex(status: OrderStatus) {
    return stages.findIndex((stage) => stage.key === status);
  }

  function stateFor(stage: OrderStatus): 'done' | 'current' | 'todo' {
    if (!order) return 'todo';
    const current = stageIndex(order.status);
    const index = stageIndex(stage);
    if (current < 0) return 'todo';
    if (index < current) return 'done';
    if (index === current) return 'current';
    return 'todo';
  }
</script>

<Sheet {open} title="Order status" onClose={onClose}>
  <div class="tracking">
    {#if orderId}
      <p class="order-ref">Order <strong>{orderId}</strong></p>
    {/if}

    {#if !orderId}
      <div class="state">
        <Icon name="receipt" size={28} label="No order yet" />
        <p>No order to track yet. Place an order and its number will appear here.</p>
      </div>
    {:else if loading}
      <div class="state" aria-busy="true">Checking the latest status…</div>
    {:else if error}
      <div class="state error" role="alert">
        <Icon name="alert" size={24} label="Could not load order" />
        <p>{error}</p>
        <button type="button" onclick={checkNow} disabled={checking} aria-busy={checking}>
          {checking ? 'Checking…' : 'Try again'}
        </button>
      </div>
    {:else if order}
      <div class="status-hero" aria-live="polite" aria-atomic="true">
        <Icon name={order.status === 'ready' || order.status === 'completed' ? 'check-circle' : 'clock'} size={28} />
        <div>
          <strong>{statusLabel(order.status)}</strong>
          <span>{stages[stageIndex(order.status)]?.hint ?? ''}</span>
        </div>
      </div>

      {#if order.status === 'rejected' || order.status === 'cancelled'}
        <div class="attention" role="status">
          <Icon name="alert" size={20} label="Order attention" />
          <p>
            {order.status === 'rejected'
              ? 'This order could not be accepted. Please ask the team at the counter.'
              : 'This order was cancelled. Ask the team at the counter if you need help.'}
          </p>
        </div>
      {:else}
        <ol class="timeline">
          {#each stages as stage (stage.key)}
            <li class={stateFor(stage.key)}>
              <span class="node">
                {#if stateFor(stage.key) === 'done'}<Icon name="check" size={14} />{/if}
              </span>
              <div>
                <strong>{stage.label}</strong>
                <span>{stage.hint}</span>
              </div>
            </li>
          {/each}
        </ol>
      {/if}

      <div class="receipt">
        <span>Table {order.tableId}</span>
        <span>{order.lines.length} {order.lines.length === 1 ? 'item' : 'items'}</span>
        <strong>{order.total} EGP</strong>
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

      {#if order.status === 'pending'}
        <div class="cancel-box">
          <button
            type="button"
            class="cancel-order"
            onclick={cancelCurrent}
            disabled={cancelling}
            aria-busy={cancelling}
          >
            {cancelling ? 'Cancelling…' : 'Cancel order'}
          </button>
          <p>You can cancel until the café accepts your order.</p>
          {#if cancelError}<p class="cancel-error" role="alert">{cancelError}</p>{/if}
        </div>
      {/if}

      {#if canRate}
        <fieldset class="rate">
          <legend>Rate your items</legend>
          {#each order?.lines ?? [] as line (line.id)}
            <div class="rate-row">
              <span class="rate-name">{line.name}</span>
              <div class="stars" role="group" aria-label={`Rating for ${line.name}`}>
                {#each [1, 2, 3, 4, 5] as score (score)}
                  <button
                    type="button"
                    class="star-btn"
                    class:on={starState(line.productId, score) === 'on'}
                    aria-label={`Rate ${line.name} ${score} out of 5`}
                    aria-pressed={starPressed(line.productId, score)}
                    onclick={() => (draftRatings[line.productId] = score)}
                  >
                    <Icon name="star" size={22} />
                  </button>
                {/each}
              </div>
            </div>
          {/each}
          <p class="rate-note">Your rating is saved with this order.</p>
          {#if reviewError}<p class="rate-error" role="alert">{reviewError}</p>{/if}
          {#if reviewNotice}<p class="rate-notice" role="status">{reviewNotice}</p>{/if}
          <button
            type="button"
            class="send-ratings"
            onclick={sendRatings}
            disabled={sendingReviews || draftCount === 0}
            aria-busy={sendingReviews}
          >
            {sendingReviews ? 'Sending…' : `Send ${draftCount} ${draftCount === 1 ? 'rating' : 'ratings'}`}
          </button>
        </fieldset>
      {/if}

      <div class="tracking-foot">
        <button type="button" class="refresh" onclick={checkNow} disabled={checking} aria-busy={checking}>
          {checking ? 'Checking…' : 'Check again'}
        </button>
        <p>Status updates automatically while this panel is open. You can also ask at the counter.</p>
      </div>
    {/if}
  </div>
</Sheet>

<style>
  .tracking { display: grid; gap: var(--space-6); }
  .order-ref { font-size: var(--text-sm); opacity: 0.8; }

  .state { display: grid; justify-items: center; gap: var(--space-3); padding-block: var(--space-12); text-align: center; color: var(--ink); }
  .state.error { color: var(--cta); }
  .state button { min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: var(--radius-s); background: var(--cta); color: var(--ink-inverse); font-weight: 700; }

  .status-hero { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-4); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-reg); }
  .status-hero :global(svg) { color: var(--cta); flex: none; }
  .status-hero div { display: grid; }
  .status-hero strong { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; }
  .status-hero span { font-size: var(--text-sm); opacity: 0.88; }

  .timeline { display: grid; gap: 0; }
  .timeline li { display: flex; gap: var(--space-3); align-items: flex-start; min-height: 60px; position: relative; }
  .timeline li:not(:last-child)::after { content: ''; position: absolute; left: 13px; top: 28px; bottom: 0; width: 2px; background: var(--border-strong); }
  .timeline li.done:not(:last-child)::after { background: var(--cta); }
  .node { display: grid; place-items: center; width: 28px; height: 28px; flex: none; border-radius: 50%; border: 2px solid var(--border-strong); background: var(--bg); color: var(--ink-inverse); z-index: 1; }
  .timeline li.done .node { background: var(--cta); border-color: var(--cta); }
  .timeline li.current .node { border-color: var(--cta); box-shadow: inset 0 0 0 4px var(--bg), inset 0 0 0 12px var(--cta); }
  .timeline li div { display: grid; padding-top: 2px; }
  .timeline li strong { font-size: var(--text-sm); }
  .timeline li span:not(.node) { font-size: var(--text-xs); opacity: 0.88; }
  .timeline li.todo { opacity: 0.88; }

  .attention { display: flex; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--cta); border-radius: var(--radius-reg); color: var(--cta); font-size: var(--text-sm); }
  .attention :global(svg) { flex: none; }

  .receipt { display: flex; justify-content: space-between; gap: var(--space-3); padding: var(--space-4); background: var(--surface); border-radius: var(--radius-reg); font-size: var(--text-sm); }
  .receipt strong { font-variant-numeric: tabular-nums; }

  .loyalty-line { display: inline-flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: 999px; background: var(--surface); font-size: var(--text-xs); font-weight: 700; }
  .loyalty-line :global(svg) { color: var(--cta); }

  .cancel-box { display: grid; gap: var(--space-2); justify-items: start; }
  .cancel-order { min-height: 44px; padding: 0 var(--space-4); border: 1px solid var(--cta); border-radius: 999px; background: transparent; color: var(--cta); font-weight: 700; }
  .cancel-order:hover:not(:disabled) { background: color-mix(in srgb, var(--cta) 10%, transparent); }
  .cancel-order:disabled { opacity: 0.6; cursor: progress; }
  .cancel-box p { font-size: var(--text-xs); opacity: 0.8; }
  .cancel-box .cancel-error { color: var(--cta); opacity: 1; }

  .rate { display: grid; gap: var(--space-3); border: 0; padding: 0; margin: 0; }
  .rate legend { padding: 0; margin-bottom: var(--space-2); font-weight: 700; }
  .rate-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-height: 44px; }
  .rate-name { font-size: var(--text-sm); min-width: 0; }
  .stars { display: flex; gap: 2px; flex: none; }
  .star-btn {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    background: none;
    color: var(--ink);
    opacity: 0.35;
    transition: opacity var(--duration) var(--ease-out), transform var(--duration) var(--ease-out);
  }
  .star-btn.on { color: var(--cta); opacity: 1; }
  .star-btn:hover:not(.on) { opacity: 0.75; }
  .star-btn:active { transform: scale(0.9); }
  .rate-note, .rate-error, .rate-notice { font-size: var(--text-xs); }
  .rate-error { color: var(--cta); }
  .send-ratings {
    min-height: 48px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--cta);
    color: var(--ink-inverse);
    font-weight: 700;
  }
  .send-ratings:hover:not(:disabled) { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
  .send-ratings:disabled { opacity: 0.5; cursor: not-allowed; }

  .tracking-foot { display: grid; justify-items: center; gap: var(--space-2); text-align: center; }
  .tracking-foot p { font-size: var(--text-xs); opacity: 0.88; }
  .refresh { min-height: 44px; padding: 0 var(--space-6); border: 1px solid var(--border-strong); border-radius: 999px; background: transparent; font-weight: 700; }
  .refresh:hover:not(:disabled) { background: var(--surface); }
  .refresh:disabled { opacity: 0.6; cursor: progress; }
</style>
