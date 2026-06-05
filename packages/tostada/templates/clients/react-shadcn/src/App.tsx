import { LogIn, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function App() {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <nav className="absolute right-6 top-6 flex gap-3">
        <Button asChild variant="outline" size="icon" aria-label="Log in">
          <Link to="/login">
            <LogIn className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="icon" aria-label="Register">
          <Link to="/register">
            <UserPlus className="h-4 w-4" />
          </Link>
        </Button>
      </nav>

      <main className="grid min-h-screen place-items-center">
        <div className="text-center">
          <h1 className="text-5xl font-light tracking-widest">Tostada</h1>
          <p className="mt-2 text-sm uppercase tracking-[0.2em] text-muted-foreground">
            React + Phoenix
          </p>
        </div>
      </main>
    </div>
  );
}
