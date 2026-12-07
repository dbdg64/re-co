<script lang="ts">
  import { onMount } from 'svelte';
  import SiteHeader from './components/SiteHeader.svelte';
  import Hero from './components/Hero.svelte';
  import MenuSection from './components/MenuSection.svelte';
  import SiteFooter from './components/SiteFooter.svelte';
  import ProductCustomizer from './components/ProductCustomizer.svelte';
  import CartBar from './components/CartBar.svelte';
  import CartDrawer from './components/CartDrawer.svelte';
  import CheckoutPanel from './components/CheckoutPanel.svelte';
  import OrderConfirmation from './components/OrderConfirmation.svelte';
  import OrderTracking from './components/OrderTracking.svelte';
  import OrderToast from './components/OrderToast.svelte';
  import { getMenu, subscribeToOrder } from './services/api';
  import { cart } from './state/cart.svelte';
  import { tableToken, orderContext } from './state/context.svelte';
  import { notifications } from './state/notifications.svelte';
  import type { Menu, Product, OrderSnapshot, CartLine } from './types';

  let menu = $state<Menu | null>(null);
  const tableNumber = $derived(menu?.table?.id ?? null);
  let loading = $state(true);
  let error = $state('');

  let selectedProduct = $state<Product | null>(null);
  let cartOpen = $state(false);
  let checkoutOpen = $state(false);
  let trackingOpen = $state(false);
  let trackingId = $state<string | null>(null);
  let currentOrder = $state<OrderSnapshot | null>(null);

  async function loadMenu() {
    loading = true;
    error = '';
    try {
      menu = await getMenu(tableToken);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The menu could not be loaded.';
    } finally {
      loading = false;
    }
  }

  onMount(loadMenu);

  $effect(() => {
    document.body.classList.toggle('has-cart', cart.count > 0);
  });

  /**
   * Watch the last order even when the tracking sheet is closed.
   * The first snapshot only records the current status: an order that was
   * already cancelled (or ready) before this visit must not re-announce itself.
   */
  $effect(() => {
    const id = orderContext.last?.id;
    if (!id) return;
    let observedStatus = '';
    let seen = false;
    const unsubscribe = subscribeToOrder(id, (snapshot) => {
      if (!snapshot) return;
      if (!seen) {
        seen = true;
        observedStatus = snapshot.status;
        return;
      }
      if (snapshot.status === observedStatus) return;
      observedStatus = snapshot.status;
      if (snapshot.status === 'ready' || snapshot.status === 'rejected' || snapshot.status === 'cancelled') {
        notifications.show(snapshot);
      }
    });
    return unsubscribe;
  });

  function scrollToMenu() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('menu')?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start'
    });
  }

  function addLine(line: Omit<CartLine, 'id'>) {
    cart.add(line);
  }

  function openCheckout() {
    cartOpen = false;
    checkoutOpen = true;
  }

  function orderSubmitted(order: OrderSnapshot) {
    currentOrder = order;
    checkoutOpen = false;
  }

  function trackOrder(id: string) {
    trackingId = id;
    currentOrder = null;
    trackingOpen = true;
  }

  function openStatus() {
    trackingId = orderContext.last?.id ?? null;
    trackingOpen = true;
  }

  function viewNotifiedOrder(id: string) {
    notifications.clear();
    trackOrder(id);
  }
</script>

<a class="skip-link" href="#menu">Skip to menu</a>

<SiteHeader
  tableId={tableNumber}
  cartCount={cart.count}
  onOpenCart={() => (cartOpen = true)}
  onOpenOrder={openStatus}
/>

<main>
  <Hero tableId={tableNumber} onOrder={scrollToMenu} />
  <MenuSection
    {menu}
    {loading}
    {error}
    onRetry={loadMenu}
    onSelectProduct={(product) => (selectedProduct = product)}
  />
</main>

<SiteFooter tableId={tableNumber} onOpenOrder={openStatus} />

<CartBar onOpen={() => (cartOpen = true)} />

<ProductCustomizer
  product={selectedProduct}
  onClose={() => (selectedProduct = null)}
  onAdd={addLine}
/>

<CartDrawer
  open={cartOpen}
  tableId={tableNumber}
  onClose={() => (cartOpen = false)}
  onCheckout={openCheckout}
  onBrowse={() => {
    cartOpen = false;
    scrollToMenu();
  }}
/>

<CheckoutPanel
  open={checkoutOpen}
  tableId={tableNumber}
  {tableToken}
  onClose={() => (checkoutOpen = false)}
  onSubmitted={orderSubmitted}
/>

<OrderConfirmation
  order={currentOrder}
  onClose={() => (currentOrder = null)}
  onTrack={trackOrder}
/>

<OrderTracking
  open={trackingOpen}
  orderId={trackingId}
  onClose={() => (trackingOpen = false)}
/>

<OrderToast
  order={notifications.current}
  onDismiss={() => notifications.clear()}
  onView={viewNotifiedOrder}
/>
