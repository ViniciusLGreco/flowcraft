import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

const position = (node: Locator) => node.evaluate((element) => {
  const matrix = new DOMMatrix(getComputedStyle(element).transform)
  return { x: matrix.e, y: matrix.f }
})

test('edita os quatro tipos, conecta pelo painel e confirma exclusões', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  for (const name of ['Início', 'Etapa', 'Decisão', 'Fim']) {
    await page.getByText('Adicionar nó', { exact: true }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByLabel('Título do nó')).toHaveValue(name)
    await expect(page.locator('.graph-node[data-selected="true"]')).toBeInViewport()
  }
  await expect(page.locator('.graph-node')).toHaveCount(12)
  await page.getByLabel('Título do nó').fill('')
  await expect(page.getByRole('alert')).toHaveText('Digite um título com até 120 caracteres.')
  await page.getByLabel('Título do nó').fill('Jornada finalizada')
  await expect(page.getByRole('alert')).toHaveCount(0)

  await page.getByTestId('index-node-choose').click()
  await page.getByText('Criar conexão', { exact: true }).click()
  const destination = page.getByLabel('Destino')
  await destination.selectOption({ label: 'Jornada finalizada · Fim' })
  await page.getByLabel('Rótulo').fill('Confirmar conclusão')
  await page.getByRole('button', { name: 'Conectar', exact: true }).click()
  await expect(page.locator('.edge-caption').getByText('Confirmar conclusão', { exact: true })).toBeVisible()
  await page.getByLabel('Rótulo').fill('Confirmação concluída')
  await expect(page.locator('.edge-caption').getByText('Confirmação concluída', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Excluir conexão' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByLabel('Rótulo')).toHaveValue('Confirmação concluída')
  await page.getByRole('button', { name: 'Excluir conexão' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir', exact: true }).click()
  await expect(page.locator('.edge-caption').getByText('Confirmação concluída', { exact: true })).toHaveCount(0)

  await page.getByTestId('index-node-availability').click()
  await page.getByRole('button', { name: 'Excluir nó' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir', exact: true }).click()
  await expect(page.getByTestId('graph-node-availability')).toHaveCount(0)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(4)
  expect(errors).toEqual([])
})

test('usa o mapa para arrastar, conectar, mover por teclado e ajustar a janela', async ({ page }) => {
  await page.goto('/')
  const start = page.locator('.vue-flow__node[data-id="start"]')
  const consult = page.locator('.vue-flow__node[data-id="consult"]')
  await expect(start).toBeVisible()
  await expect(page.locator('.vue-flow__edge')).toHaveCount(7)
  const initial = await position(start)
  const box = await page.getByTestId('graph-node-start').boundingBox()
  if (!box) throw new Error('starting node is outside the viewport')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 55, box.y + box.height / 2 + 38, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await position(start)).x).toBeGreaterThan(initial.x + 35)
  const dragged = await position(start)
  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await expect.poll(() => position(start)).toEqual(dragged)

  await consult.focus()
  await consult.press('Enter')
  const beforeKey = await position(consult)
  await consult.press('ArrowDown')
  await expect.poll(async () => (await position(consult)).y).toBeGreaterThan(beforeKey.y)

  const from = await start.locator('.out-right').boundingBox()
  const to = await page.locator('.vue-flow__node[data-id="sms"] .in-left').boundingBox()
  if (!from || !to) throw new Error('connection handles unavailable')
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 })
  await page.mouse.up()
  await expect(page.locator('.vue-flow__edge')).toHaveCount(8)

  const previousZoom = Number((await page.getByTestId('zoom-value').innerText()).replace('%', ''))
  await page.getByRole('button', { name: 'Ampliar mapa' }).click()
  await expect.poll(async () => Number((await page.getByTestId('zoom-value').innerText()).replace('%', ''))).toBeGreaterThan(previousZoom)
  await page.getByRole('button', { name: 'Ajustar à tela' }).click()
  await expect.poll(async () => Number((await page.getByTestId('zoom-value').innerText()).replace('%', ''))).toBeLessThanOrEqual(108)
})

test('usa os controles sem arraste no celular e alterna idioma e tema', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL, viewport: { width: 390, height: 844 }, locale: 'pt-BR', isMobile: true,
    hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.getByTestId('list-node-consult').tap()
    await page.getByText('Mover nó', { exact: true }).tap()
    await page.getByRole('button', { name: 'Mover para a direita' }).tap()
    await expect(page.locator('.coordinates')).toContainText('328')
    await page.getByText('Criar conexão', { exact: true }).tap()
    await page.getByLabel('Destino').selectOption('kept')
    await page.getByRole('button', { name: 'Conectar', exact: true }).tap()
    await expect(page.getByLabel('Rótulo')).toBeVisible()
    await page.getByRole('button', { name: 'Origem Consultar agenda' }).tap()
    await page.getByRole('button', { name: 'Localizar no mapa' }).tap()
    const consult = page.locator('.vue-flow__node[data-id="consult"]')
    await expect.poll(async () => (await position(consult)).x).toBe(328)
    await page.getByRole('button', { name: 'Idioma da interface' }).tap()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByLabel('Node title')).toHaveValue('Consultar agenda')
    await page.getByRole('button', { name: 'Use light theme' }).tap()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  } finally {
    await context.close()
  }
})

for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test('Atlas ' + viewport.name + ' ' + colorScheme, async ({ page }, info) => {
      await page.setViewportSize(viewport)
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Remarcação de atendimento' })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
      if (viewport.name === 'desktop') {
        await expect(page.locator('.vue-flow__edge')).toHaveCount(7)
        await expect(page.getByTestId('zoom-value')).not.toHaveText('100%')
      } else {
        await expect(page.getByTestId('list-node-availability')).toBeVisible()
      }
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: info.outputPath('atlas-' + viewport.name + '-' + colorScheme + '.png'), animations: 'disabled' })
    })
  }
}
