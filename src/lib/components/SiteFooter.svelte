<script lang="ts">
  import Icon from './Icon.svelte';

  let { tableId, onOpenOrder }: { tableId: string | null; onOpenOrder: () => void } = $props();
</script>

<footer class="site-footer" id="contact">
  <div class="container footer-inner">
    <div class="footer-brand">
      <span class="footer-mark"><Icon name="cup" size={18} /></span>
      <strong>Re&amp;Co</strong>
      <span class="footer-line">Good coffee. Good moments.</span>
    </div>

    <div class="footer-col">
      <h2>Explore</h2>
      <ul>
        <li><a href="#menu">Our menu</a></li>
        <li><button type="button" onclick={onOpenOrder}>Order status</button></li>
        <li><a href="#top">Back to top</a></li>
      </ul>
    </div>

    <div class="footer-col">
      <h2>Your visit</h2>
      <ul>
        <li class="static-item"><Icon name="map-pin" size={15} label="Location" /> Cairo, Egypt</li>
        {#if tableId}
          <li class="static-item"><Icon name="receipt" size={15} label="Table" /> Table {tableId}</li>
        {/if}
        <li class="static-item">Pay at the counter</li>
      </ul>
    </div>
  </div>
  <div class="container footer-bottom">
    <p>Prototype menu — sample items and prices.</p>
  </div>
</footer>

<style>
  .site-footer {
    margin-top: var(--space-12);
    background: var(--ink);
    color: var(--ink-inverse);
    padding-top: var(--space-8);
  }

  .footer-inner {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-6) var(--space-4);
    padding-bottom: var(--space-8);
  }

  .footer-brand {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-3);
    padding-bottom: var(--space-4);
    border-bottom: 1px solid rgb(255 255 255 / 16%);
  }
  .footer-mark {
    display: grid;
    place-items: center;
    width: 30px; height: 30px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
  }
  .footer-brand strong { font-family: var(--font-display); font-size: 1.25rem; font-weight: 400; }
  .footer-line { font-size: var(--text-sm); color: color-mix(in srgb, var(--ink-inverse) 74%, transparent); }

  .footer-col h2 {
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-bottom: var(--space-3);
    color: var(--surface);
  }
  .footer-col ul { display: grid; gap: var(--space-3); }
  .footer-col li { min-height: 24px; }

  .footer-col a,
  .footer-col button {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-inverse);
    font-size: var(--text-sm);
    text-decoration: none;
  }
  .footer-col a:hover,
  .footer-col button:hover { text-decoration: underline; text-underline-offset: 4px; }
  .footer-col button:focus-visible,
  .footer-col a:focus-visible { outline-color: var(--ink-inverse); }

  .static-item {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
    color: color-mix(in srgb, var(--ink-inverse) 86%, transparent);
  }
  .static-item :global(svg) { color: var(--secondary); flex: none; }

  .footer-bottom {
    border-top: 1px solid rgb(255 255 255 / 16%);
    padding-block: var(--space-4);
  }
  .footer-bottom p {
    font-size: var(--text-xs);
    color: color-mix(in srgb, var(--ink-inverse) 72%, transparent);
  }

  @media (min-width: 768px) {
    .footer-inner { grid-template-columns: 2fr 1fr 1fr; align-items: start; }
    .footer-brand { grid-column: auto; border-bottom: 0; border-right: 1px solid rgb(255 255 255 / 16%); padding-right: var(--space-8); }
  }
</style>
