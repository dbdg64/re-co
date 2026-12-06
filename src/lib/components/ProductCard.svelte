<script lang="ts">
  import type { Product } from '../types';
  import Icon from './Icon.svelte';
  import { myRatings } from '../state/ratings.svelte';

  let { product, onSelect }: { product: Product; onSelect: (product: Product) => void } = $props();

  const myRating = $derived(myRatings.latestForProduct(product.id));

  const initials = $derived(
    product.name
      .split(' ')
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase()
  );

  const actionLabel = $derived(
    product.options.length > 0 ? `Customize ${product.name}` : `Add ${product.name} to cart`
  );
</script>

<article class="product-card" class:unavailable={!product.available}>
  {#if product.image}
    <img
      class="card-image"
      src={product.image}
      alt=""
      loading="lazy"
      decoding="async"
      width="640"
      height="480"
    />
  {:else}
    <div class="card-placeholder" aria-hidden="true">
      <span class="monogram">{initials}</span>
      <span class="placeholder-mark"><Icon name="cup" size={22} /></span>
    </div>
  {/if}

  <div class="card-wash" aria-hidden="true"></div>

  {#if !product.available}
    <span class="sold-out">Sold out</span>
  {/if}

  <div class="card-body">
    <h3>{product.name}</h3>
    <p class="description">{product.description}</p>
    {#if product.rating != null}
      <p class="rating">
        <span aria-hidden="true">
          <Icon name="star" size={14} />
          <strong>{product.rating.toFixed(1)}</strong>
          {#if product.reviewCount}<span>({product.reviewCount})</span>{/if}
        </span>
        <span class="visually-hidden">
          Demo rating {product.rating.toFixed(1)} out of 5{#if product.reviewCount} from {product.reviewCount} demo ratings{/if}.
        </span>
      </p>
    {/if}
    {#if myRating}
      <p class="my-rating">
        <Icon name="star" size={13} /> You rated {myRating.rating} out of 5
      </p>
    {/if}
    <div class="card-foot">
      <span class="foot-meta">
        <span class="price">{product.price} EGP</span>
        {#if product.options.length > 0}
          <span class="options">Options</span>
        {/if}
      </span>
      <button
        type="button"
        class="add"
        onclick={() => onSelect(product)}
        disabled={!product.available}
        aria-label={actionLabel}
      >
        <Icon name="plus" size={20} />
      </button>
    </div>
  </div>
</article>

<style>
  .product-card {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    min-width: 0;
    height: clamp(250px, 34vw, 360px);
    border: 1px solid rgb(255 255 255 / 30%);
    border-radius: var(--radius-reg);
    background: var(--surface);
    overflow: hidden;
    box-shadow: var(--shadow-soft);
    transition: transform var(--duration) var(--ease-out), box-shadow var(--duration) var(--ease-out);
  }
  .product-card:hover {
    transform: translateY(-3px);
    box-shadow: var(--shadow-lift);
  }

  .card-image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 38%;
  }

  .card-placeholder {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: linear-gradient(160deg, var(--surface), var(--secondary));
  }
  .monogram {
    font-family: var(--font-display);
    font-size: clamp(2.5rem, 8vw, 3.5rem);
    line-height: 1;
    color: var(--ink);
    opacity: 0.82;
    letter-spacing: -0.04em;
  }
  .placeholder-mark { position: absolute; right: var(--space-3); bottom: var(--space-3); color: var(--ink); }

  /* Warm tint that softens the lower image without blurring it. */
  .card-wash {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to bottom,
      rgb(89 51 29 / 0%) 30%,
      rgb(89 51 29 / 12%) 54%,
      rgb(217 194 173 / 62%) 78%,
      rgb(217 194 173 / 86%) 100%
    );
  }

  .sold-out {
    position: absolute;
    z-index: 3;
    top: var(--space-3);
    left: var(--space-3);
    padding: 6px 10px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--ink-inverse);
    font-size: 0.6875rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  /* Frosted information panel: blur ramps in from mid-card and settles into warm beige. */
  .card-body {
    position: absolute;
    z-index: 2;
    inset-inline: 0;
    bottom: 0;
    display: grid;
    gap: 6px;
    padding: var(--space-12) var(--space-4) var(--space-4);
    background: linear-gradient(
      to bottom,
      rgb(217 194 173 / 0%) 0%,
      rgb(217 194 173 / 82%) 32%,
      rgb(217 194 173 / 96%) 100%
    );
    backdrop-filter: blur(16px) saturate(115%);
    -webkit-backdrop-filter: blur(16px) saturate(115%);
    mask-image: linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / 70%) 24%, black 58%);
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / 70%) 24%, black 58%);
  }

  @supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
    .card-body {
      background: linear-gradient(to bottom, rgb(217 194 173 / 88%), rgb(217 194 173 / 97%));
    }
  }
  @supports not (mask-image: linear-gradient(to bottom, transparent, black)) {
    .card-body {
      mask-image: none;
      -webkit-mask-image: none;
      background: linear-gradient(to bottom, rgb(217 194 173 / 80%), rgb(217 194 173 / 96%));
    }
  }

  h3 {
    font-family: var(--font-ui);
    font-size: var(--text-base);
    font-weight: 700;
    line-height: 1.25;
    text-wrap: balance;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .description {
    font-size: var(--text-sm);
    line-height: 1.4;
    color: color-mix(in srgb, var(--ink) 88%, transparent);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .rating {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: var(--text-xs);
  }
  .rating > span[aria-hidden='true'] {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  .rating :global(svg) { color: var(--cta); flex: none; }
  .rating strong { font-weight: 700; font-variant-numeric: tabular-nums; }
  .rating span { opacity: 0.88; }

  .my-rating {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    font-size: var(--text-xs);
    color: var(--cta);
  }
  .my-rating :global(svg) { flex: none; }

  .card-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  .foot-meta { display: grid; gap: 1px; min-width: 0; }

  .price {
    font-size: 0.9375rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .options {
    font-size: 0.6875rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--cta);
  }

  .add {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    flex: none;
    border: 1px solid rgb(255 255 255 / 22%);
    border-radius: 50%;
    background: var(--cta);
    color: var(--ink-inverse);
    transition: transform var(--duration) var(--ease-out), background var(--duration) var(--ease-out);
  }
  .add:hover:not(:disabled) {
    background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse));
    transform: scale(1.06);
  }
  .add:active:not(:disabled) { transform: scale(0.96); }
  .add:disabled { background: var(--ink); opacity: 0.45; cursor: not-allowed; }

  @media (max-width: 639px) {
    .product-card { height: clamp(262px, 68vw, 300px); }
    .card-body { padding: var(--space-12) var(--space-3) var(--space-3); }
    h3 { font-size: 0.9375rem; }
    .description { font-size: 0.8125rem; }
  }

  @media (min-width: 768px) and (max-width: 1023px) {
    .product-card { height: clamp(280px, 36vw, 330px); }
  }
</style>
