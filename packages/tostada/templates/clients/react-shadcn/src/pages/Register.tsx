import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, display_name: displayName }),
      });
      if (res.ok) {
        navigate('/');
      } else {
        const body = await res.json().catch(() => ({}));
        if (body?.error === 'validation_failed' && body.details) {
          const first = Object.entries(body.details)[0];
          setError(first ? `${first[0]}: ${(first[1] as string[]).join(', ')}` : 'Validation failed');
        } else {
          setError('Registration failed');
        }
      }
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dark min-h-screen bg-background text-foreground grid place-items-center p-8">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="font-light tracking-widest">Register</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <label className="grid gap-1.5 text-xs uppercase tracking-widest text-muted-foreground">
              Email
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>

            <label className="grid gap-1.5 text-xs uppercase tracking-widest text-muted-foreground">
              Display name
              <Input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required autoComplete="username" />
            </label>

            <label className="grid gap-1.5 text-xs uppercase tracking-widest text-muted-foreground">
              Password
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
            </label>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button type="submit" disabled={busy}>
              {busy ? 'Creating…' : 'Create account'}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Have an account?{' '}
              <Link to="/login" className="underline text-foreground">
                Log in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
