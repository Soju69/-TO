import { expect, test } from '@playwright/test'
import { randomInt, randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'

const tomorrow = () => DateTime.now().setZone('Europe/Moscow').plus({ days: 1 }).toISODate()!
const phone = () => '+7999' + String(randomInt(10_000_000)).padStart(7, '0')

test('a guest books a service, reopens the private link and deletes contact details', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/b/demo')
  await page.getByRole('link', { name: 'Выбрать', exact: true }).first().click()
  const calendar = page.getByRole('region', { name: 'Дата' })
  const day = calendar.locator('[data-date="' + tomorrow() + '"]')
  if (!await day.count()) await calendar.getByRole('button', { name: 'Следующий месяц' }).click()
  await day.click()
  const slot = page.locator('.slots button').first()
  await expect(slot).toBeVisible()
  await slot.click()
  await page.getByLabel('Ваше имя').fill('Тестовый клиент')
  await page.getByLabel('Телефон', { exact: true }).fill(phone())
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Подтвердить запись' }).click()
  await expect(page.getByText('Подтверждена', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Скопировать личную ссылку' }).click()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toContain('#record=')
  const other = await browser.newPage()
  await other.goto(link)
  await expect(other.getByText('Подтверждена', { exact: true })).toBeVisible()
  other.on('dialog', (dialog) => dialog.accept())
  await other.getByRole('button', { name: 'Удалить мои контактные данные' }).click()
  await expect(other.getByText('Контактные данные удалены.')).toBeVisible()
  await other.close()
})

test('two simultaneous writes for overlapping services cannot both succeed', async ({ request, page, baseURL }) => {
  await page.goto('/b/demo')
  const [serviceId, secondId] = (await page.locator('[data-service]').evaluateAll((elements) =>
    elements.map((element) => (element as HTMLElement).dataset.service))) as string[]
  const headers = { origin: baseURL! }
  const slots = await request.post('/api/public/demo/slots', { headers, data: { serviceId, date: tomorrow() } })
  expect(slots.ok()).toBe(true)
  const second = await request.post('/api/public/demo/slots', { headers, data: { serviceId: secondId, date: tomorrow() } })
  expect(second.ok()).toBe(true)
  const result = await slots.json() as { slots: { startsAt: string }[] }
  const other = await second.json() as typeof result
  const startsAt = result.slots.find((slot) => other.slots.some((item) => slot.startsAt === item.startsAt))?.startsAt
  expect(startsAt).toBeTruthy()
  const winner = await Promise.all([serviceId, secondId].map((id) => request.post('/api/public/demo/booking', {
    headers, data: { serviceId: id, startsAt, name: 'Тестовый клиент', phone: phone(), consent: true },
  })))
  expect(winner.map((response) => response.status()).sort()).toEqual([200, 409])
})

test('owner can register, publish a service and cannot change another studio service', async ({ page, browser, baseURL }) => {
  const tenant = 'test-' + randomUUID().slice(0, 8)
  await page.goto('/login')
  await page.getByRole('button', { name: 'Создать студию' }).click()
  await page.getByLabel('Название студии').fill('Тестовая студия')
  await page.getByLabel('Адрес страницы').fill(tenant)
  await page.getByLabel('Электронная почта').fill(tenant + '@example.test')
  await page.getByLabel('Пароль').fill('test-password-123')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click()
  await expect(page.getByRole('heading', { name: 'Обзор' })).toBeVisible()
  await page.getByRole('link', { name: 'Каталог услуг' }).click()
  await page.getByLabel('Название услуги').fill('Пробная услуга')
  await page.getByLabel('Цена, ₽').fill('3000')
  await page.getByRole('button', { name: 'Добавить услугу' }).click()
  await expect(page.getByRole('status')).toHaveText('Изменения сохранены.')
  const customer = await browser.newPage()
  await customer.goto(baseURL + '/b/' + tenant)
  await expect(customer.getByRole('heading', { name: 'Пробная услуга' })).toBeVisible()
  await customer.goto(baseURL + '/b/demo')
  const foreign = await customer.locator('[data-service]').first().getAttribute('data-service')
  await page.locator('form').filter({ has: page.getByRole('button', { name: 'Удалить', exact: true }) }).evaluate((form, id) => {
    ;(form.querySelector('[name=id]') as HTMLInputElement).value = id!
  }, foreign)
  await page.getByRole('button', { name: 'Удалить', exact: true }).click()
  await customer.reload()
  await expect(customer.getByRole('heading', { name: 'Детейлинг-мойка' })).toBeVisible()
  await customer.close()
})

for (const [width, height] of [[375, 812], [390, 844]]) {
  test('mobile glass, scroll and reduced motion at ' + width + 'px', async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/b/demo')
    const hero = page.getByRole('link', { name: 'Записаться', exact: true })
    const before = await hero.boundingBox()
    expect(before).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('hero.png') })
    await page.evaluate(() => scrollTo(0, 120))
    const after = await hero.boundingBox()
    expect(Math.abs(before!.y - after!.y - 120)).toBeLessThan(3)
    expect(await hero.evaluate((element) => getComputedStyle(element).backdropFilter)).toContain('blur')
    expect(await page.locator('.hero-refraction .hero-scene').evaluate((element) => getComputedStyle(element).filter)).toContain('studio-ribbed-glass')
    expect(await page.locator('.before-reveal').count()).toBe(0)
    await page.getByRole('heading', { name: 'Моя запись' }).scrollIntoViewIfNeeded()
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const footer = await page.locator('.site-footer').boundingBox()
    const nav = await page.locator('.bottom-nav').boundingBox()
    expect(footer!.y + footer!.height).toBeLessThan(nav!.y)
    await page.screenshot({ path: testInfo.outputPath('end-of-page.png') })
  })
}

test('business information is visible with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(baseURL + '/b/demo')
  await expect(page.getByRole('heading', { name: 'Запись в студию' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Детейлинг-мойка' })).toBeVisible()
  await context.close()
})

test('an installed service worker serves the offline page without a connection', async ({ page, context }) => {
  await page.goto('/b/demo')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Нет подключения к интернету' })).toBeVisible()
})

test('assistant reserves an available slot and pre-fills the booking form', async ({ page }) => {
  await page.goto('/b/demo')
  await page.getByRole('button', { name: 'Ассистент', exact: true }).click()
  await page.getByRole('button', { name: 'Ближайшее время' }).click()
  const chat = page.getByRole('region', { name: 'Ассистент' })
  const choice = chat.locator('.chat-pair button').first()
  await expect(choice).toBeVisible()
  await choice.click()
  await expect(page.getByText('Время удерживается 5 минут.')).toBeVisible()
  await expect(page.locator('.slots button[aria-pressed=true]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Подтвердить запись' })).toBeEnabled()
})
