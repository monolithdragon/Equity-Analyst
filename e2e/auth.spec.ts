import { expect, type Page, test } from '@playwright/test';
import { E2E_USER } from './support/test-user';

// Ezek a tesztek bejelentkezés NÉLKÜL indulnak (üres munkamenet).
test.use({ storageState: { cookies: [], origins: [] } });

async function logIn(page: Page, password: string = E2E_USER.password) {
  await page.getByLabel('E-mail-cím').fill(E2E_USER.email);
  await page.getByLabel('Jelszó').fill(password);
  await page.getByRole('button', { name: 'Bejelentkezés' }).click();
}

test('kijelentkezve a védett oldal a /login oldalra irányít, next paraméterrel', async ({
  page,
}) => {
  await page.goto('/portfolio');
  await expect(page).toHaveURL('/login?next=%2Fportfolio');
  await expect(page.getByRole('heading', { level: 1, name: 'Bejelentkezés' })).toBeVisible();
});

test('hibás jelszónál általános hibaüzenet jelenik meg', async ({ page }) => {
  await page.goto('/login');
  await logIn(page, 'rossz-jelszo-123456');
  await expect(page.getByText('Hibás e-mail-cím vagy jelszó.')).toBeVisible();
  await expect(page).toHaveURL('/login');
});

test('bejelentkezés után a dashboard látszik', async ({ page }) => {
  await page.goto('/login');
  await logIn(page);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Áttekintés' })).toBeVisible();
});

test('bejelentkezés után visszavisz az eredetileg kért oldalra', async ({ page }) => {
  await page.goto('/portfolio');
  await logIn(page);
  await expect(page).toHaveURL('/portfolio');
  await expect(page.getByRole('heading', { level: 1, name: 'Portfólió' })).toBeVisible();
});

test('külső next cél esetén a dashboardra irányít (nyílt átirányítás elleni védelem)', async ({
  page,
}) => {
  await page.goto('/login?next=https%3A%2F%2Fevil.example');
  await logIn(page);
  await expect(page).toHaveURL('/');
});

test('kijelentkezés: a felhasználói menüből, utána a védett oldal ismét a /login-ra visz', async ({
  page,
}) => {
  await page.goto('/login');
  await logIn(page);
  await expect(page).toHaveURL('/');
  await page.getByRole('button', { name: 'Felhasználói menü' }).click();
  await expect(page.getByRole('menu')).toContainText(E2E_USER.email);
  await page.getByRole('menuitem', { name: 'Kijelentkezés' }).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/');
  await expect(page).toHaveURL('/login');
});
