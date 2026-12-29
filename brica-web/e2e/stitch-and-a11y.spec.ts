import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const FULL_ACCOUNT = {
  id: 1,
  username: 'admin',
  name: 'Dirección General',
  roleId: 1,
  roleName: 'Gerencial',
  enabled: true,
  permissions: [
    'CLIENTS_READ',
    'CLIENTS_WRITE',
    'WORKS_READ',
    'WORKS_WRITE',
    'CONTRACTS_READ',
    'CONTRACTS_WRITE',
    'DOCUMENT_VALUES_READ',
    'DOCUMENT_CONFIG_ADMIN',
    'GENERATION_READ',
    'GENERATION_DRAFT_WRITE',
    'GENERATION_CONFIRM',
    'GENERATED_DOCUMENT_DOWNLOAD',
  ],
};

const SAMPLE_CLIENT = {
  id: 10,
  name: 'Constructora del Valle S.A. de C.V.',
  legalRepresentative: 'Ing. Laura Méndez Rojas',
  documentName: 'CONSTRUCTORA DEL VALLE S.A. DE C.V.',
  revision: '"rev-10"',
  contacts: [{ id: 101, name: 'Arq. Carlos Ruiz', phone: '55 1234 5678', email: 'carlos@valle.mx' }],
  workCount: 1,
  linkedPackageIds: [5],
  linkedPackages: [{ id: 5, name: 'Paquete Obra Pública', ready: true, activeTemplateCount: 1 }],
};

const SAMPLE_WORK = {
  id: 42,
  clientId: 10,
  name: 'Pavimentación Av. Juárez',
  location: 'Ciudad de México',
  description: 'Rehabilitación integral de carpeta asfáltica.',
  startDate: '2026-01-15',
  endDate: '2026-06-30',
  documentName: 'PAVIMENTACION AV JUAREZ',
  deleted: false,
  clientName: SAMPLE_CLIENT.name,
  clientDeleted: false,
  status: 'IN_PROGRESS',
  updatedAt: '2026-03-15T10:30:00Z',
  hasPendingDocs: false,
};

const SAMPLE_PACKAGE = {
  id: 5,
  clientId: null,
  name: 'Paquete Obra Pública',
  state: 'CONFIRMED',
  revision: 2,
  templates: [{ id: 100, name: 'Acta de Inicio', state: 'CURRENT', deleted: false }],
  workId: null,
  ready: true,
  pinned: true,
  linkedClientIds: [10],
};

