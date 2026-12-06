<script lang="ts">
  import type { Menu, Product } from '../types';
  import CategoryTabs from './CategoryTabs.svelte';
  import ProductCard from './ProductCard.svelte';
  import Icon from './Icon.svelte';

  let {
    menu,
    loading = false,
    error = '',
    onRetry,
    onSelectProduct
  }: {
    menu: Menu | null;
    loading?: boolean;
    error?: string;
    onRetry: () => void;
    onSelectProduct: (product: Product) => void;
  } = $props();

  let activeId = $state<string>('');
  let query = $state('');

  const normalizedQuery = $derived(query.trim().toLowerCase());
  const isSearching = $derived(normalizedQuery.length > 0);

  const searchResults = $derived.by(() => {
    if (!menu || !isSearching) return [];
    const categoryById = new Map(menu.categories.map((category) => [category.id, category.name]));
    return menu.products.filter((product) =>
      [product.name, product.description, categoryById.get(product.categoryId) ?? '']
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  });

  function clearSearch() {
    query = '';
    document.getElementById('menu-search')?.focus({ preventScroll: true });
  }

  function handleSearchKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      clearSearch();
    }
  }

  $effect(() => {
    if (menu?.categories.length && !menu.categories.some((c) => c.id === activeId)) {
      activeId = menu.categories[0].id;
    }
  });

  const visibleProducts = $derived(
    isSearching
      ? searchResults
      : (menu?.products.filter((product) => product.categoryId === activeId) ?? [])
  );
</script>

<section class="menu-section" id="menu" aria-labelledby="menu-title">
  <div class="container">
    <div class="section-head">
      <div>
        <h2 id="menu-title">The menu</h2>
        <p>Choose a category, then add what you like.</p>
      </div>
      <span class="sample-flag"><Icon name="info" size={14} /> Sample menu</span>
    </div>

    {#if error}
      <div class="state error" role="alert">
        <Icon name="alert" size={28} label="Menu error" />
        <p>{error}</p>
        <button type="button" onclick={onRetry}>Try again</button>
      </div>
    {:else if loading || !menu}
      <div class="grid" aria-busy="true" aria-label="Loading menu">
        {#each Array(4) as _}
          <div class="skeleton"><span class="sk-visual"></span><span class="sk-line"></span><span class="sk-line short"></span></div>
        {/each}
      </div>
    {:else}
      <div class="menu-tools">
        <div class="search">
          <span class="search-icon" aria-hidden="true"><Icon name="search" size={18} /></span>
          <label class="visually-hidden" for="menu-search">Search the menu</label>
          <input
            id="menu-search"
            type="search"
            bind:value={query}
            placeholder="Search drinks and food"
            autocomplete="off"
            onkeydown={handleSearchKeydown}
          />
          {#if query}
            <button type="button" class="clear-search" onclick={clearSearch} aria-label="Clear search">
              <Icon name="close" size={18} />
            </button>
          {/if}
        </div>
      </div>

      {#if !isSearching}
        <CategoryTabs
          categories={menu.categories}
          {activeId}
          onChange={(id) => (activeId = id)}
        />
      {:else}
        <p class="results-head" aria-live="polite">
          {searchResults.length} {searchResults.length === 1 ? 'result' : 'results'} for “{query.trim()}”
        </p>
      {/if}

      <div
        id={`category-panel-${activeId}`}
        role={isSearching ? 'region' : 'tabpanel'}
        aria-label={isSearching ? 'Search results' : undefined}
        aria-labelledby={isSearching ? undefined : `category-tab-${activeId}`}
      >
        {#if isSearching && visibleProducts.length === 0}
          <div class="state">
            <Icon name="search" size={28} label="No search results" />
            <p>No items match “{query.trim()}”.</p>
            <button type="button" onclick={clearSearch}>Clear search</button>
          </div>
        {:else if visibleProducts.length === 0}
          <div class="state">
            <Icon name="cup" size={28} label="Empty category" />
            <p>Nothing in this category yet.</p>
          </div>
        {:else}
          <div class="grid">
            {#each visibleProducts as product (product.id)}
              <ProductCard {product} onSelect={onSelectProduct} />
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .menu-section {
    position: relative;
    isolation: isolate;
    padding-block: var(--space-8) var(--space-4);
    scroll-margin-top: 96px;
    overflow: hidden;
  }

  /* Softly blurred café atmosphere from the project's own moodboard. */
  .menu-section::before {
    content: '';
    position: absolute;
    inset: -32px;
    z-index: -2;
    background: url('/images/cafe-interior.jpg') center 45% / cover no-repeat;
    filter: blur(22px) saturate(112%);
    transform: scale(1.04);
    opacity: 0.78;
  }
  .menu-section::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(
      to bottom,
      rgb(221 206 203 / 70%),
      rgb(221 206 203 / 82%)
    );
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3) var(--space-4);
    margin-bottom: var(--space-6);
  }
  h2 { font-size: clamp(1.75rem, 5vw, 2.25rem); }
  .section-head p { font-size: var(--text-sm); color: var(--ink); margin-top: var(--space-2); }

  .sample-flag {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-xs);
    color: var(--ink);
    white-space: nowrap;
  }

  .menu-tools { margin-bottom: var(--space-4); }

  .search { position: relative; width: 100%; }
  .search-icon {
    position: absolute;
    z-index: 2;
    left: var(--space-4);
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    color: var(--ink);
    pointer-events: none;
  }
  .search input {
    position: relative;
    z-index: 1;
    width: 100%;
    min-height: 52px;
    padding: 0 52px 0 48px;
    border: 1px solid rgb(255 255 255 / 42%);
    border-radius: 999px;
    background: rgb(255 255 255 / 52%);
    color: var(--ink);
    font-size: var(--text-base);
    box-shadow: 0 10px 24px -18px rgb(89 51 29 / 42%);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }
  .search input::placeholder { color: var(--ink); opacity: 0.68; }
  .search input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; }

  .clear-search {
    position: absolute;
    z-index: 2;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink);
  }
  .clear-search:hover { background: rgb(255 255 255 / 55%); }

  .results-head {
    margin-bottom: var(--space-4);
    font-size: var(--text-sm);
    font-weight: 700;
  }

  :global(.category-nav) { margin-bottom: var(--space-6); }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }

  .state {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-12) var(--space-4);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-reg);
    text-align: center;
  }
  .state.error { color: var(--cta); }
  .state button {
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-s);
    background: var(--cta);
    color: var(--ink-inverse);
    font-weight: 700;
  }

  .skeleton {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-reg);
  }
  .sk-visual { aspect-ratio: 4 / 3; border-radius: var(--radius-s); background: var(--border-strong); }
  .sk-line { height: 12px; border-radius: 999px; background: var(--border); }
  .sk-line.short { width: 60%; }

  @media (max-width: 639px) {
    .menu-section { padding-block: var(--space-6) var(--space-6); }
    .section-head { margin-bottom: var(--space-4); }
    .grid { gap: var(--space-3); }
  }

  @media (min-width: 768px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (min-width: 1024px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
</style>
