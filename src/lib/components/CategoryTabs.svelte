<script lang="ts">
  import type { Category } from '../types';
  import Icon from './Icon.svelte';

  let {
    categories,
    activeId,
    onChange
  }: {
    categories: Category[];
    activeId: string;
    onChange: (id: string) => void;
  } = $props();

  let container: HTMLDivElement | undefined = $state();
  let canScrollLeft = $state(false);
  let canScrollRight = $state(false);

  const scrollBehavior: ScrollBehavior =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  function updateScrollState() {
    if (!container) return;
    canScrollLeft = container.scrollLeft > 8;
    canScrollRight = container.scrollLeft + container.clientWidth < container.scrollWidth - 8;
  }

  $effect(() => {
    if (!container) return;
    const el = container;
    el.addEventListener('scroll', updateScrollState, { passive: true });
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    updateScrollState();
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      observer.disconnect();
    };
  });

  $effect(() => {
    if (!container) return;
    const el = container.querySelector<HTMLElement>(`[data-cat="${activeId}"]`);
    if (!el) return;
    const target = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
    container.scrollTo({ left: Math.max(0, target), behavior: scrollBehavior });
  });

  /** Arrows step one category at a time; the active-tab effect centres it. */
  function step(direction: -1 | 1) {
    const tabs = Array.from(container?.querySelectorAll<HTMLElement>('.tab') ?? []);
    if (tabs.length === 0) return;
    const current = tabs.findIndex((tab) => tab.dataset.cat === activeId);
    const next = Math.min(tabs.length - 1, Math.max(0, (current < 0 ? 0 : current) + direction));
    const id = tabs[next].dataset.cat;
    if (id) onChange(id);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = Array.from(container?.querySelectorAll<HTMLButtonElement>('.tab') ?? []);
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    event.preventDefault();
    const next =
      event.key === 'Home' ? 0 :
      event.key === 'End' ? tabs.length - 1 :
      event.key === 'ArrowRight' ? Math.min(tabs.length - 1, current + 1) :
      Math.max(0, current - 1);
    tabs[next].focus();
    const nextId = categories[next]?.id;
    if (nextId) onChange(nextId);
  }
</script>

<div class="category-nav">
  <button
    type="button"
    class="scroll-btn"
    class:is-hidden={!canScrollLeft}
    disabled={!canScrollLeft}
    aria-label="Previous category"
    onclick={() => step(-1)}
  >
    <Icon name="chevron-left" size={18} />
  </button>

  <div
    class="tabs"
    role="tablist"
    aria-label="Menu categories"
    bind:this={container}
  >
    {#each categories as category (category.id)}
      <button
        type="button"
        class="tab"
        class:active={category.id === activeId}
        id={`category-tab-${category.id}`}
        role="tab"
        aria-selected={category.id === activeId}
        aria-controls={`category-panel-${category.id}`}
        tabindex={category.id === activeId ? 0 : -1}
        data-cat={category.id}
        onclick={() => onChange(category.id)}
        onkeydown={handleKeydown}
      >
        {category.name}
      </button>
    {/each}
  </div>

  <button
    type="button"
    class="scroll-btn"
    class:is-hidden={!canScrollRight}
    disabled={!canScrollRight}
    aria-label="Next category"
    onclick={() => step(1)}
  >
    <Icon name="chevron-right" size={18} />
  </button>
</div>

<style>
  .category-nav { display: flex; align-items: center; gap: var(--space-2); }

  .scroll-btn {
    display: grid;
    place-items: center;
    flex: 0 0 44px;
    min-width: 0;
    width: 44px;
    height: 44px;
    padding: 0;
    overflow: hidden;
    border: 1px solid rgb(255 255 255 / 42%);
    border-radius: 50%;
    background: rgb(217 194 173 / 55%);
    color: var(--ink);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    transition:
      flex-basis var(--duration) var(--ease-out),
      width var(--duration) var(--ease-out),
      opacity var(--duration) var(--ease-out),
      border-width var(--duration) var(--ease-out);
  }
  .scroll-btn:hover:not(:disabled) { background: rgb(217 194 173 / 82%); }
  .scroll-btn:active:not(:disabled) { transform: scale(0.96); }
  .scroll-btn.is-hidden {
    flex-basis: 0;
    width: 0;
    border-width: 0;
    opacity: 0;
    pointer-events: none;
  }

  .tabs {
    position: relative;
    display: flex;
    flex: 1;
    min-width: 0;
    gap: var(--space-2);
    padding: var(--space-2);
    background: rgb(217 194 173 / 58%);
    border: 1px solid rgb(255 255 255 / 36%);
    border-radius: 999px;
    box-shadow: 0 10px 24px -16px rgb(89 51 29 / 40%);
    backdrop-filter: blur(14px) saturate(120%);
    -webkit-backdrop-filter: blur(14px) saturate(120%);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-padding-inline: var(--space-2);
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .tabs::-webkit-scrollbar { display: none; }

  .tab {
    flex: 0 0 auto;
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 1px solid transparent;
    border-radius: 999px;
    background: transparent;
    color: var(--ink);
    font-size: var(--text-sm);
    font-weight: 400;
    white-space: nowrap;
    transition: background var(--duration) var(--ease-out), color var(--duration) var(--ease-out);
  }
  .tab:hover:not(.active) { background: rgb(255 255 255 / 24%); }
  .tab.active {
    background: var(--ink);
    color: var(--ink-inverse);
    font-weight: 700;
  }

  @supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
    .tabs, .scroll-btn { background: var(--surface); }
  }

  /* When every category fits, distribute them evenly across the full bar. */
  @media (min-width: 1024px) {
    .tab { flex: 1 1 0; }
  }
</style>