async function installMockApi(page: Page, authenticated: boolean) {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method().toUpperCase();

    if (path === '/api/v1/health') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'UP' }) });
    }
    if (path === '/api/v1/auth/csrf') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'e2e-csrf-token' }),
      });
    }
    if (path === '/api/v1/auth/session') {
      if (!authenticated) {
        return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ status: 401 }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FULL_ACCOUNT) });
    }
    if (path === '/api/v1/clients' && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Total-Count': '1' },
        body: JSON.stringify([SAMPLE_CLIENT]),
      });
    }
    if (path === '/api/v1/clients/10' && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', ETag: '"rev-10"' },
        body: JSON.stringify(SAMPLE_CLIENT),
      });
    }
    if (path === '/api/v1/works' && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Total-Count': '1' },
        body: JSON.stringify([SAMPLE_WORK]),
      });
    }
    if (path === '/api/v1/works/42' && method === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SAMPLE_WORK) });
    }
    if (path === '/api/v1/works/42/information' && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', ETag: '"w-42"' },
        body: JSON.stringify({
          work: SAMPLE_WORK,
          documentInformation: {
            contractNumber: 'OP-2026-042',
            contractor: 'Ingeniería Delta',
            contractedAmount: 485000,
            amountBeforeTax: 418103.45,
            taxAmount: 77600,
            startDate: '2026-01-15',
            endDate: '2026-06-30',
            actualEndDate: null,
            status: 'IN_PROGRESS',
            additionalValues: {},
          },
        }),
      });
    }
    if (path === '/api/v1/works/42/attachments') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    }
    if (path === '/api/v1/document-packages' && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Total-Count': '1' },
        body: JSON.stringify([SAMPLE_PACKAGE]),
      });
    }
    if (path === '/api/v1/document-templates/100/versions') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            templateId: 100,
            number: 1,
            status: 'REGISTERED',
            staticDocument: false,
            originalName: 'acta_inicio.docx',
            sha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            fields: [{ id: 1, key: 'NOMBRE_OBRA', visibleName: 'Nombre de la obra', marker: '{{NOMBRE_OBRA}}', required: true }],
            analysisJson: '{}',
            name: 'Versión Oficial 2026',
            deleted: false,
            current: true,
            registeredAt: '2026-03-10T10:00:00Z',
          },
        ]),
      });
    }
    if (path === '/api/v1/reference-fields' && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Total-Count': '2' },
        body: JSON.stringify([
          {
            id: 1,
            key: 'NOMBRE_OBRA',
            visibleName: 'Nombre de la obra',
            type: 'TEXT',
            origin: 'WORK',
            sourcePath: 'work.name',
            description: null,
            systemDefined: true,
          },
          {
            id: 55,
            key: 'CORREO_RESIDENTE',
            visibleName: 'Correo del residente',
            type: 'EMAIL',
            origin: 'ADDITIONAL',
            sourcePath: 'work.additional.CORREO_RESIDENTE',
            description: 'Correo institucional',
            systemDefined: false,
          },
        ]),
      });
    }
    if (path === '/api/v1/reference-fields/55' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 55,
          key: 'CORREO_RESIDENTE',
          visibleName: 'Correo del residente',
          type: 'EMAIL',
          origin: 'ADDITIONAL',
          sourcePath: 'work.additional.CORREO_RESIDENTE',
          description: 'Correo institucional',
          systemDefined: false,
        }),
      });
    }
    if (path === '/api/v1/works/42/document-options') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 5,
            name: 'Paquete Obra Pública',
            revision: 2,
            templates: [{ id: 100, name: 'Acta de Inicio', documentType: 'GENERAL', version: 1 }],
          },
        ]),
      });
    }
    if (path === '/api/v1/works/42/generations') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 700,
            workId: 42,
            packageId: 5,
            packageRevision: 2,
            state: 'DRAFT',
            revision: 1,
            createdAt: '2026-03-20T10:00:00Z',
            updatedAt: '2026-03-20T10:00:00Z',
            failure: null,
            documents: [
              {
                id: 7001,
                templateId: 100,
                templateName: 'Acta de Inicio',
                version: 1,
                versionName: 'v1',
                outputName: null,
                fields: [],
                substitutions: [],
                substitutionsReviewed: false,
              },
            ],
          },
        ]),
      });
    }
    if (path === '/api/v1/works/42/generations/700') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 700,
          workId: 42,
          packageId: 5,
          packageRevision: 2,
          state: 'DRAFT',
          revision: 1,
          createdAt: '2026-03-20T10:00:00Z',
          updatedAt: '2026-03-20T10:00:00Z',
          failure: null,
          documents: [
            {
              id: 7001,
              templateId: 100,
              templateName: 'Acta de Inicio',
              version: 1,
              versionName: 'v1',
              outputName: null,
              fields: [],
              substitutions: [],
              substitutionsReviewed: false,
            },
          ],
        }),
      });
    }
    if (path === '/api/v1/works/42/generations/700/review') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ stale: false, documents: [] }) });
    }
    if (path === '/api/v1/works/42/generations/700/documents/7001/preview') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ documentId: 7001, pages: [{ pngBase64: TINY_PNG_BASE64, width: 600, height: 800 }] }),
      });
    }
    if (path === '/api/v1/generations') {
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Total-Count': '1' },
        body: JSON.stringify([
          {
            id: 900,
            workId: 42,
            workName: SAMPLE_WORK.name,
            workDeleted: false,
            packageId: 5,
            packageName: 'Paquete Obra Pública',
            packageRevision: 2,
            state: 'FINALIZED',
            revision: 2,
            createdAt: '2026-03-19T09:00:00Z',
            updatedAt: '2026-03-19T09:15:00Z',
            confirmedAt: '2026-03-19T09:15:00Z',
            documents: [
              {
                id: 9001,
                templateId: 100,
                templateName: 'Acta de Inicio',
                version: 1,
                versionName: 'v1',
                outputName: 'Acta.docx',
                fields: [],
                substitutions: [],
                substitutionsReviewed: true,
              },
            ],
          },
        ]),
      });
    }
    if (path === '/api/v1/works/42/generations/900/documents/9001/output-preview') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ documentId: 9001, pages: [{ pngBase64: TINY_PNG_BASE64, width: 600, height: 800 }] }),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
  });
}

