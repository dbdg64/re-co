<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';

  let {
    open,
    title,
    onClose,
    side = 'bottom',
    children
  }: {
    open: boolean;
    title: string;
    onClose: () => void;
    side?: 'bottom' | 'side';
    children: Snippet;
  } = $props();

  let panel: HTMLElement | null = $state(null);
  let previouslyFocused: HTMLElement | null = null;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const transitionDuration = reduceMotion ? 0 : 260;
  const fadeDuration = reduceMotion ? 0 : 180;

  const focusables = () =>
    panel ? Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])')) : [];

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusables();
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!panel?.contains(active)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  $effect(() => {
    if (!open) return;
    previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeydown);
    requestAnimationFrame(() => {
      (panel?.querySelector<HTMLElement>('.close') ?? panel)?.focus();
    });
    return () => {
      window.removeEventListener('keydown', handleKeydown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  });
</script>

{#if open}
  <div class="sheet-layer" class:side={side === 'side'}>
    <button
      type="button"
      class="scrim"
      aria-label="Dismiss {title}"
      onclick={onClose}
      transition:fade={{ duration: fadeDuration }}
    ></button>
    <div
      class="panel"
      bind:this={panel}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabindex="-1"
      transition:fly={{
        y: reduceMotion ? 0 : side === 'bottom' ? 40 : 0,
        x: reduceMotion ? 0 : side === 'side' ? 40 : 0,
        duration: transitionDuration,
        easing: cubicOut,
        opacity: 1
      }}
    >
      <div class="panel-head">
        <h2>{title}</h2>
        <button type="button" class="close" onclick={onClose} aria-label="Close {title}">
          <Icon name="close" size={20} />
        </button>
      </div>
      <div class="panel-body">
        {@render children()}
      </div>
    </div>
  </div>
{/if}

<style>
  .sheet-layer {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .scrim {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgb(89 51 29 / 46%);
    cursor: default;
  }

  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: min(88vh, 760px);
    background: var(--bg);
    border-radius: var(--radius-l) var(--radius-l) 0 0;
    box-shadow: var(--shadow-lift);
    overflow: hidden;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-4) var(--gutter) var(--space-3);
    border-bottom: 1px solid var(--border);
    flex: none;
  }
  .panel-head h2 {
    font-size: var(--text-xl);
    text-wrap: balance;
  }

  .close {
    display: grid;
    place-items: center;
    width: 44px; height: 44px;
    margin: -8px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink);
  }
  .close:hover { background: var(--surface); }

  .panel-body {
    overflow-y: auto;
    padding: var(--space-4) var(--gutter) calc(var(--space-6) + env(safe-area-inset-bottom));
  }

  @media (min-width: 768px) {
    .sheet-layer.side { align-items: stretch; justify-content: flex-end; }
    .sheet-layer.side .panel {
      width: min(440px, 100%);
      max-height: none;
      height: 100%;
      border-radius: var(--radius-l) 0 0 var(--radius-l);
    }
  }
</style>
