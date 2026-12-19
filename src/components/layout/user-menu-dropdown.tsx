'use client';

import { LogOut, UserRound } from 'lucide-react';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { signOut } from '@/server/actions/auth';

interface UserMenuDropdownProps {
  email: string | null;
}

export function UserMenuDropdown({ email }: UserMenuDropdownProps) {
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Felhasználói menü">
          <UserRound className="size-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-xs text-ink-muted">Bejelentkezve</span>
          <span className="block truncate text-sm text-ink">
            {email ?? 'Ismeretlen e-mail-cím'}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={pending}
          onSelect={() => {
            startTransition(async () => {
              await signOut();
            });
          }}
        >
          <LogOut className="mr-2 size-4" aria-hidden="true" />
          {pending ? 'Kijelentkezés…' : 'Kijelentkezés'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
