import { requireUser } from '@/server/auth';
import { UserMenuDropdown } from './user-menu-dropdown';

/**
 * A felső sáv felhasználói menüje. Szerverkomponens: a munkamenet-sütiből olvassa a felhasználót,
 * ezért a hívó `<Suspense>`-be teszi (Cache Components). Bejelentkezés nélkül a /login oldalra irányít.
 */
export async function UserMenu() {
  const user = await requireUser();
  return <UserMenuDropdown email={user.email} />;
}
