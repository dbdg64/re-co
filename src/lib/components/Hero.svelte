<script lang="ts">
  import Icon from './Icon.svelte';

  let { tableId, onOrder }: { tableId: string | null; onOrder: () => void } = $props();
</script>

<section class="hero" id="top" aria-labelledby="hero-title">
  <div class="container hero-inner">
    <div class="hero-copy">
      <h1 id="hero-title">Order from your table</h1>
      <p class="tagline">Good coffee. Good moments.</p>
      <button type="button" class="hero-cta" onclick={onOrder}>
        Browse the menu
        <Icon name="arrow-right" size={18} />
      </button>
    </div>

    <p class="hero-note">
      {#if tableId}
        <Icon name="check-circle" size={16} label="Table confirmed" />
        Table {tableId} · pay at the counter
      {:else}
        <Icon name="info" size={16} label="Table not detected" />
        Scan your table QR code to order
      {/if}
    </p>
  </div>
</section>

<style>
  .hero {
    /* The fixed glass navbar floats over this background. */
    position: relative;
    isolation: isolate;
    overflow: hidden;
    padding-top: 92px;
    background: var(--ink);
    color: var(--ink-inverse);
    border-bottom: 1px solid rgb(255 255 255 / 14%);
  }

  /* Photo layer: slightly blurred, inset negative so blur edges stay off-screen. */
  .hero::before {
    content: '';
    position: absolute;
    inset: -12px;
    z-index: -2;
    background: url('/images/cafe-interior.jpg') center 40% / cover no-repeat;
    filter: blur(3px);
  }

  /* Ink tint keeps white text above AA contrast over the bright lamps. */
  .hero::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(to bottom, rgb(89 51 29 / 72%), rgb(89 51 29 / 84%));
  }

  .hero-inner {
    display: grid;
    gap: var(--space-4);
    padding-block: var(--space-6) var(--space-4);
  }

  .hero-copy { display: grid; gap: var(--space-2); justify-items: start; }

  h1 {
    font-size: clamp(1.875rem, 7vw, 2.5rem);
    max-width: 16ch;
    text-wrap: balance;
  }

  .tagline {
    font-family: var(--font-accent);
    font-size: clamp(1.5rem, 6vw, 2rem);
    line-height: 1.15;
    color: var(--surface);
  }

  .hero-cta {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 48px;
    margin-top: var(--space-2);
    padding: 0 var(--space-6);
    border: 0;
    border-radius: 999px;
    background: var(--cta);
    color: var(--ink-inverse);
    font-weight: 700;
    transition: transform var(--duration) var(--ease-out), box-shadow var(--duration) var(--ease-out);
  }
  .hero-cta:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-lift);
  }
  .hero-cta:active { transform: translateY(0); }
  .hero-cta:focus-visible { outline-color: var(--ink-inverse); }

  .hero-note {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-xs);
    color: color-mix(in srgb, var(--ink-inverse) 80%, transparent);
  }
  .hero-note :global(svg) { color: var(--surface); flex: none; }

  @media (max-width: 639px) {
    .hero { padding-top: 84px; }
    .hero-inner { padding-block: var(--space-4) var(--space-3); }
    h1 { font-size: clamp(1.75rem, 8vw, 2.125rem); }
    .tagline { font-size: clamp(1.375rem, 6vw, 1.75rem); }
    .hero-cta { margin-top: var(--space-1); }
  }

  @media (min-width: 768px) {
    .hero { padding-top: 108px; }
    .hero-inner {
      grid-template-columns: 1fr auto;
      align-items: end;
      padding-block: var(--space-8) var(--space-6);
    }
    .hero-note { align-self: end; padding-bottom: var(--space-2); }
  }
</style>
