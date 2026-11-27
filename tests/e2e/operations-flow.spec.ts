import { expect, test } from '@playwright/test';
import { expandModuleCategory, loginAs, openModule } from './helpers/ui';

test('navega do pleito ao local e volta pelo mapa', async ({ page }) => {
  await page.goto('/elections');
  await page.getByLabel('E-mail').fill('admin@eops.local');
  await page.getByLabel('Senha').fill(process.env.DEMO_ADMIN_PASSWORD ?? 'DemoElectionOps2026!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Gestão de Pleitos' })).toBeVisible();

  await page.getByTestId('election-link').first().click();
  await expect(page.getByRole('heading', { name: /Eleições/i })).toBeVisible();
  await page.getByRole('link', { name: 'Ver zonas' }).click();

  await page.getByTestId('zone-details-link').first().click();
  await expect(page.getByRole('heading', { name: /Zona \d+/ })).toBeVisible();
  await page.getByTestId('polling-place-link').first().click();

  await expect(page.getByRole('heading', { name: 'Seções eleitorais' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Seção \d+/ }).first()).toBeVisible();

  const navigation = await expandModuleCategory(page, 'Monitoramento');
  const [mapResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/operational-map/features' &&
        response.request().method() === 'GET',
      { timeout: 20_000 },
    ),
    navigation.getByRole('link', { name: 'Mapa', exact: true }).click({ timeout: 10_000 }),
  ]);
  await expect(page.getByRole('heading', { name: 'Mapa Operacional' })).toBeVisible();

  expect(mapResponse.ok()).toBeTruthy();

  const marker = page.locator('.leaflet-marker-pane [data-type="POLLING_PLACE"]').first();
  await expect(marker).toBeVisible({ timeout: 30_000 });
  await marker.click({ force: true });

  const viewPlaceLink = page
    .getByRole('complementary', { name: 'Detalhe da feature selecionada' })
    .getByRole('link', { name: 'Abrir domínio' });
  await expect(viewPlaceLink).toBeVisible();
  await viewPlaceLink.click();

  await expect(page).toHaveURL(/\/polling-places\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Seções eleitorais' })).toBeVisible();
});

test('abre módulos operacionais autenticados', async ({ page }) => {
  await loginAs(page, 'admin');
  await openModule(page, 'Monitoramento', '/incidents', 'Central de Incidentes');
  await openModule(page, 'Logística', '/inventory', 'Inventário e Ativos');
  await openModule(page, 'Simulação', '/simulator', 'Simulador Operacional');
});
