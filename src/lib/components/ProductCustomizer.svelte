<script lang="ts">
  import type { CartLine, Product, SelectedOption } from '../types';
  import Sheet from './Sheet.svelte';
  import Icon from './Icon.svelte';

  let {
    product,
    onClose,
    onAdd
  }: {
    product: Product | null;
    onClose: () => void;
    onAdd: (line: Omit<CartLine, 'id'>) => void;
  } = $props();

  let selections = $state<Record<string, string[]>>({});
  let quantity = $state(1);
  let note = $state('');
  let attempted = $state(false);

  $effect(() => {
    if (!product) return;
    selections = Object.fromEntries(
      product.options.map((group) => [
        group.id,
        group.required ? [group.choices[0].id] : []
      ])
    );
    quantity = 1;
    note = '';
    attempted = false;
  });

  const chosen = $derived<SelectedOption[]>(
    product
      ? product.options.flatMap((group) =>
          (selections[group.id] ?? [])
            .map((id) => group.choices.find((choice) => choice.id === id))
            .filter((choice) => choice !== undefined)
            .map((choice) => ({
              groupId: group.id,
              groupLabel: group.label,
              choiceId: choice.id,
              choiceLabel: choice.label,
              priceDelta: choice.priceDelta
            }))
        )
      : []
  );

  const unitPrice = $derived((product?.price ?? 0) + chosen.reduce((sum, o) => sum + o.priceDelta, 0));
  const missingRequired = $derived(
    product?.options.some(
      (group) => group.required && (selections[group.id]?.length ?? 0) === 0
    ) ?? false
  );

  function toggle(group: Product['options'][number], choiceId: string) {
    const current = selections[group.id] ?? [];
    if (group.multiple) {
      selections[group.id] = current.includes(choiceId)
        ? current.filter((id) => id !== choiceId)
        : [...current, choiceId];
    } else {
      selections[group.id] = [choiceId];
    }
  }

  function add() {
    if (!product) return;
    attempted = true;
    if (missingRequired) return;
    onAdd({
      productId: product.id,
      name: product.name,
      unitPrice,
      quantity,
      options: chosen,
      note: note.trim() || undefined,
      drink: product.drink
    });
    onClose();
  }
</script>

<Sheet open={!!product} title={product?.name ?? ''} onClose={onClose}>
  {#if product}
    <div class="customizer">
      <p class="intro">{product.description}</p>

      {#each product.options as group (group.id)}
        <fieldset class="group">
          <legend>
            {group.label}
            {#if group.required}
              <span class="required">Required</span>
            {:else}
              <span class="optional">Optional</span>
            {/if}
          </legend>
          <div class="choices">
            {#each group.choices as choice (choice.id)}
              <button
                type="button"
                class="choice"
                class:selected={(selections[group.id] ?? []).includes(choice.id)}
                aria-pressed={(selections[group.id] ?? []).includes(choice.id)}
                onclick={() => toggle(group, choice.id)}
              >
                <span>{choice.label}</span>
                {#if choice.priceDelta > 0}
                  <span class="delta">+{choice.priceDelta}</span>
                {/if}
              </button>
            {/each}
          </div>
          {#if attempted && group.required && (selections[group.id]?.length ?? 0) === 0}
            <p class="inline-error">Choose a {group.label.toLowerCase()} to continue.</p>
          {/if}
        </fieldset>
      {/each}

      <div class="note-field">
        <label for="item-note">Note for the kitchen <span>(optional)</span></label>
        <textarea id="item-note" rows="2" maxlength="120" bind:value={note} placeholder="e.g. no ice"></textarea>
      </div>

      <div class="add-row">
        <div class="stepper" role="group" aria-label="Quantity">
          <button type="button" onclick={() => (quantity = Math.max(1, quantity - 1))} aria-label="Decrease quantity">
            <Icon name="minus" size={18} />
          </button>
          <span aria-live="polite">{quantity}</span>
          <button type="button" onclick={() => (quantity = Math.min(99, quantity + 1))} aria-label="Increase quantity">
            <Icon name="plus" size={18} />
          </button>
        </div>

        <button type="button" class="submit" onclick={add}>
          <span>Add to cart · {unitPrice * quantity} EGP</span>
          <Icon name="arrow-right" size={18} />
        </button>
      </div>
    </div>
  {/if}
</Sheet>

<style>
  .customizer { display: grid; gap: var(--space-6); }
  .intro { font-size: var(--text-sm); color: color-mix(in srgb, var(--ink) 88%, transparent); }

  .group { border: 0; padding: 0; margin: 0; }
  legend {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    width: 100%;
    padding: 0;
    margin-bottom: var(--space-3);
    font-weight: 700;
  }
  .required, .optional {
    font-size: var(--text-xs);
    font-weight: 400;
    color: var(--ink);
    opacity: 0.88;
  }
  .required { color: var(--cta); opacity: 1; }

  .choices { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .choice {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: transparent;
    color: var(--ink);
  }
  .choice:hover { background: var(--surface); }
  .choice.selected {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--ink-inverse);
    font-weight: 700;
  }
  .delta { font-variant-numeric: tabular-nums; opacity: 0.85; font-size: var(--text-sm); }

  .inline-error { margin-top: var(--space-2); color: var(--cta); font-size: var(--text-sm); }

  .note-field label { display: block; font-weight: 700; margin-bottom: var(--space-2); }
  .note-field label span { font-weight: 400; opacity: 0.88; }
  textarea {
    width: 100%;
    resize: vertical;
    padding: var(--space-3);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-s);
    background: var(--ink-inverse);
  }

  .add-row { display: flex; gap: var(--space-3); align-items: stretch; }
  .stepper {
    display: flex;
    align-items: center;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    flex: none;
  }
  .stepper button {
    display: grid;
    place-items: center;
    width: 44px; height: 44px;
    border: 0;
    border-radius: 50%;
    background: transparent;
  }
  .stepper button:hover { background: var(--surface); }
  .stepper span { min-width: 24px; text-align: center; font-variant-numeric: tabular-nums; font-weight: 700; }

  .submit {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    flex: 1;
    min-height: 48px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--cta);
    color: var(--ink-inverse);
    font-weight: 700;
  }
  .submit:hover { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
</style>
