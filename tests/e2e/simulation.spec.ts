import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const current = (page: Page) => page.locator('.sim-current h3')
const choice = (page: Page, label: string) => page.locator('.sim-choices').getByRole('button', { name: new RegExp('^' + label + ' ') })
const visitIds = (page: Page) => page.locator('.sim-trail li').evaluateAll(
  (visits) => visits.map((visit) => (visit as HTMLElement).dataset.nodeId),
)
const edgeIds = (page: Page) => page.locator('.sim-trail li').evaluateAll(
  (visits) => visits.map((visit) => (visit as HTMLElement).dataset.edgeId).filter(Boolean),
)

test('percorre as duas rotas, mostra o retorno e restaura o editor ao encerrar', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  await expect(current(page)).toHaveText('Pedir remarcação')
  await expect(current(page)).toBeFocused()
  await expect(page.getByTestId('graph-node-start')).toHaveAttribute('data-route', 'current')
  await expect(page.getByRole('button', { name: 'Excluir nó' })).toHaveCount(0)
  await expect(page.getByText('Adicionar nó', { exact: true })).toHaveCount(0)

  await page.keyboard.press('Tab')
  await expect(choice(page, 'Continuar')).toBeFocused()
  await page.keyboard.press('Enter')
  await choice(page, 'Continuar').click()
  await expect(current(page)).toHaveText('Há horário disponível?')
  await expect(page.getByTestId('graph-node-consult')).toHaveAttribute('data-route', 'visited')
  await expect(page.locator('.vue-flow__edge[data-id="inspect"] [data-route="latest"]')).toHaveCount(1)
  await choice(page, 'Não').click()
  await choice(page, 'Outra data').click()
  await expect(current(page)).toHaveText('Consultar agenda')
  await expect(page.locator('.vue-flow__edge[data-id="return"] [data-route="latest"]')).toHaveCount(1)
  const nodes = ['start', 'consult', 'availability', 'retry', 'consult']
  expect(await visitIds(page)).toEqual(nodes)
  expect(await edgeIds(page)).toEqual(['enter', 'inspect', 'no', 'return'])
  await choice(page, 'Continuar').click()
  await choice(page, 'Não').click()
  await choice(page, 'Manter').click()
  await expect(current(page)).toHaveText('Horário mantido')
  await expect(page.getByText('Percurso concluído')).toBeVisible()

  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await expect(current(page)).toHaveText('Pedir remarcação')
  expect(await visitIds(page)).toEqual(['start'])
  await expect(page.getByTestId('graph-node-consult')).not.toHaveAttribute('data-route', 'visited')
  await choice(page, 'Continuar').click()
  await choice(page, 'Continuar').click()
  await choice(page, 'Sim').click()
  await page.screenshot({ path: info.outputPath('simulador-atlas-desktop-claro.png'), animations: 'disabled' })
  await choice(page, 'Continuar').click()
  await expect(current(page)).toHaveText('Atendimento remarcado')
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Simular jornada' })).toBeFocused()
  await expect(page.getByLabel('Título do nó')).toHaveValue('Há horário disponível?')
  await expect(page.locator('.graph-node[data-route]')).toHaveCount(0)
})

test('usa a versão editada do documento, explica bloqueios e impede arraste durante a sessão', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Sim Escolher novo horário' }).click()
  await page.getByLabel('Rótulo').fill('')
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  await expect(page.getByRole('alert')).toContainText('Dê um rótulo diferente a cada saída desta decisão.')
  await expect(page.getByRole('heading', { name: 'Simulação da jornada' })).toHaveCount(0)
  await page.getByLabel('Rótulo').fill('Usar este horário')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: 'Simular jornada' }).click()

  const start = page.locator('.vue-flow__node[data-id="start"]')
  const before = await start.evaluate((node) => (node as HTMLElement).style.transform)
  const box = await start.boundingBox()
  if (!box) throw new Error('Node is outside the viewport')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 45, box.y + box.height / 2 + 26, { steps: 5 })
  await page.mouse.up()
  await expect(start).not.toHaveClass(/draggable/)
  expect(await start.evaluate((node) => (node as HTMLElement).style.transform)).toBe(before)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(7)

  await choice(page, 'Continuar').click()
  await choice(page, 'Continuar').click()
  await expect(choice(page, 'Usar este horário')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar simulação', exact: true }).click()
  await expect(page.getByLabel('Rótulo')).toHaveValue('Usar este horário')
  await expect(start).toHaveClass(/draggable/)
  expect(errors).toEqual([])
})

test('interrompe as escolhas no limite de passos e mantém opções de recuperação', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Simular jornada' }).click()

  await page.evaluate(async () => {
    const order = ['Continuar', 'Continuar', ...Array.from({ length: 66 }, () => ['Não', 'Outra data', 'Continuar']).flat()]
    for (const label of order) {
      const button = Array.from(document.querySelectorAll<HTMLButtonElement>('.sim-choices button'))
        .find((item) => item.querySelector('strong')?.textContent === label)
      if (!button) throw new Error('Missing simulation choice: ' + label)
      button.click()
      await Promise.resolve()
    }
  })

  await expect(page.getByRole('alert')).toContainText('Limite de passos atingido')
  await expect(page.locator('.sim-choices button')).toHaveCount(0)
  await expect(page.locator('.sim-trail li')).toHaveCount(201)
  await expect(page.getByText('Percurso concluído')).toHaveCount(0)
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await expect(current(page)).toHaveText('Pedir remarcação')
  await expect(page.locator('.sim-trail li')).toHaveCount(1)
})

test('simula por toque em tema escuro, traduz controles e respeita movimento reduzido', async ({ browser, baseURL }, info) => {
  const context = await browser.newContext({
    baseURL, viewport: { width: 390, height: 844 }, locale: 'pt-BR', isMobile: true, hasTouch: true,
    colorScheme: 'dark', reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.goto('/')
    await page.getByRole('button', { name: 'Simular jornada' }).tap()
    const panel = page.locator('.simulation-panel')
    await expect(panel).toBeVisible()
    expect((await panel.boundingBox())!.y).toBeLessThan((await page.locator('.map').boundingBox())!.y)
    await choice(page, 'Continuar').tap()
    await choice(page, 'Continuar').tap()
    await expect(current(page)).toHaveText('Há horário disponível?')
    await expect.poll(() => page.locator('.sim-current').evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).animationDuration))).toBeLessThan(.001)
    await page.evaluate(() => scrollTo(0, 0))
    await page.screenshot({ path: info.outputPath('simulador-atlas-mobile-escuro.png'), animations: 'disabled' })
    await page.getByRole('button', { name: 'Idioma da interface' }).tap()
    await expect(page.getByRole('heading', { name: 'Journey simulation' })).toBeVisible()
    await expect(current(page)).toHaveText('Há horário disponível?')
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await choice(page, 'Sim').tap()
    await choice(page, 'Continue').tap()
    await expect(page.getByText('Path completed')).toBeVisible()
    await page.getByRole('button', { name: 'End', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Simulate journey' })).toBeVisible()
  } finally {
    await context.close()
  }
})
