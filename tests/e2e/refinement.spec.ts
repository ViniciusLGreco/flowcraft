import { expect, test } from '@playwright/test'
import { createAppointmentExample } from '../../src/examples/appointment'

test('oferece criação no mapa vazio e entrega foco ao título do primeiro nó', async ({ page }) => {
  await page.goto('/')
  const empty = { ...createAppointmentExample(), id: 'empty', title: 'Nova jornada', nodes: [], edges: [] }
  await page.locator('input[type="file"]').setInputFiles({
    name: 'nova-jornada.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(empty)),
  })
  await page.getByRole('button', { name: 'Substituir rascunho', exact: true }).click()
  await page.getByRole('button', { name: 'Adicionar primeiro nó' }).click()
  await expect(page.getByText('Adicionar nó', { exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Início', exact: true }).click()
  await expect(page.getByLabel('Título do nó')).toBeFocused()
  await expect(page.getByLabel('Título do nó')).toHaveValue('Início')
  await expect(page.locator('.empty-map')).toHaveCount(0)
})

test('abre o diagnóstico no bloqueio de simulação e encaminha ao campo correto', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sim Escolher novo horário' }).click()
  await page.getByLabel('Rótulo').fill('')
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  await page.getByRole('button', { name: 'Ver diagnóstico' }).click()
  await expect(page.getByRole('tab', { name: 'Diagnóstico' })).toBeFocused()
  await page.getByRole('button', { name: 'Editar propriedades · Há horário disponível?' }).click()
  await expect(page.getByLabel('Rótulo')).toBeFocused()
  await page.getByLabel('Rótulo').fill('Prosseguir')
  await expect(page.locator('.blocking-dot')).toHaveCount(0)
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  await expect(page.getByRole('heading', { name: 'Simulação da jornada' })).toBeVisible()
})

test('anima somente a conexão recém-percorrida e preserva o realce com movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  await page.locator('.sim-choices button').click()
  const trace = page.locator('.edge-trace')
  await expect(trace).toHaveCount(1)
  await expect(trace).toHaveCSS('animation-name', 'trace-connection')
  await expect(trace).toHaveCSS('animation-duration', '0.26s')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(trace).toBeHidden()
  await expect(page.locator('[data-route="latest"].vue-flow__edge-path')).toHaveCount(1)
  await expect(page.getByTestId('graph-node-consult')).toHaveAttribute('data-route', 'current')
})

test('mantém ações de arquivo com alvos de toque e sem transbordar em 320 px', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL, viewport: { width: 320, height: 780 }, locale: 'pt-BR', isMobile: true,
    hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.goto('/')
    for (const name of ['Importar JSON', 'Exportar JSON', 'Simular jornada']) {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox()
      expect(box?.height).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.getByTestId('list-node-availability').tap()
    await expect(page.getByRole('tab', { name: 'Propriedades' })).toBeFocused()
    await expect(page.getByLabel('Título do nó')).toHaveValue('Há horário disponível?')
  } finally {
    await context.close()
  }
})
