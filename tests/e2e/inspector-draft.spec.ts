import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { createAppointmentExample } from '../../src/examples/appointment'
import { DRAFT_KEY, DRAFT_LOCK } from '../../src/storage/localDraft'

function upload(page: Page, text: string) {
  return page.locator('input[type="file"]').setInputFiles({
    name: 'journey.json', mimeType: 'application/json', buffer: Buffer.from(text),
  })
}

async function downloadText(page: Page, label: string, insideDialog = false) {
  const download = page.waitForEvent('download')
  const scope = insideDialog ? page.getByRole('dialog') : page
  await scope.getByRole('button', { name: label, exact: true }).click()
  return readFile(await (await download).path(), 'utf8')
}

test('localiza um aviso e a conexão inválida, e atualiza o diagnóstico depois da correção', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Diagnóstico' }).click()
  await expect(page.getByText('Simulação disponível')).toBeVisible()
  await page.getByRole('button', { name: 'Localizar no mapa · Notificação enviada' }).click()
  await expect(page.getByTestId('graph-node-sms')).toHaveAttribute('data-selected', 'true')

  await page.getByTestId('index-node-availability').click()
  await page.getByRole('button', { name: 'Sim Escolher novo horário' }).click()
  await page.getByLabel('Rótulo').fill('')
  await page.getByRole('tab', { name: 'Propriedades' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Diagnóstico' })).toBeFocused()
  await expect(page.getByText('Corrija os erros para simular.')).toBeVisible()
  await page.getByRole('button', { name: 'Localizar no mapa · Há horário disponível?' }).click()
  await expect(page.locator('.vue-flow__edge[data-id="yes"]')).toHaveClass(/selected/)
  await page.getByRole('tab', { name: 'Propriedades' }).click()
  await page.getByLabel('Rótulo').fill('Remarcar')
  await page.getByRole('tab', { name: 'Diagnóstico' }).click()
  await expect(page.getByText('Simulação disponível')).toBeVisible()
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  await expect(page.getByRole('heading', { name: 'Simulação da jornada' })).toBeVisible()
})

test('valida, confirma e troca JSON sem perder o rascunho em erro ou cancelamento', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Título do nó').fill('Rascunho em edição')
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  await upload(page, '{')
  await expect(page.getByRole('alert')).toContainText('O rascunho atual foi preservado.')
  await expect(page.getByLabel('Título do nó')).toHaveValue('Rascunho em edição')
  const journey = createAppointmentExample()
  journey.title = '<em>Jornada importada</em>'
  journey.id = 'round-trip'
  journey.nodes[0].position.x = -88.5
  journey.edges = []
  await upload(page, JSON.stringify(journey))
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(page.getByLabel('Título do nó')).toHaveValue('Rascunho em edição')
  await upload(page, JSON.stringify(journey))
  await page.getByRole('button', { name: 'Substituir rascunho', exact: true }).click()

  const heading = page.getByRole('heading', { name: '<em>Jornada importada</em>' })
  await expect(heading).toBeVisible()
  await expect(heading.locator('em')).toHaveCount(0)
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  const json = await downloadText(page, 'Exportar JSON')
  expect(JSON.parse(json)).toEqual(journey)
  await page.reload()
  await expect(heading).toBeVisible()
  await page.getByRole('tab', { name: 'Diagnóstico' }).click()
  await expect(page.getByText('Corrija os erros para simular.')).toBeVisible()
})

