'use client';

import { useActionState } from 'react';
import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signIn, type SignInState } from '@/server/actions/auth';

const INITIAL_STATE: SignInState = { status: 'idle' };

interface LoginFormProps {
  /** Bejelentkezés utáni cél; a szerver ellenőrzi (csak saját, relatív útvonal). */
  next?: string;
}

export function LoginForm({ next }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(signIn, INITIAL_STATE);
  const email = state.status === 'error' ? state.email : '';

  return (
    <Card className="bg-surface">
      <CardContent>
        <form action={formAction} className="space-y-4" noValidate={false}>
          {next ? <input type="hidden" name="next" value={next} /> : null}

          {state.status === 'error' && state.kind === 'service_unavailable' ? (
            <ErrorState
              title="Az adatbázis nem érhető el"
              description="Fut a Docker Desktop és a helyi Supabase (npx supabase start)? Ki van töltve a .env.local?"
            />
          ) : null}
          {state.status === 'error' && state.kind === 'invalid_credentials' ? (
            <p
              role="alert"
              className="rounded-lg border border-status-critical/40 p-3 text-sm text-ink"
            >
              Hibás e-mail-cím vagy jelszó.
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="email">E-mail-cím</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              defaultValue={email}
              key={email}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Jelszó</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? 'Bejelentkezés…' : 'Bejelentkezés'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
