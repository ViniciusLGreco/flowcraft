import { expect, test } from '@playwright/test'

test('edita, inspeciona, simula e restaura o rascunho', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Título do nó').fill('Há vagas?')
  await expect(page.getByText('Salvo neste navegador')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Título do nó')).toHaveValue('Há vagas?')
  await page.getByRole('tab', { name: 'Diagnóstico' }).click()
  await expect(page.getByText('Simulação disponível')).toBeVisible()
  await page.getByRole('button', { name: 'Simular jornada' }).click()
  const choices = page.locator('.sim-choices')
  await choices.getByRole('button', { name: /^Continuar/ }).click()
  await choices.getByRole('button', { name: /^Continuar/ }).click()
  await choices.getByRole('button', { name: /^Sim / }).click()
  await choices.getByRole('button', { name: /^Continuar/ }).click()
  await expect(page.getByText('Percurso concluído')).toBeVisible()
})
