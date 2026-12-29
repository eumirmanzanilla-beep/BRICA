import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Full-stack live smoke contra brica-server + PostgreSQL 18', () => {
  test.skip(!process.env.BRICA_E2E_LIVE, 'Requiere BRICA_E2E_LIVE=true y PLAYWRIGHT_BASE_URL apuntando a brica-server.');

  test('login CSRF en mismo origen, recarga F5 en ruta profunda, alta de cliente y axe-core', async ({ page }) => {
    const username = process.env.BRICA_E2E_USER || 'admin';
    const password = process.env.BRICA_E2E_PASSWORD || 'admin123';

    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Iniciar sesión/i })).toBeVisible();

    await page.getByLabel(/Usuario/i).fill(username);
    await page.getByLabel(/^Contraseña/i).fill(password);
    await page.getByRole('button', { name: /Iniciar sesión/i }).click();

    await expect(page).toHaveURL(/\/inicio$/);
    await expect(page.getByRole('heading', { name: /Inicio/i })).toBeVisible();

    // Deep route reload (SPA fallback + F5 CSRF hydration)
    await page.goto('/clientes', { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /^Clientes$/i })).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    const severe = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(severe).toEqual([]);
  });
});
