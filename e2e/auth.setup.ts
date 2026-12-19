import { expect, test as setup } from '@playwright/test';
import { AUTH_STATE_PATH, E2E_USER, ensureE2eUser } from './support/test-user';

setup('tesztfelhasználó bejelentkeztetése', async ({ page }) => {
  await ensureE2eUser();
  await page.goto('/login');
  await page.getByLabel('E-mail-cím').fill(E2E_USER.email);
  await page.getByLabel('Jelszó').fill(E2E_USER.password);
  await page.getByRole('button', { name: 'Bejelentkezés' }).click();
  await expect(page).toHaveURL('/');
  await page.context().storageState({ path: AUTH_STATE_PATH });
});
