<script lang="ts">
  import { goto } from '$app/navigation';

  let email = $state('');
  let password = $state('');
  let remember = $state(false);
  let error = $state<string | null>(null);
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = null;
    busy = true;
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, remember_me: remember }),
      });
      if (res.ok) {
        await goto('/');
      } else {
        const body = await res.json().catch(() => ({}));
        error = body?.error === 'invalid_credentials' ? 'Wrong email or password' : 'Login failed';
      }
    } catch (err) {
      error = 'Network error';
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head>
  <title>Log in</title>
</svelte:head>

<main class="auth">
  <form onsubmit={submit}>
    <h1>Log in</h1>

    <label>
      Email
      <input type="email" bind:value={email} required autocomplete="email" />
    </label>

    <label>
      Password
      <input type="password" bind:value={password} required autocomplete="current-password" />
    </label>

    <label class="row">
      <input type="checkbox" bind:checked={remember} />
      Remember me
    </label>

    {#if error}
      <p class="error">{error}</p>
    {/if}

    <button type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>

    <p class="alt">No account? <a href="/register">Register</a></p>
  </form>
</main>

<style>
  .auth {
    min-height: 100vh;
    background: #050505;
    display: grid;
    place-items: center;
    padding: 2rem;
  }

  form {
    width: 100%;
    max-width: 360px;
    display: grid;
    gap: 1rem;
    padding: 2rem;
    border: 1px solid rgba(148, 163, 184, 0.25);
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.5);
  }

  h1 {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 400;
    letter-spacing: 0.05em;
    color: #e2e8f0;
  }

  label {
    display: grid;
    gap: 0.35rem;
    color: rgba(226, 232, 240, 0.85);
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  label.row {
    grid-template-columns: auto 1fr;
    align-items: center;
    text-transform: none;
    letter-spacing: 0;
    font-size: 0.9rem;
  }

  input[type='email'],
  input[type='password'] {
    padding: 0.6rem 0.75rem;
    border: 1px solid rgba(148, 163, 184, 0.35);
    background: rgba(2, 6, 23, 0.6);
    border-radius: 6px;
    color: #f8fafc;
    font-family: inherit;
    font-size: 1rem;
  }

  input:focus {
    outline: none;
    border-color: rgba(226, 232, 240, 0.9);
  }

  button {
    padding: 0.7rem 1rem;
    border: 1px solid rgba(226, 232, 240, 0.9);
    background: transparent;
    color: #f8fafc;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.95rem;
    transition: background 150ms ease;
  }

  button:hover:not(:disabled) {
    background: rgba(226, 232, 240, 0.1);
  }

  button:disabled {
    opacity: 0.5;
    cursor: wait;
  }

  .error {
    margin: 0;
    color: #fca5a5;
    font-size: 0.9rem;
  }

  .alt {
    margin: 0;
    color: rgba(226, 232, 240, 0.55);
    font-size: 0.85rem;
    text-align: center;
  }

  .alt a {
    color: #e2e8f0;
    text-decoration: underline;
  }
</style>
