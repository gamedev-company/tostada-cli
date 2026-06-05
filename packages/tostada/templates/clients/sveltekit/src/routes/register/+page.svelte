<script lang="ts">
  import { goto } from '$app/navigation';

  let email = $state('');
  let displayName = $state('');
  let password = $state('');
  let error = $state<string | null>(null);
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = null;
    busy = true;
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, display_name: displayName }),
      });
      if (res.ok) {
        await goto('/');
      } else {
        const body = await res.json().catch(() => ({}));
        if (body?.error === 'validation_failed' && body.details) {
          const first = Object.entries(body.details)[0];
          error = first ? `${first[0]}: ${(first[1] as string[]).join(', ')}` : 'Validation failed';
        } else {
          error = 'Registration failed';
        }
      }
    } catch (err) {
      error = 'Network error';
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head>
  <title>Register</title>
</svelte:head>

<main class="auth">
  <form onsubmit={submit}>
    <h1>Register</h1>

    <label>
      Email
      <input type="email" bind:value={email} required autocomplete="email" />
    </label>

    <label>
      Display name
      <input type="text" bind:value={displayName} required autocomplete="username" />
    </label>

    <label>
      Password
      <input type="password" bind:value={password} required autocomplete="new-password" />
    </label>

    {#if error}
      <p class="error">{error}</p>
    {/if}

    <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>

    <p class="alt">Have an account? <a href="/login">Log in</a></p>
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

  input[type='email'],
  input[type='password'],
  input[type='text'] {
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
