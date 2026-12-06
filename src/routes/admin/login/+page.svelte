<script lang="ts">
  let { form } = $props();
</script>

<svelte:head>
  <title>Staff sign in · Re&Co</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="login-page">
  <form class="login-card" method="POST">
    <a class="brand" href="/" aria-label="Re&Co menu">
      <span class="brand-mark">R</span>
      <span class="brand-name">Re&amp;Co</span>
    </a>
    <h1>Staff sign in</h1>
    <p class="lead">Orders and menu management for the café team.</p>

    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}

    <label>
      <span>Username</span>
      <input name="username" autocomplete="username" value={form?.username ?? ''} required />
    </label>
    <label>
      <span>Password</span>
      <input name="password" type="password" autocomplete="current-password" required />
    </label>

    <button type="submit">Sign in</button>
    <a class="back" href="/">← Back to the menu</a>
  </form>
</main>

<style>
  .login-page {
    display: grid;
    place-items: center;
    min-height: 100vh;
    padding: var(--space-6) var(--gutter);
    background:
      radial-gradient(120% 80% at 10% 0%, rgb(255 255 255 / 28%), transparent 60%),
      var(--bg);
  }
  .login-card {
    display: grid;
    gap: var(--space-4);
    width: min(100%, 400px);
    padding: var(--space-8) var(--space-6);
    background: color-mix(in srgb, var(--bg) 72%, transparent);
    border: 1px solid var(--border);
    border-radius: var(--radius-l);
    box-shadow: var(--shadow-lift);
    backdrop-filter: blur(18px);
  }
  .brand { display: inline-flex; align-items: center; gap: var(--space-2); text-decoration: none; }
  .brand-mark {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--cta);
    color: var(--ink-inverse);
    font-family: var(--font-display);
    font-size: 1.2rem;
  }
  .brand-name { font-family: var(--font-display); font-size: var(--text-xl); }
  h1 { font-size: var(--text-2xl); }
  .lead { font-size: var(--text-sm); opacity: 0.85; }
  label { display: grid; gap: var(--space-1); font-size: var(--text-sm); font-weight: 700; }
  input {
    min-height: 48px;
    padding: 0 var(--space-3);
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-s);
    font-weight: 400;
  }
  .error {
    padding: var(--space-3);
    border: 1px solid var(--cta);
    border-radius: var(--radius-s);
    color: var(--cta);
    font-size: var(--text-sm);
  }
  button {
    min-height: 50px;
    margin-top: var(--space-2);
    border: 0;
    border-radius: 999px;
    background: var(--cta);
    color: var(--ink-inverse);
    font-weight: 700;
  }
  button:hover { background: color-mix(in srgb, var(--cta) 86%, var(--ink-inverse)); }
  .back { text-align: center; font-size: var(--text-sm); }
</style>