test('pede nova confirmação se o documento mudar enquanto o candidato aguarda', async ({ page }) => {
  await page.goto('/')
  const journey = { ...createAppointmentExample(), title: 'Candidato à importação' }
  await upload(page, JSON.stringify(journey))
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('#node-title').evaluate((node: HTMLInputElement) => {
    node.value = 'Revisão mais recente'
    node.dispatchEvent(new InputEvent('input', { bubbles: true }))
  })
  await page.getByRole('button', { name: 'Substituir rascunho', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Confirme novamente')
  expect(JSON.parse(await downloadText(page, 'Exportar JSON', true)).nodes.find(
    (node: { id: string }) => node.id === 'availability',
  ).title).toBe('Revisão mais recente')
  await page.getByRole('button', { name: 'Substituir rascunho', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Candidato à importação' })).toBeVisible()
})

test('o diagnóstico Atlas funciona em tema escuro em telas estreitas', async ({ browser, baseURL }, info) => {
  const context = await browser.newContext({
    baseURL, viewport: { width: 390, height: 844 }, colorScheme: 'dark', locale: 'pt-BR',
    isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.goto('/')
    await page.getByRole('tab', { name: 'Diagnóstico' }).tap()
    await expect(page.getByText('Notificação enviada', { exact: true }).last()).toBeVisible()
    await page.getByRole('button', { name: 'Localizar no mapa · Notificação enviada' }).tap()
    await expect(page.getByTestId('graph-node-sms')).toHaveAttribute('data-selected', 'true')
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('.diagnostic-list').scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('inspector-mobile-dark.png'), animations: 'disabled' })
  } finally {
    await context.close()
  }
})

test('restaura a revisão confirmada e a preferência de idioma após recarregar', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Título do nó').fill('Agenda atualizada')
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  await page.getByRole('button', { name: 'Idioma da interface' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByLabel('Node title')).toHaveValue('Agenda atualizada')
  await expect(page.getByText('Saved in this browser')).toBeVisible()
})

test('mantém edição e exportação quando a quota falha e permite repetir o salvamento', async ({ page }) => {
  await page.addInitScript((key) => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key && sessionStorage.getItem('testQuotaAvailable') !== 'yes') {
        throw new DOMException('Test quota', 'QuotaExceededError')
      }
      return original.call(this, name, value)
    }
  }, DRAFT_KEY)
  await page.goto('/')
  await page.getByLabel('Título do nó').fill('Agenda sem espaço')
  await expect(page.getByText('Armazenamento cheio')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBeNull()
  const json = JSON.parse(await downloadText(page, 'Exportar JSON'))
  expect(json.nodes.find((node: { id: string }) => node.id === 'availability').title).toBe('Agenda sem espaço')
  await page.evaluate(() => sessionStorage.setItem('testQuotaAvailable', 'yes'))
  await page.getByRole('button', { name: 'Tentar salvar novamente' }).click()
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Título do nó')).toHaveValue('Agenda sem espaço')
})

test('protege a cópia de outra aba e deixa exportar a edição local antes de reabrir', async ({ page, context }) => {
  const second = await context.newPage()
  await page.goto('/')
  await second.goto('/')
  await page.getByLabel('Título do nó').fill('Edição da primeira aba')
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  await expect(second.getByText('Rascunho alterado em outra aba')).toBeVisible()
  await second.getByLabel('Título do nó').fill('Mudança local da segunda aba')
  const local = JSON.parse(await downloadText(second, 'Exportar JSON'))
  expect(local.nodes.find((node: { id: string }) => node.id === 'availability').title).toBe('Mudança local da segunda aba')
  await second.getByRole('button', { name: 'Reabrir cópia salva', exact: true }).click()
  await second.getByRole('dialog').getByRole('button', { name: 'Reabrir cópia salva', exact: true }).click()
  await second.getByTestId('index-node-availability').click()
  await expect(second.getByLabel('Título do nó')).toHaveValue('Edição da primeira aba')
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toContain('Edição da primeira aba')
})

test('não deixa uma gravação antiga tomar o lugar de uma importação confirmada', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async (lock) => {
    await new Promise<void>((entered) => {
      void navigator.locks.request(lock, () => new Promise<void>((release) => {
        window.addEventListener('test-release-draft', () => release(), { once: true })
        entered()
      }))
    })
  }, DRAFT_LOCK)
  try {
    await page.getByLabel('Título do nó').fill('Revisão antiga pendente')
    await expect(page.getByText('Alterações pendentes')).toBeVisible()
    await expect.poll(() => page.evaluate(async (lock) =>
      (await navigator.locks.query()).pending?.some((item) => item.name === lock), DRAFT_LOCK)).toBe(true)
    const next = { ...createAppointmentExample(), title: 'Revisão importada' }
    await upload(page, JSON.stringify(next))
    await page.getByRole('button', { name: 'Substituir rascunho', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Revisão importada' })).toBeVisible()
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event('test-release-draft')))
  }
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  const stored = await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)
  expect(stored).toContain('Revisão importada')
  expect(stored).not.toContain('Revisão antiga pendente')
})

test('oferece a cópia original corrompida e só a substitui após confirmação', async ({ page }) => {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, '{corrompido')
  }, DRAFT_KEY)
  await page.goto('/')
  await expect(page.getByText('Rascunho local incompatível ou danificado')).toBeVisible()
  await page.getByLabel('Título do nó').fill('Rascunho recuperado')
  await expect(page.getByText('Rascunho local incompatível ou danificado')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBe('{corrompido')
  expect(await downloadText(page, 'Baixar original')).toBe('{corrompido')
  await page.getByRole('button', { name: 'Salvar rascunho aberto' }).click()
  await page.getByRole('button', { name: 'Substituir rascunho', exact: true }).click()
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toContain('Rascunho recuperado')
})

test('permite exportar com o acesso ao armazenamento negado', async ({ page }) => {
  await page.addInitScript((key) => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = function (name) {
      if (name === key) throw new DOMException('Test denied access', 'SecurityError')
      return original.call(this, name)
    }
  }, DRAFT_KEY)
  await page.goto('/')
  await expect(page.getByText('Armazenamento indisponível')).toBeVisible()
  await page.getByLabel('Título do nó').fill('Editado em memória')
  await expect(page.getByText('Armazenamento indisponível')).toBeVisible()
  expect(await downloadText(page, 'Exportar JSON')).toContain('Editado em memória')
})
