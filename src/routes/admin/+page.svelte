<script lang="ts">
  import { onMount } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { enhance, type SubmitFunction } from '$app/forms';
  import type { OrderSnapshot, OrderStatus, Product } from '#lib/types';

  let { data, form } = $props();

  const time = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Africa/Cairo',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });

  const productCount = (categoryId: string) =>
    data.menu.products.filter((product) => product.categoryId === categoryId).length;

  const ACTIVE: OrderStatus[] = ['pending', 'accepted', 'preparing', 'ready'];
  const RANK: Record<string, number> = { pending: 0, accepted: 1, preparing: 2, ready: 3 };

  const live = $derived(
    data.orders
      .filter((order) => ACTIVE.includes(order.status))
      .sort(
        (a, b) =>
          (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) ||
          b.placedAt.localeCompare(a.placedAt)
      )
  );
  const completed = $derived(data.orders.filter((order) => order.status === 'completed'));
  const closed = $derived(
    data.orders.filter((order) => order.status === 'rejected' || order.status === 'cancelled')
  );

  const PRIMARY_NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
    pending: 'accepted',
    accepted: 'preparing',
    preparing: 'ready',
    ready: 'completed'
  };
  const visibleCompleted = $derived(
    data.all
      ? completed
      : completed.filter((order) => order.placedAt >= data.recentCutoff)
  );
  const visibleClosed = $derived(
    data.all ? closed : closed.filter((order) => order.placedAt >= data.recentCutoff)
  );
  const hiddenOlder = $derived(
    completed.length - visibleCompleted.length + (closed.length - visibleClosed.length)
  );

  const monthLabel = (month: string) =>
    new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(`${month}-01T00:00:00Z`));

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'revenue', label: 'Revenue' },
    { id: 'products', label: 'Products' },
    { id: 'hours', label: 'Rush hours' },
    { id: 'tables', label: 'Tables' }
  ] as const;
  type TabId = (typeof TABS)[number]['id'];

  let activeTab = $state<TabId>('overview');
  let lastMonth: string | null = null;

  $effect(() => {
    if (data.month !== lastMonth) {
      lastMonth = data.month;
      activeTab = 'overview';
    }
  });

  function handleTabKey(event: KeyboardEvent, index: number): void {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === 'Home' ? 0 :
      event.key === 'End' ? TABS.length - 1 :
      event.key === 'ArrowRight' ? Math.min(TABS.length - 1, index + 1) :
      Math.max(0, index - 1);
    activeTab = TABS[next].id;
    document.getElementById(`archive-tab-${activeTab}`)?.focus();
  }

  const dotPath = (values: number[]): string =>
    values
      .map((value, index) =>
        value > 0
          ? `M${(((index + 0.5) / values.length) * 100).toFixed(2)},${(100 - value).toFixed(2)} l0,0`
          : ''
      )
      .filter(Boolean)
      .join(' ');

  const linePoints = (values: number[]): string =>
    values
      .map((value, index) => `${(((index + 0.5) / values.length) * 100).toFixed(2)},${(100 - value).toFixed(2)}`)
      .join(' ');

  const deltaLabel = (value: number | null): string =>
    value === null ? '' : `${value > 0 ? '+' : ''}${value}%`;

  function query(params: { month?: string | null; all?: boolean }): string {
    const search = new URLSearchParams();
    const month = params.month === undefined ? data.month : params.month;
    const all = params.all === undefined ? data.all : params.all;
    if (month) search.set('month', month);
    if (all) search.set('all', '1');
    const value = search.toString();
    return value ? `?${value}` : '?';
  }

  const ACTION_LABEL: Record<OrderStatus, string> = {
    pending: 'Pending',
    accepted: 'Accept order',
    preparing: 'Start preparing',
    ready: 'Mark ready',
    completed: 'Complete',
    rejected: 'Reject',
    cancelled: 'Cancel'
  };

  function nextStep(status: OrderStatus): OrderStatus | undefined {
    return PRIMARY_NEXT[status];
  }

  // ---- Order age ----
  let now = $state(0);

  function age(iso: string): string {
    if (!now) return '';
    const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    return `${Math.floor(hours / 24)} d ago`;
  }

  function waitedSeconds(iso: string): number {
    return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  }

  function waitClock(iso: string): string {
    const total = waitedSeconds(iso);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const mm = hours ? String(minutes).padStart(2, '0') : String(minutes);
    return `${hours ? `${hours}:` : ''}${mm}:${String(seconds).padStart(2, '0')}`;
  }

  /** Pending orders escalate: normal, then warning at 5 min, overdue at 10 min. */
  function urgency(order: OrderSnapshot): 'normal' | 'warning' | 'overdue' {
    if (order.status !== 'pending' || now === 0) return 'normal';
    const minutes = waitedSeconds(order.placedAt) / 60;
    if (minutes >= 10) return 'overdue';
    if (minutes >= 5) return 'warning';
    return 'normal';
  }

  const oldestPending = $derived(
    live
      .filter((order) => order.status === 'pending')
      .sort((a, b) => a.placedAt.localeCompare(b.placedAt))[0]
  );

  // ---- Sound alert ----
  const SOUND_KEY = 'reco-admin-sound';
  let soundOn = $state(false);
  let audio: AudioContext | null = null;

  function ensureAudio(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!audio) audio = new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  }

  function playAlert(): void {
    if (!soundOn) return;
    ensureAudio();
    if (!audio) return;
    const start = audio.currentTime;
    for (const [offset, frequency] of [[0, 880], [0.18, 1175]] as const) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, start + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.16);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start + offset);
      oscillator.stop(start + offset + 0.18);
    }
  }

  function toggleSound(): void {
    soundOn = !soundOn;
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0');
    } catch {
      // Preference stays in memory when storage is unavailable.
    }
    if (soundOn) playAlert();
  }

  // ---- New-order detection (runs after each poll) ----
  const knownPending = new Set<string>();
  let primed = false;

  $effect(() => {
    const pendingIds = data.orders
      .filter((order) => order.status === 'pending')
      .map((order) => order.id);
    if (!primed) {
      for (const id of pendingIds) knownPending.add(id);
      primed = true;
      return;
    }
    const fresh = pendingIds.filter((id) => !knownPending.has(id));
    for (const id of pendingIds) knownPending.add(id);
    if (fresh.length > 0) playAlert();
  });

  const stampSlots = $derived(Array.from({ length: data.rewardStamps }, (_, index) => index));
  const regularShare = $derived(
    Math.round((data.loyalty.regularRevenue / Math.max(1, data.loyalty.totalRevenue)) * 100)
  );

  let copied = $state('');

  async function copy(text: string, id: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      copied = id;
      setTimeout(() => {
        if (copied === id) copied = '';
      }, 1500);
    } catch {
      // Clipboard access can be blocked; the URL is still selectable.
    }
  }

  // ---- Availability: optimistic, no page refresh ----
  let availability = $state<Record<string, boolean>>({});

  function isAvailable(product: Product): boolean {
    return availability[product.id] ?? product.available;
  }

  const submitAvailability = (product: Product): SubmitFunction => {
    return () => {
      availability[product.id] = !isAvailable(product);
      return async ({ result, update }) => {
        if (result.type === 'failure' || result.type === 'error') {
          delete availability[product.id];
          await update();
        }
      };
    };
  };

  // ---- Live updates ----
  onMount(() => {
    now = Date.now();
    try {
      soundOn = localStorage.getItem(SOUND_KEY) === '1';
    } catch {
      soundOn = false;
    }

    const tick = setInterval(() => {
      now = Date.now();
    }, 1000);

    const poll = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      void invalidateAll();
    }, 10000);

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      now = Date.now();
      void invalidateAll();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(tick);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });

  function confirmDelete(event: MouseEvent) {
    if (!confirm('Remove this product from the menu? Existing orders are kept.')) {
      event.preventDefault();
    }
  }