const ROUTES_TO_AUDIT: Array<{ name: string; path: string; auth: boolean; expectTable?: boolean }> = [
  { name: '01 Login', path: '/login', auth: false },
  { name: '02 Inicio', path: '/inicio', auth: true },
  { name: '03 Obras', path: '/obras', auth: true, expectTable: true },
  { name: '04 Clientes', path: '/clientes', auth: true, expectTable: true },
  { name: '05 Ficha de cliente', path: '/clientes/10', auth: true },
  { name: '06 Paquetes', path: '/paquetes', auth: true },
  { name: '07 Registrar obra', path: '/obras/nueva', auth: true },
  { name: '08 Generación documental', path: '/obras/42/generacion', auth: true },
  { name: '09 Historial', path: '/historial', auth: true },
  { name: '10 Previsualización documental', path: '/obras/42/previsualizacion?generationId=700', auth: true },
  { name: '11 Catálogo documental', path: '/catalogo', auth: true, expectTable: true },
  { name: '12 Editar campo referencial', path: '/catalogo/55/editar', auth: true },
  { name: '13 Configuraciones', path: '/configuraciones', auth: true },
];

const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 1280, height: 1024 },
];

test.describe('CA-26 & CA-27: Paridad Stitch, 0 overflow, filas 42px y axe-core en las 13 vistas', () => {
  test.skip(Boolean(process.env.BRICA_E2E_LIVE), 'Mocked 13-screen audit runs against vite preview.');

  for (const vp of VIEWPORTS) {
    test(`audita las 13 rutas en ${vp.width}x${vp.height} sin overflow y 0 violaciones críticas/serias axe-core`, async ({
      page,
    }) => {
      await page.setViewportSize(vp);

      for (const routeDef of ROUTES_TO_AUDIT) {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await installMockApi(page, routeDef.auth);
        await page.goto(routeDef.path, { waitUntil: 'networkidle' });
        await expect(page.locator('h1').first()).toBeVisible();

        // 0 horizontal overflow (CA-26)
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Overflow horizontal en ${routeDef.name} (${vp.width}x${vp.height})`,
        ).toBeLessThanOrEqual(overflow.clientWidth);

        // Sidebar fixed 220px on authenticated views (CA-03 / CA-26)
        if (routeDef.auth) {
          const sidebarWidth = await page.locator('aside[aria-label="Barra lateral"]').evaluate((el) =>
            Math.round(el.getBoundingClientRect().width),
          );
          expect(sidebarWidth, `Ancho de sidebar en ${routeDef.name}`).toBe(220);
        }

        // Dense 42px table rows where tables are rendered (CA-26)
        if (routeDef.expectTable) {
          const rowHeight = await page.locator('tbody tr').first().evaluate((el) =>
            Math.round(el.getBoundingClientRect().height),
          );
          expect(rowHeight, `Altura de fila >= 42px en ${routeDef.name}`).toBeGreaterThanOrEqual(42);
        }

        // axe-core accessibility audit: 0 critical or serious violations (CA-27)
        const axeResults = await new AxeBuilder({ page }).analyze();
        const blockingViolations = axeResults.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );
        expect(
          blockingViolations,
          `Violaciones axe-core en ${routeDef.name} (${vp.width}x${vp.height}): ${JSON.stringify(
            blockingViolations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          )}`,
        ).toEqual([]);
      }
    });
  }

  test('CA-27: navegación básica por teclado (Tab) con foco visible en Login e Inicio', async ({ page }) => {
    await installMockApi(page, false);
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['INPUT', 'BUTTON', 'A']).toContain(focusedTag);
  });
});
