<script lang="ts">
  import Icon from './Icon.svelte';

  let {
    tableId,
    cartCount,
    onOpenCart,
    onOpenOrder
  }: {
    tableId: string | null;
    cartCount: number;
    onOpenCart: () => void;
    onOpenOrder: () => void;
  } = $props();
</script>

<header class="site-header">
  <div class="header-inner">
    <a class="brand" href="#top" aria-label="Re&Co, back to top">
      <span class="brand-mark"><Icon name="cup" size={20} /></span>
      <span class="brand-name">Re&amp;Co</span>
    </a>

    <div class="header-meta">
      {#if tableId}
        <span class="table-badge" aria-label={`Table ${tableId}`}>
          <span class="badge-label">Table</span>
          <span class="badge-value">{tableId}</span>
        </span>
      {:else}
        <span class="table-badge is-unset" title="Open the menu with your table QR code">
          <Icon name="info" size={14} label="Table not detected" />
          <span class="badge-label">No table</span>
        </span>
      {/if}

      <nav class="header-nav" aria-label="Primary">
        <a href="#menu">Menu</a>
        <button type="button" class="status-link" onclick={onOpenOrder}>
          Order status
        </button>
      </nav>

      <button
        type="button"
        class="cart-trigger"
        onclick={onOpenCart}
        aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
      >
        <Icon name="cart" size={20} />
        <span class="cart-text">Cart</span>
        {#if cartCount > 0}
          <span class="cart-count" aria-hidden="true">{cartCount}</span>
        {/if}
      </button>
    </div>
  </div>
</header>

<style>
  .site-header {
    position: fixed;
    inset: 0 0 auto;
    z-index: 30;
    padding: var(--space-3) var(--gutter) 0;
    color: var(--ink-inverse);
    pointer-events: none;
  }

  .header-inner {
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    max-width: 1280px;
    min-height: 64px;
    margin-inline: auto;
    padding: 0 var(--space-3) 0 var(--space-4);
    border: 1px solid rgb(255 255 255 / 24%);
    border-radius: 999px;
    background: rgb(89 51 29 / 76%);
    box-shadow:
      0 14px 34px -18px rgb(89 51 29 / 58%),
      inset 0 1px 0 rgb(255 255 255 / 12%);
    backdrop-filter: blur(18px) saturate(135%);
    -webkit-backdrop-filter: blur(18px) saturate(135%);
  }

  /* Opaque fallback for browsers without backdrop-filter. */
  @supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
    .header-inner { background: var(--ink); }
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    text-decoration: none;
    padding-block: var(--space-2);
    border-radius: var(--radius-s);
  }

  .brand-mark {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
    flex: none;
  }

  .brand-name {
    font-family: var(--font-display);
    font-size: 1.25rem;
    line-height: 44px;
    letter-spacing: -0.02em;
  }

  .header-meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .table-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 var(--space-3);
    border: 1px solid rgb(255 255 255 / 42%);
    border-radius: 999px;
    background: rgb(89 51 29 / 78%);
    font-size: var(--text-xs);
    line-height: 30px;
    white-space: nowrap;
  }

  .badge-label { opacity: 1; }
  .badge-value { font-weight: 700; letter-spacing: 0.02em; }
  .is-unset { border-style: dashed; opacity: 0.85; }

  .header-nav { display: none; align-items: center; gap: var(--space-4); }

  .header-nav a,
  .status-link {
    display: inline-flex;
    align-items: center;
    font-size: var(--text-sm);
    line-height: 44px;
    color: var(--ink-inverse);
    text-decoration: none;
    background: none;
    border: 0;
    padding: 0;
    min-height: 44px;
  }
  .header-nav a:hover,
  .status-link:hover { text-decoration: underline; text-underline-offset: 4px; }

  .cart-trigger {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 44px;
    min-width: 44px;
    padding: 0 var(--space-3);
    border: 1px solid rgb(255 255 255 / 30%);
    border-radius: 999px;
    background: rgb(255 255 255 / 12%);
    color: var(--ink-inverse);
    font-size: var(--text-sm);
    line-height: 44px;
    font-weight: 700;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    transition:
      background var(--duration) var(--ease-out),
      border-color var(--duration) var(--ease-out),
      transform var(--duration) var(--ease-out);
  }
  .cart-trigger:hover {
    background: rgb(255 255 255 / 22%);
    border-color: rgb(255 255 255 / 46%);
  }
  .cart-trigger:active { transform: scale(0.96); }
  .cart-trigger:disabled { opacity: 0.55; cursor: not-allowed; }
  .cart-trigger :global(svg) { flex: none; }

  .cart-count {
    font-size: var(--text-sm);
    font-weight: 700;
    line-height: 1;
    color: var(--ink-inverse);
    font-variant-numeric: tabular-nums;
  }

  .cart-trigger:focus-visible,
  .brand:focus-visible,
  .header-nav a:focus-visible,
  .status-link:focus-visible {
    outline-color: var(--ink-inverse);
  }

  @media (max-width: 400px) {
    .cart-text { display: none; }
    .cart-trigger { padding: 0 var(--space-3); }
  }

  @media (min-width: 768px) {
    .header-inner { min-height: 76px; padding-inline: var(--space-6); }
    .header-nav { display: flex; }
    .brand-name { font-size: 1.5rem; }
  }
</style>