</script>

{#snippet orderCard(order: OrderSnapshot)}
  {@const status = order.status as OrderStatus}
  {@const primary = nextStep(status)}
  <article class="order {status} {urgency(order)}">
    <header>
      <div>
        <strong>{order.id}</strong>
        <span>Table {order.tableId}</span>
      </div>
      <span class="pill {status}">{data.labels[status]}</span>
    </header>

    <p class="time">
      {time(order.placedAt)}
      {#if now && status === 'pending'}
        <span class="wait {urgency(order)}">
          <span class="dot" aria-hidden="true"></span>
          waiting {waitClock(order.placedAt)}
        </span>
      {:else if age(order.placedAt)}
        <span class="age">· {age(order.placedAt)}</span>
      {/if}
    </p>

    <ul class="lines">
      {#each order.lines as line (line.id)}
        <li>
          <span>
            <b>{line.quantity} ×</b> {line.name}
            {#if line.options.length}
              <small>{line.options.map((option) => option.choiceLabel).join(', ')}</small>
            {/if}
            {#if line.note}<small class="note">“{line.note}”</small>{/if}
          </span>
          <span class="amount">{line.unitPrice * line.quantity}</span>
        </li>
      {/each}
    </ul>

    <footer>
      <strong class="total">{order.total} EGP</strong>
      {#if data.flow[status].length}
        <form method="POST" action="?/setStatus" class="status-form" use:enhance>
          <input type="hidden" name="orderId" value={order.id} />
          {#if primary}
            <button name="status" value={primary} class="primary-action {primary}">
              {ACTION_LABEL[primary]}
            </button>
          {/if}
          {#each data.flow[status].filter((next) => next !== primary) as next (next)}
            <button name="status" value={next} class="minor {next}">
              {ACTION_LABEL[next]}
            </button>
          {/each}
        </form>
      {/if}
    </footer>
  </article>
{/snippet}

<svelte:head>
  <title>Dashboard · Re&Co</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<div class="admin">
  <header class="topbar">
    <a class="brand" href="/">
      <span class="brand-mark">R</span>
      <span class="brand-name">Re&amp;Co <em>dashboard</em></span>
    </a>
    <div class="who">
      <span>{data.admin?.username ?? ''}</span>
      <form method="POST" action="?/logout">
        <button class="ghost">Sign out</button>
      </form>
    </div>
  </header>

  {#if form?.message}
    <p class="flash ok" role="status">{form.message}</p>
  {/if}
  {#if form?.error}
    <p class="flash bad" role="alert">{form.error}</p>
  {/if}

  <section class="stats" aria-label="Today at a glance">
    <div><span>Active orders</span><strong>{data.stats.active}</strong></div>
    <div>
      <span>Waiting to accept</span>
      <strong>{data.stats.pending}</strong>
      {#if now && oldestPending}<small>oldest {waitClock(oldestPending.placedAt)}</small>{/if}
    </div>
    <div><span>Ready to collect</span><strong>{data.stats.ready}</strong></div>
    <div><span>Last 24h</span><strong>{data.stats.recent}</strong><small>{data.stats.earned} EGP</small></div>
  </section>

  <section class="orders" aria-labelledby="orders-title">
    <div class="section-head">
      <h2 id="orders-title">Orders</h2>
      <div class="section-tools">
        <form method="POST" action="?/toggleOrders" use:enhance>
          <button class:closed={!data.open} class="toggle">
            {data.open ? 'Orders open' : 'Orders paused'}
          </button>
        </form>
        <button
          class="ghost sound"
          class:on={soundOn}
          onclick={toggleSound}
          aria-pressed={soundOn}
          title="Play a sound when a new order arrives"
        >
          {soundOn ? 'Sound on' : 'Sound off'}
        </button>
        <button class="ghost" onclick={() => invalidateAll()}>Refresh</button>
      </div>
    </div>

    <form method="POST" action="?/setPendingLifetime" class="lifetime" use:enhance>
      <label>
        Auto-cancel unaccepted orders after
        <input name="minutes" type="number" min="5" max="240" step="1" value={data.lifetime} />
        min
      </label>
      <button class="ghost">Save</button>
    </form>

    {#if data.expired > 0}
      <p class="note" role="status">
        {data.expired} stale pending order{data.expired === 1 ? ' was' : 's were'} auto-cancelled.
      </p>
    {/if}

    {#if data.orders.length === 0}
      <p class="empty">No orders yet. They will appear here the moment a customer sends one.</p>
    {:else}
      <h3 class="group-title">
        Live <span>{live.length}</span>
      </h3>
      {#if live.length === 0}
        <p class="empty small">Nothing active right now.</p>
      {:else}
        <div class="order-grid">
          {#each live as order (order.id)}
            {@render orderCard(order)}
          {/each}
        </div>
      {/if}

      {#if visibleCompleted.length}
        <details class="group completed">
          <summary>Completed <span>{visibleCompleted.length}</span></summary>
          <div class="order-grid">
            {#each visibleCompleted as order (order.id)}
              {@render orderCard(order)}
            {/each}
          </div>
        </details>
      {/if}

      {#if visibleClosed.length}
        <details class="group closed">
          <summary>Rejected &amp; cancelled <span>{visibleClosed.length}</span></summary>
          <div class="order-grid">
            {#each visibleClosed as order (order.id)}
              {@render orderCard(order)}
            {/each}
          </div>
        </details>
      {/if}
    {/if}

    {#if data.all || hiddenOlder > 0}
      <a class="show-older" href={query({ all: !data.all })}>
        {data.all
          ? 'Hide orders older than 24h'
          : `Show ${hiddenOlder} older order${hiddenOlder === 1 ? '' : 's'}`}
      </a>
    {/if}
  </section>

  <section class="archive" aria-labelledby="archive-title">
    <div class="section-head">
      <h2 id="archive-title">Archive</h2>
      <span class="hint">Monthly history</span>
    </div>

    {#if data.months.length === 0}
      <p class="empty small">No past months yet.</p>
    {:else}
      <nav class="months" aria-label="Order months">
        {#each data.months as entry (entry.month)}
          <a
            class="month"
            class:active={entry.month === data.month}
            href={query({ month: entry.month })}
            aria-current={entry.month === data.month ? 'page' : undefined}
          >
            <span>{monthLabel(entry.month)}</span>
            <span class="count">{entry.orders}</span>
          </a>
        {/each}
      </nav>
    {/if}

    {#if data.analytics}
      {@const a = data.analytics}
      <div class="month-view">
        <div class="month-head">
          <h3>{monthLabel(a.month)}</h3>
          <div class="month-stats">
            <span><strong>{a.orders}</strong> orders</span>
            <span><strong>{a.revenue}</strong> EGP</span>
            <span><strong>{a.average}</strong> avg</span>
            <span><strong>{a.cancelled}</strong> cancelled</span>
          </div>
        </div>

        <div class="tabs" role="tablist" aria-label="Archive views">
          {#each TABS as tab, index (tab.id)}
            <button
              type="button"
              role="tab"
              id={`archive-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`archive-panel-${tab.id}`}
              tabindex={activeTab === tab.id ? 0 : -1}
              class:active={activeTab === tab.id}
              onclick={() => (activeTab = tab.id)}
              onkeydown={(event) => handleTabKey(event, index)}
            >
              {tab.label}
            </button>
          {/each}
        </div>

        <div
          class="tab-panel"
          role="tabpanel"
          id={`archive-panel-${activeTab}`}
          aria-labelledby={`archive-tab-${activeTab}`}
        >
          {#if activeTab === 'overview'}
            <div class="kpis">
              <div>
                <span>Orders</span>
                <strong>{a.orders}</strong>
                {#if a.orderDelta !== null}<small>{deltaLabel(a.orderDelta)} vs prev.</small>{/if}
              </div>
              <div>
                <span>Revenue</span>
                <strong>{a.revenue}</strong>
                {#if a.revenueDelta !== null}<small>{deltaLabel(a.revenueDelta)} vs prev.</small>{/if}
              </div>
              <div><span>Average order</span><strong>{a.average}</strong><small>EGP</small></div>
              <div><span>Items sold</span><strong>{a.itemsSold}</strong><small>across {a.productCount} products</small></div>
            </div>

            <div class="chart-wrap">
              <div class="legend">
                <span class="k line"></span> Revenue per day · dots mark days with orders
              </div>
              <div class="plot">
                <svg class="line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <polyline points={linePoints(a.days.map((day) => day.revenueHeight))} />
                  <path class="dots" d={dotPath(a.days.map((day) => day.revenueHeight))} />
                </svg>
                <div class="days">
                  {#each a.days as day (day.day)}
                    <div class="day" title={`${day.day} ${monthLabel(a.month)}: ${day.orders} orders · ${day.revenue} EGP`}>
                      <span class="day-num">{day.day}</span>
                    </div>
                  {/each}
                </div>
              </div>
            </div>

            <p class="callout">
              Busiest day: <strong>{a.bestDay ? `${a.bestDay.day} ${monthLabel(a.month)}` : '—'}</strong>
              · Peak hour: <strong>{a.peakHour ? `${String(a.peakHour.hour).padStart(2, '0')}:00` : '—'}</strong>
              · Active days: <strong>{a.activeDays}</strong>
            </p>
          {:else if activeTab === 'revenue'}
            <div class="kpis">
              <div><span>Revenue</span><strong>{a.revenue}</strong>{#if a.revenueDelta !== null}<small>{deltaLabel(a.revenueDelta)} vs prev.</small>{/if}</div>
              <div><span>Paid orders</span><strong>{a.paidOrders}</strong></div>
              <div><span>Average</span><strong>{a.average}</strong><small>EGP</small></div>
              <div><span>Best day</span><strong>{a.bestDay?.revenue ?? 0}</strong><small>{a.bestDay ? `${a.bestDay.day} ${monthLabel(a.month)}` : ''}</small></div>
            </div>

            <div class="chart-wrap">
              <div class="legend">
                <span class="k revenue"></span> Daily revenue
                <span class="k line"></span> Cumulative
              </div>
              <div class="plot">
                <svg class="line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <polyline points={linePoints(a.days.map((day) => day.cumulativeHeight))} />
                </svg>
                <div class="days">
                  {#each a.days as day (day.day)}
                    <div class="day" title={`${day.day} ${monthLabel(a.month)}: ${day.revenue} EGP`}>
                      <div class="bars"><span class="bar revenue" style={`height: ${day.revenueHeight}%`}></span></div>
                      <span class="day-num">{day.day}</span>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {:else if activeTab === 'products'}
            {#if a.products.length}
              <ul class="rank">
                {#each a.products as product, index (product.id)}
                  <li>
                    <span class="rank-num">{index + 1}</span>
                    <div class="rank-main">
                      <div class="rank-row">
                        <span>{product.name}</span>
                        <strong>{product.quantity} sold · {product.revenue} EGP</strong>
                      </div>
                      <div class="track"><span style={`width: ${product.width}%`}></span></div>
                    </div>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="empty small">No items sold this month.</p>
            {/if}
          {:else if activeTab === 'hours'}
            <div class="chart-wrap">
              <div class="legend">Orders by hour · Cairo time</div>
              <div class="plot">
                <div class="days">
                  {#each a.hours as hour (hour.hour)}
                    <div class="day" title={`${String(hour.hour).padStart(2, '0')}:00 · ${hour.orders} orders`}>
                      <div class="bars">
                        <span class="bar hour" class:peak={a.peakHour?.hour === hour.hour} style={`height: ${hour.height}%`}></span>
                      </div>
                      <span class="day-num">{hour.hour % 3 === 0 ? hour.hour : ''}</span>
                    </div>
                  {/each}
                </div>
              </div>
            </div>

            <div class="chart-wrap">
              <div class="legend">Orders by weekday</div>
              <div class="plot short">
                <div class="days">
                  {#each a.weekdays as weekday (weekday.label)}
                    <div class="day" title={`${weekday.label}: ${weekday.orders} orders`}>
                      <div class="bars"><span class="bar orders" style={`height: ${weekday.height}%`}></span></div>
                      <span class="day-num">{weekday.label}</span>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {:else if activeTab === 'tables'}
            {#if a.tables.length}
              <ul class="rank">
                {#each a.tables as table (table.id)}
                  <li>
                    <span class="rank-num">T{table.id}</span>
                    <div class="rank-main">
                      <div class="rank-row">
                        <span>{table.orders} orders</span>
                        <strong>{table.revenue} EGP</strong>
                      </div>
                      <div class="track"><span style={`width: ${table.width}%`}></span></div>
                    </div>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="empty small">No table activity this month.</p>
            {/if}
          {/if}
        </div>

        <div class="statuses">
          {#each a.statuses as entry (entry.status)}
            <span class="status-chip {entry.status}">{entry.label} <strong>{entry.count}</strong></span>
          {/each}
        </div>

        {#if data.monthOrders.length}
          <ul class="month-orders">
            {#each data.monthOrders as order (order.id)}
              <li>
                <span class="m-id">{order.id}</span>
                <span class="m-table">T{order.tableId}</span>
                <span class="m-status {order.status}">{data.labels[order.status as OrderStatus]}</span>
                <span class="m-time">{time(order.placedAt)}</span>
                <strong>{order.total} EGP</strong>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="empty small">No orders in this month.</p>
        {/if}
      </div>
    {/if}
  </section>

  <section class="menu" aria-labelledby="menu-title">
    <div class="section-head">
      <h2 id="menu-title">Menu</h2>
      <span class="hint">{data.menu.products.length} products</span>
    </div>

    {#each data.menu.categories as category (category.id)}
      <details class="category">
        <summary>
          <span>{category.name}</span>
          <span class="count">{productCount(category.id)}</span>
        </summary>

        {#each data.menu.products.filter((product) => product.categoryId === category.id) as product (product.id)}
          <div class="product">
            <div class="thumb">
              {#if product.image}
                <img src={product.image} alt="" loading="lazy" width="56" height="56" />
              {:else}
                <span aria-hidden="true">{product.name.slice(0, 1)}</span>
              {/if}
            </div>

            <form method="POST" action="?/updateProduct" class="edit" enctype="multipart/form-data" use:enhance>
              <input type="hidden" name="productId" value={product.id} />
              <label class="name">
                <span class="visually-hidden">Name</span>
                <input name="name" value={product.name} maxlength="80" required />
              </label>
              <label class="price">
                <span class="visually-hidden">Price in EGP</span>
                <input name="price" type="number" min="0" step="1" value={product.price} required />
                <span class="egp">EGP</span>
              </label>
              <label class="description">
                <span class="visually-hidden">Description</span>
                <input name="description" value={product.description} maxlength="300" />
              </label>
              <label class="image-field">
                <span class="file-label">Replace photo</span>
                <input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" />
              </label>
              <button class="save">Save</button>
            </form>

            <div class="row-actions">
              <form method="POST" action="?/toggleProduct" use:enhance={submitAvailability(product)}>
                <input type="hidden" name="productId" value={product.id} />
                <button class="availability" class:off={!isAvailable(product)}>
                  {isAvailable(product) ? 'Available' : 'Sold out'}
                </button>
              </form>
              <form method="POST" action="?/deleteProduct" use:enhance>
                <input type="hidden" name="productId" value={product.id} />
                <button class="danger" onclick={confirmDelete}>Delete</button>
              </form>
            </div>
          </div>
        {/each}
      </details>
    {/each}

    <details class="category add">
      <summary><span>Add a product</span><span class="count">+</span></summary>
      <form method="POST" action="?/createProduct" class="add-form" enctype="multipart/form-data" use:enhance>
        <label><span>Name</span><input name="name" maxlength="80" required /></label>
        <label>
          <span>Category</span>
          <select name="categoryId" required>
            {#each data.menu.categories as category (category.id)}
              <option value={category.id}>{category.name}</option>
            {/each}
          </select>
        </label>
        <label><span>Price (EGP)</span><input name="price" type="number" min="0" step="1" required /></label>
        <label><span>Description</span><input name="description" maxlength="300" /></label>
        <label><span>Photo (optional)</span><input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" /></label>
        <button class="save">Add product</button>
      </form>
    </details>
  </section>

  <section class="tables" aria-labelledby="tables-title">
    <div class="section-head">
      <h2 id="tables-title">Tables</h2>
      <span class="hint">QR links and state</span>
    </div>
    <details class="category">
      <summary><span>Table QR links</span><span class="count">{data.tables.length}</span></summary>
      <ul class="table-list">
        {#each data.tables as table (table.id)}
          <li>
            <span class="t-name">{table.label}</span>
            <code class="t-url">{table.url}</code>
            <button type="button" class="ghost small" onclick={() => copy(table.url, table.id)}>
              {copied === table.id ? 'Copied' : 'Copy'}
            </button>
            <form method="POST" action="?/toggleTable" use:enhance>
              <input type="hidden" name="tableId" value={table.id} />
              <button class="availability" class:off={!table.active}>
                {table.active ? 'Active' : 'Disabled'}
              </button>
            </form>
          </li>
        {/each}
      </ul>
    </details>
  </section>

  <section class="loyalty" aria-labelledby="loyalty-title">
    <div class="section-head">
      <h2 id="loyalty-title">Stamp card</h2>
      <span class="hint">{data.rewardStamps} stamps = a free drink</span>
    </div>

    <div class="loyalty-summary">
      <div><span>Customers</span><strong>{data.loyalty.customers}</strong></div>
      <div><span>Regulars</span><strong>{data.loyalty.repeatCustomers}</strong></div>
      <div>
        <span>Revenue from regulars</span>
        <strong>{data.loyalty.regularRevenue}</strong>
        <small>{regularShare}% of tracked revenue · {data.loyalty.totalRevenue} EGP</small>
      </div>
    </div>

    <details class="category">
      <summary><span>Add or remove stamps</span><span class="count">±</span></summary>
      <form method="POST" action="?/adjustStamps" class="adjust-form" use:enhance>
        <label><span>Phone</span><input name="phone" type="tel" required placeholder="01xxxxxxxxx" /></label>
        <label><span>Stamps (+/−)</span><input name="stamps" type="number" step="1" min="-100" max="100" required /></label>
        <label><span>Reason</span><input name="note" maxlength="200" placeholder="Forgot phone, existing regular…" /></label>
        <button class="save">Apply</button>
      </form>
    </details>

    {#if data.loyaltyCustomers.length}
      <ul class="loyalty-list">
        {#each data.loyaltyCustomers as card (card.phone)}
          <li>
            <div class="l-main">
              <strong>{card.phone}</strong>
              <span>
                {card.available} stamps
                {#if card.rewardsReady > 0}· {card.rewardsReady} free drink ready{/if}
              </span>
              <div class="stamps" aria-hidden="true">
                {#each stampSlots as slot (slot)}
                  <span class="stamp" class:on={card.rewardsReady > 0 || slot < card.progress}></span>
                {/each}
              </div>
            </div>
            {#if card.rewardsReady > 0}
              <form method="POST" action="?/redeemStamp" use:enhance>
                <input type="hidden" name="phone" value={card.phone} />
                <button class="save">Redeem drink</button>
              </form>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty small">No stamp cards yet. Customers add their phone at checkout.</p>
    {/if}
  </section>

  <section class="account" aria-labelledby="account-title">
    <div class="section-head">
      <h2 id="account-title">Account</h2>
      <span class="hint">Signed in as {data.admin?.username ?? ''}</span>
    </div>
    <details class="category">
      <summary><span>Change password</span><span class="count">•••</span></summary>
      <form method="POST" action="?/changePassword" class="password-form" use:enhance>
        <label><span>Current password</span><input name="current" type="password" autocomplete="current-password" required /></label>
        <label><span>New password</span><input name="next" type="password" autocomplete="new-password" minlength="8" required /></label>
        <label><span>Confirm new password</span><input name="confirm" type="password" autocomplete="new-password" minlength="8" required /></label>
        <button class="save">Update password</button>
      </form>
    </details>
  </section>

  <footer class="foot">
    <span>Re&amp;Co staff dashboard</span>
    <span class="status-order">Pending → Accepted → Preparing → Ready → Completed</span>
  </footer>
</div>

<style>
  .admin {
    width: min(100%, 1180px);
    margin-inline: auto;
    padding: var(--space-6) var(--gutter) var(--space-12);
    display: grid;
    gap: var(--space-6);
  }

  .topbar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
  .brand { display: inline-flex; align-items: center; gap: var(--space-2); text-decoration: none; }
  .brand-mark { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--cta); color: var(--ink-inverse); font-family: var(--font-display); font-size: 1.2rem; }
  .brand-name { font-family: var(--font-display); font-size: var(--text-xl); }
  .brand-name em { font-family: var(--font-ui); font-style: normal; font-size: var(--text-sm); opacity: 0.7; }
  .who { display: flex; align-items: center; gap: var(--space-3); font-size: var(--text-sm); }

  .flash { padding: var(--space-3) var(--space-4); border-radius: var(--radius-s); font-size: var(--text-sm); }
  .flash.ok { background: color-mix(in srgb, var(--cta) 12%, transparent); border: 1px solid var(--cta); }
  .flash.bad { background: color-mix(in srgb, var(--cta) 18%, transparent); border: 1px solid var(--cta); color: var(--cta); }

  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-3); }
  .stats div { display: grid; gap: 2px; padding: var(--space-4); background: color-mix(in srgb, var(--surface) 62%, transparent); border: 1px solid var(--border); border-radius: var(--radius-reg); }
  .stats span { font-size: var(--text-xs); text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.75; }
  .stats strong { font-family: var(--font-display); font-size: var(--text-2xl); font-weight: 400; line-height: 1; }
  .stats small { font-size: var(--text-xs); opacity: 0.8; }

  .section-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; margin-bottom: var(--space-4); }
  .section-head h2 { font-size: var(--text-2xl); }
  .section-tools { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .hint { font-size: var(--text-sm); opacity: 0.7; }

  button { font: inherit; cursor: pointer; }
  .ghost { min-height: 40px; padding: 0 var(--space-4); border: 1px solid var(--border-strong); border-radius: 999px; background: transparent; font-weight: 700; }
  .ghost:hover { background: var(--surface); }
  .ghost.sound.on { background: var(--ink); color: var(--ink-inverse); border-color: var(--ink); }

  .toggle { min-height: 40px; padding: 0 var(--space-4); border: 1px solid var(--cta); border-radius: 999px; background: var(--cta); color: var(--ink-inverse); font-weight: 700; }
  .toggle.closed { background: transparent; color: var(--cta); }

  .empty { padding: var(--space-8); text-align: center; background: color-mix(in srgb, var(--surface) 45%, transparent); border: 1px dashed var(--border-strong); border-radius: var(--radius-reg); font-size: var(--text-sm); }
  .empty.small { padding: var(--space-4); }

  .group-title { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-3); font-family: var(--font-ui); font-size: var(--text-sm); text-transform: uppercase; letter-spacing: 0.08em; }
  .group-title span { padding: 1px 8px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); font-size: var(--text-xs); }

  .group { margin-top: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-reg); background: color-mix(in srgb, var(--surface) 28%, transparent); }
  .group summary { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-3) var(--space-4); font-weight: 700; cursor: pointer; }
  .group summary span { padding: 1px 8px; border-radius: 999px; background: var(--bg); border: 1px solid var(--border); font-size: var(--text-xs); }
  .group .order-grid { padding: 0 var(--space-4) var(--space-4); }
  .group.closed summary { color: var(--cta); }

  .order-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: var(--space-4); }
  .order { display: grid; gap: var(--space-3); padding: var(--space-4); background: color-mix(in srgb, var(--bg) 86%, var(--surface)); border: 1px solid var(--border); border-radius: var(--radius-reg); box-shadow: var(--shadow-soft); }
  .order.pending { border-color: var(--cta); box-shadow: 0 0 0 1px var(--cta), var(--shadow-soft); }
  .order.pending.warning { border-color: var(--secondary); box-shadow: 0 0 0 1px var(--secondary), var(--shadow-soft); }
  .order.pending.overdue { border-color: var(--cta); box-shadow: 0 0 0 2px var(--cta), var(--shadow-lift); }
  .order.rejected, .order.cancelled { background: color-mix(in srgb, var(--cta) 10%, var(--bg)); border-color: var(--cta); box-shadow: none; }
  .order.completed { opacity: 0.92; }
  .order header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); }
  .order header div { display: grid; }
  .order header strong { font-size: var(--text-lg); letter-spacing: 0.02em; }
  .order header span:not(.pill) { font-size: var(--text-sm); opacity: 0.8; }
  .time { font-size: var(--text-xs); opacity: 0.65; }
  .age { font-weight: 700; }
  .wait { display: inline-flex; align-items: center; gap: 5px; margin-left: 4px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .wait .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
  .wait.warning { color: var(--secondary); }
  .wait.overdue { color: var(--cta); }
  .wait.overdue .dot { animation: pulse 1.4s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: 0.25; transform: scale(0.7); } }
  @media (prefers-reduced-motion: reduce) {
    .wait.overdue .dot { animation: none; }
  }

  .pill { padding: 2px 10px; border-radius: 999px; font-size: var(--text-xs); font-weight: 700; background: var(--surface); border: 1px solid var(--border-strong); white-space: nowrap; }
  .pill.pending { background: var(--cta); color: var(--ink-inverse); border-color: var(--cta); }
  .pill.ready { background: var(--ink); color: var(--ink-inverse); border-color: var(--ink); }
  .pill.rejected, .pill.cancelled { background: var(--cta); color: var(--ink-inverse); border-color: var(--cta); }

  .lines { display: grid; gap: 2px; font-size: var(--text-sm); }
  .lines li { display: flex; justify-content: space-between; gap: var(--space-3); padding-block: 3px; border-bottom: 1px dashed var(--border); }
  .lines li > span:first-child { display: grid; }
  .lines small { opacity: 0.7; font-size: var(--text-xs); }
  .lines .note { font-style: italic; }
  .amount { font-variant-numeric: tabular-nums; opacity: 0.85; }

  .order footer { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
  .total { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; font-variant-numeric: tabular-nums; }
  .status-form { display: flex; gap: var(--space-2); flex-wrap: wrap; align-items: center; }
  .primary-action { min-height: 44px; padding: 0 var(--space-4); border: 1px solid var(--ink); border-radius: 999px; background: var(--ink); color: var(--ink-inverse); font-size: var(--text-sm); font-weight: 700; }
  .primary-action:hover { background: var(--cta); border-color: var(--cta); }
  .minor { min-height: 38px; padding: 0 var(--space-3); border: 1px solid var(--border-strong); border-radius: 999px; background: transparent; font-size: var(--text-xs); font-weight: 700; }
  .minor:hover { background: var(--surface); }
  .minor.rejected, .minor.cancelled { color: var(--cta); border-color: var(--cta); }

  .lifetime { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; margin-bottom: var(--space-3); font-size: var(--text-sm); }
  .lifetime label { display: inline-flex; align-items: center; gap: var(--space-1); }
  .lifetime input { width: 76px; min-height: 38px; padding: 0 var(--space-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xs); font-size: var(--text-sm); }
  .note { margin-bottom: var(--space-3); font-size: var(--text-sm); color: var(--cta); }
  .show-older { display: inline-block; margin-top: var(--space-3); font-size: var(--text-sm); font-weight: 700; }

  .months { display: flex; gap: var(--space-2); overflow-x: auto; padding-bottom: var(--space-1); }
  .month { display: inline-flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); border: 1px solid var(--border); border-radius: 999px; text-decoration: none; white-space: nowrap; font-size: var(--text-sm); }
  .month:hover { background: var(--surface); }
  .month.active { background: var(--ink); color: var(--ink-inverse); border-color: var(--ink); }
  .month .count { font-size: var(--text-xs); opacity: 0.7; }
  .month.active .count { opacity: 0.85; }

  .month-view { display: grid; gap: var(--space-4); margin-top: var(--space-4); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-reg); background: color-mix(in srgb, var(--surface) 30%, transparent); }
  .month-head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-4); flex-wrap: wrap; }
  .month-head h3 { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; }
  .month-stats { display: flex; gap: var(--space-4); flex-wrap: wrap; font-size: var(--text-sm); }
  .month-stats strong { font-variant-numeric: tabular-nums; }

  .tabs { display: flex; gap: var(--space-1); overflow-x: auto; padding: 4px; background: var(--surface); border: 1px solid var(--border); border-radius: 999px; }
  .tabs button { flex: 0 0 auto; min-height: 38px; padding: 0 var(--space-3); border: 0; border-radius: 999px; background: transparent; font-size: var(--text-sm); font-weight: 700; white-space: nowrap; }
  .tabs button:hover:not(.active) { background: color-mix(in srgb, var(--bg) 60%, transparent); }
  .tabs button.active { background: var(--ink); color: var(--ink-inverse); }

  .tab-panel { display: grid; gap: var(--space-4); }

  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2); }
  .kpis div { display: grid; gap: 1px; padding: var(--space-3); background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-s); }
  .kpis span { font-size: var(--text-xs); text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.65; }
  .kpis strong { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .kpis small { font-size: var(--text-xs); opacity: 0.65; }

  .chart-wrap { display: grid; gap: var(--space-2); }
  .legend { display: flex; align-items: center; gap: var(--space-1); font-size: var(--text-xs); opacity: 0.8; }
  .legend .k { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 2px; }
  .legend .k + .k, .legend .k:not(:first-child) { margin-left: var(--space-3); }
  .legend .k.orders { background: var(--ink); }
  .legend .k.revenue { background: var(--secondary); }
  .legend .k.line { height: 0; border-top: 2px solid var(--cta); border-radius: 0; }

  .plot { position: relative; height: 160px; border-bottom: 1px solid var(--border-strong); }
  .plot.short { height: 110px; }
  .days { display: flex; align-items: flex-end; gap: 2px; height: 100%; }
  .day { display: flex; flex: 1 0 9px; min-width: 8px; height: 100%; flex-direction: column; justify-content: flex-end; gap: 2px; }
  .bars { display: flex; flex: 1; align-items: flex-end; gap: 1px; width: 100%; }
  .bar { display: block; width: 100%; border-radius: 2px 2px 0 0; }
  .bar.orders { background: var(--ink); }
  .bar.revenue { background: var(--secondary); }
  .bar.hour { background: var(--ink); opacity: 0.5; }
  .bar.hour.peak { background: var(--cta); opacity: 1; }
  .day-num { flex: none; height: 14px; font-size: 9px; line-height: 14px; text-align: center; opacity: 0.55; }

  .line { position: absolute; left: 0; right: 0; top: 0; bottom: 14px; width: 100%; height: calc(100% - 14px); overflow: visible; pointer-events: none; }
  .line polyline { fill: none; stroke: var(--cta); stroke-width: 2; vector-effect: non-scaling-stroke; }
  .line .dots { fill: none; stroke: var(--cta); stroke-width: 6; stroke-linecap: round; vector-effect: non-scaling-stroke; }

  .callout { font-size: var(--text-sm); opacity: 0.85; }
  .callout strong { opacity: 1; }

  .rank { display: grid; gap: var(--space-2); }
  .rank li { display: flex; align-items: center; gap: var(--space-3); }
  .rank-num { flex: none; display: grid; place-items: center; min-width: 34px; height: 30px; padding-inline: 6px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); font-size: var(--text-xs); font-weight: 700; }
  .rank-main { flex: 1; min-width: 0; display: grid; gap: 3px; }
  .rank-row { display: flex; justify-content: space-between; gap: var(--space-3); font-size: var(--text-sm); }
  .rank-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rank-row strong { flex: none; font-variant-numeric: tabular-nums; opacity: 0.8; }
  .track { height: 8px; border-radius: 999px; background: color-mix(in srgb, var(--surface) 70%, transparent); overflow: hidden; }
  .track span { display: block; height: 100%; border-radius: inherit; background: var(--ink); }

  .statuses { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .status-chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-size: var(--text-xs); }
  .status-chip.rejected, .status-chip.cancelled { background: var(--cta); color: var(--ink-inverse); border-color: var(--cta); }
  .status-chip.pending { border-color: var(--cta); }

  .month-orders { display: grid; max-height: 320px; overflow-y: auto; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--bg); }
  .month-orders li { display: grid; grid-template-columns: auto auto auto 1fr auto; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border); font-size: var(--text-xs); }
  .month-orders li:last-child { border-bottom: 0; }
  .m-id { font-weight: 700; letter-spacing: 0.02em; }
  .m-table { opacity: 0.75; }
  .m-status { justify-self: start; padding: 1px 7px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); }
  .m-status.cancelled, .m-status.rejected { background: var(--cta); color: var(--ink-inverse); border-color: var(--cta); }
  .m-time { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; opacity: 0.65; }
  .month-orders strong { font-variant-numeric: tabular-nums; }

  .adjust-form { display: grid; grid-template-columns: 1fr 120px 1.4fr auto; gap: var(--space-3); align-items: end; padding: var(--space-4); border-top: 1px solid var(--border); }
  .adjust-form label { display: grid; gap: var(--space-1); font-size: var(--text-xs); font-weight: 700; }
  .adjust-form input { min-height: 42px; padding: 0 var(--space-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xs); font-size: var(--text-sm); font-weight: 400; }
  .adjust-form .save { min-height: 42px; }

  .loyalty-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-3); margin-bottom: var(--space-3); }
  .loyalty-summary div { display: grid; gap: 2px; padding: var(--space-3) var(--space-4); background: color-mix(in srgb, var(--surface) 62%, transparent); border: 1px solid var(--border); border-radius: var(--radius-reg); }
  .loyalty-summary span { font-size: var(--text-xs); text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.75; }
  .loyalty-summary strong { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 400; line-height: 1; }
  .loyalty-summary small { font-size: var(--text-xs); opacity: 0.7; }
  .loyalty-list { display: grid; border: 1px solid var(--border); border-radius: var(--radius-reg); overflow: hidden; background: color-mix(in srgb, var(--surface) 35%, transparent); }
  .loyalty-list li { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-3) var(--space-4); border-top: 1px solid var(--border); }
  .loyalty-list li:first-child { border-top: 0; }
  .l-main { display: grid; gap: 2px; min-width: 0; }
  .l-main strong { font-size: var(--text-sm); letter-spacing: 0.02em; }
  .l-main > span { font-size: var(--text-xs); opacity: 0.75; }
  .stamps { display: flex; gap: 4px; margin-top: 2px; }
  .stamp { width: 12px; height: 12px; border-radius: 50%; border: 1px solid var(--border-strong); background: transparent; }
  .stamp.on { background: var(--cta); border-color: var(--cta); }

  .table-list { display: grid; }
  .table-list li { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-4); border-top: 1px solid var(--border); min-width: 0; }
  .t-name { flex: none; width: 64px; font-size: var(--text-sm); font-weight: 700; }
  .t-url { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--text-xs); opacity: 0.75; }
  .ghost.small { min-height: 32px; padding: 0 var(--space-3); font-size: var(--text-xs); }
  .password-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; gap: var(--space-3); align-items: end; padding: var(--space-4); border-top: 1px solid var(--border); }
  .password-form label { display: grid; gap: var(--space-1); font-size: var(--text-xs); font-weight: 700; }
  .password-form input { min-height: 42px; padding: 0 var(--space-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xs); font-size: var(--text-sm); }
  .password-form .save { min-height: 42px; }

  .category { border: 1px solid var(--border); border-radius: var(--radius-reg); overflow: hidden; background: color-mix(in srgb, var(--surface) 35%, transparent); }
  .category + .category { margin-top: var(--space-3); }
  .category summary { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-3) var(--space-4); cursor: pointer; font-weight: 700; }
  .category summary::marker { content: ''; }
  .count { font-size: var(--text-xs); padding: 2px 8px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); }

  .product { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; align-items: center; gap: var(--space-3); padding: var(--space-3) var(--space-4); border-top: 1px solid var(--border); }
  .thumb { width: 56px; height: 56px; border-radius: var(--radius-s); overflow: hidden; background: var(--surface); display: grid; place-items: center; font-family: var(--font-display); font-size: var(--text-xl); }
  .thumb img { width: 100%; height: 100%; object-fit: cover; }

  .edit { display: grid; grid-template-columns: minmax(120px, 1.2fr) 90px minmax(120px, 1.6fr) auto; gap: var(--space-2); align-items: center; min-width: 0; }
  .edit input { width: 100%; min-height: 40px; padding: 0 var(--space-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xs); font-size: var(--text-sm); }
  .image-field { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--space-2); }
  .file-label { font-size: var(--text-xs); font-weight: 700; opacity: 0.75; white-space: nowrap; }
  input[type='file'] { padding: 6px 8px; font-size: var(--text-xs); cursor: pointer; }
  input[type='file']::file-selector-button {
    margin-right: var(--space-2);
    padding: 6px 10px;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: var(--bg);
    color: var(--ink);
    font: inherit;
    font-size: var(--text-xs);
    font-weight: 700;
    cursor: pointer;
  }
  .price { position: relative; display: block; }
  .price input { padding-right: 40px; }
  .egp { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); font-size: 10px; opacity: 0.6; pointer-events: none; }
  .save { min-height: 40px; padding: 0 var(--space-3); border: 0; border-radius: var(--radius-xs); background: var(--ink); color: var(--ink-inverse); font-size: var(--text-sm); font-weight: 700; }
  .save:hover { background: var(--cta); }

  .row-actions { display: grid; gap: var(--space-1); }
  .availability { width: 100%; min-height: 32px; padding: 0 var(--space-2); border-radius: 999px; border: 1px solid var(--cta); background: color-mix(in srgb, var(--cta) 14%, transparent); font-size: var(--text-xs); font-weight: 700; white-space: nowrap; }
  .availability.off { border-color: var(--border-strong); background: transparent; opacity: 0.75; }
  .danger { width: 100%; min-height: 32px; border: 0; background: transparent; color: var(--cta); font-size: var(--text-xs); text-decoration: underline; }

  .add-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); padding: var(--space-4); border-top: 1px solid var(--border); }
  .add-form label { display: grid; gap: var(--space-1); font-size: var(--text-xs); font-weight: 700; }
  .add-form input, .add-form select { min-height: 42px; padding: 0 var(--space-2); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xs); font-size: var(--text-sm); font-weight: 400; }
  .add-form .save { grid-column: 1 / -1; min-height: 46px; }

  .foot { display: flex; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; padding-top: var(--space-4); border-top: 1px solid var(--border); font-size: var(--text-xs); opacity: 0.7; }

  @media (max-width: 900px) {
    .stats { grid-template-columns: repeat(2, 1fr); }
    .kpis { grid-template-columns: repeat(2, 1fr); }
    .product { grid-template-columns: 48px minmax(0, 1fr); }
    .thumb { width: 48px; height: 48px; }
    .edit { grid-template-columns: minmax(0, 1fr) 90px; }
    .edit .description { grid-column: 1 / -1; }
    .row-actions { grid-column: 1 / -1; display: flex; gap: var(--space-2); }
    .availability { width: auto; padding-inline: var(--space-3); }
    .danger { width: auto; padding-inline: var(--space-2); }
    .password-form { grid-template-columns: 1fr; }
    .t-name { width: auto; }
    .loyalty-summary { grid-template-columns: 1fr; }
    .adjust-form { grid-template-columns: 1fr; }
  }

  @media (max-width: 560px) {
    .stats { grid-template-columns: 1fr 1fr; }
    .month-orders li { grid-template-columns: auto 1fr auto; }
    .m-time { grid-column: 1 / -1; }
    .add-form { grid-template-columns: 1fr; }
    .status-form { width: 100%; }
    .primary-action { flex: 1; }
  }
</style>
