import { expect, test } from '@playwright/test'
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { DateTime } from 'luxon'

const tomorrow = () => DateTime.now().setZone('Europe/Moscow').plus({ days: 1 }).toISODate()!
const phone = () => '+7999' + String(randomInt(10_000_000)).padStart(7, '0')

function provision() {
  const tenant = 'test-' + randomUUID().slice(0,8)
  const email = tenant + '@example.test'
  const password = 'test-password-123'
  execFileSync(process.execPath,['scripts/provision-owner.mjs','--email',email,'--slug',tenant,'--name','Тестовая студия'],{input:password})
  return {tenant,email,password}
}

async function login(page: import('@playwright/test').Page,email: string,password: string) {
  await page.goto('/login')
  await page.getByLabel('Электронная почта').fill(email)
  await page.getByLabel('Пароль').fill(password)
  await page.getByRole('button',{name:'Войти',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Обзор'})).toBeVisible()
}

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

test('parallel writes respect the remaining studio capacity', async ({ request, page, baseURL }) => {
  await page.goto('/b/demo')
  const [serviceId, secondId] = (await page.locator('[data-service]').evaluateAll((elements) =>
    elements.map((element) => (element as HTMLElement).dataset.service))) as string[]
  const headers = { origin: baseURL! }
  const slots = await request.post('/api/public/demo/slots', { headers, data: { serviceId, date: DateTime.now().setZone('Europe/Moscow').plus({days:3}).toISODate()! } })
  expect(slots.ok()).toBe(true)
  const second = await request.post('/api/public/demo/slots', { headers, data: { serviceId: secondId, date: DateTime.now().setZone('Europe/Moscow').plus({days:3}).toISODate()! } })
  expect(second.ok()).toBe(true)
  const result = await slots.json() as { slots: { startsAt: string }[] }
  const other = await second.json() as typeof result
  const startsAt = result.slots.find((slot) => other.slots.some((item) => slot.startsAt === item.startsAt))?.startsAt
  expect(startsAt).toBeTruthy()
  const winner = await Promise.all([serviceId, secondId, serviceId].map((id) => request.post('/api/public/demo/booking', {
    headers, data: { serviceId: id, startsAt, name: 'Тестовый клиент', phone: phone(), consent: true },
  })))
  expect(winner.map((response) => response.status()).sort()).toEqual([200, 200, 409])
})

test('a provisioned owner can publish a service and cannot change another studio service', async ({ page, browser, baseURL }) => {
  const {tenant,email,password} = provision()
  await login(page,email,password)
  await page.getByRole('link', { name: 'Каталог услуг' }).click()
  await page.getByLabel('Название услуги').fill('Пробная услуга')
  await page.getByLabel('Цена, ₽').fill('3000')
  await page.getByRole('button', { name: 'Добавить услугу' }).click()
  await expect(page.getByRole('status')).toHaveText('Изменения сохранены.')
  const customer = await browser.newPage()
  await customer.goto(baseURL + '/b/' + tenant)
  await expect(customer.getByRole('heading', { name: 'Пробная услуга' })).toBeVisible()
  await page.locator('summary').filter({hasText:'Пробная услуга'}).click()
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

test('live studio writes a pending booking and the owner confirms it in PostgreSQL', async ({page,browser,baseURL}) => {
  const {tenant,email,password} = provision()
  await login(page,email,password)
  await page.getByRole('link',{name:'Каталог услуг'}).click()
  await page.getByLabel('Название услуги').fill('Мойка для проверки')
  await page.getByLabel('Цена, ₽').fill('2500')
  await page.getByRole('button',{name:'Добавить услугу'}).click()
  await expect(page.getByRole('status')).toHaveText('Изменения сохранены.')
  const customer = await browser.newPage()
  await customer.goto(baseURL + '/studio/' + tenant)
  await customer.getByRole('link',{name:'Выбрать · Мойка для проверки'}).click()
  const form = customer.locator('#booking')
  await form.getByRole('radio',{name:'Кроссовер'}).check()
  await form.getByRole('button',{name:'Продолжить'}).click()
  const day = form.locator('[data-date="' + tomorrow() + '"]')
  if (!await day.count()) await form.getByRole('button',{name:'Следующий месяц'}).click()
  await day.click()
  await form.locator('.p-time-slots button').first().click()
  await form.getByRole('button',{name:'Продолжить'}).click()
  await expect(form.locator('[aria-invalid=true]')).toHaveCount(0)
  await form.getByRole('textbox',{name:'Имя',exact:true}).fill('Проверочный клиент')
  await form.getByRole('textbox',{name:'Телефон',exact:true}).fill(phone())
  await form.getByRole('checkbox').check()
  await form.getByRole('button',{name:'Подтвердить запись'}).click()
  const card = customer.locator('.p-visit-banner')
  await expect(card).toContainText('В обработке')
  await page.goto('/owner?tab=bookings')
  await expect(page.getByText('На эту дату записей нет.')).toBeVisible()
  await page.getByRole('link',{name:'Следующий день'}).click()
  await expect(page.getByText('Проверочный клиент')).toBeVisible()
  await page.goto('/owner?tab=pending')
  await expect(page.getByRole('heading',{name:'Мойка для проверки'})).toBeVisible()
  await page.getByRole('button',{name:'Подтвердить запись'}).click()
  await expect(page.getByText('Нет записей, которые нужно подтвердить.')).toBeVisible()
  await customer.reload()
  await expect(card).toContainText('Ждём вас')
  await expect(card).toContainText(/3\s000/)
  await page.goto('/owner?tab=bookings&date=' + tomorrow())
  const visit = page.locator('.owner-day-visit')
  await expect(visit.getByText('Кроссовер',{exact:true})).toBeVisible()
  await visit.getByRole('button',{name:'Статус записи — Подтверждена'}).click()
  await page.getByRole('button',{name:'Завершена',exact:true}).click()
  await expect(visit.getByRole('button',{name:'Статус записи — Завершена'})).toBeVisible()
  await visit.getByRole('button',{name:'Удалить запись',exact:true}).click()
  await page.getByRole('dialog',{name:'Удалить запись?'}).getByRole('button',{name:'Удалить запись',exact:true}).click()
  await expect(page.getByText('На эту дату записей нет.')).toBeVisible()
  await customer.close()
})

test('login is closed to registration and reset links are single-use', async ({page,request,baseURL,browser}) => {
  const {email,password} = provision()
  await login(page,email,password)
  const anonymous = await browser.newPage()
  await anonymous.goto(baseURL + '/owner')
  await expect(anonymous).toHaveURL(/\/login$/)
  await expect(anonymous.getByText('Создать студию')).toHaveCount(0)
  await anonymous.getByRole('button',{name:'Забыли пароль?'}).click()
  await anonymous.getByLabel('Электронная почта').fill(email)
  await anonymous.getByRole('button',{name:'Отправить ссылку'}).click()
  await expect(anonymous.getByRole('status')).toContainText('отправим ссылку')
  const origin = baseURL!
  const register = await request.post('/api/auth',{headers:{origin},data:{action:'register',email,password}})
  expect(register.status()).toBe(400)

  const db = new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})})
  const token = randomBytes(32).toString('base64url')
  try {
    const owner = await db.owner.findUniqueOrThrow({where:{email}})
    await db.passwordReset.upsert({where:{ownerId:owner.id},create:{ownerId:owner.id,tokenHash:createHash('sha256').update(token).digest('hex'),
      expiresAt:new Date(Date.now() + 60_000)},update:{tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:new Date(Date.now() + 60_000)}})
  } finally {await db.$disconnect()}
  await anonymous.goto(baseURL + '/login/reset#' + token)
  await anonymous.getByLabel('Пароль',{exact:true}).fill('new-password-123')
  await anonymous.getByRole('button',{name:'Сохранить пароль'}).click()
  await expect(anonymous.getByRole('status')).toContainText('Пароль обновлён')
  const replay = await request.post('/api/auth',{headers:{origin},data:{action:'reset',token,password:'another-password-123'}})
  expect(replay.status()).toBe(400)
  await page.goto('/owner')
  await expect(page).toHaveURL(/\/login$/)
  await login(anonymous,email,'new-password-123')
  await anonymous.close()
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

test('two ceramic visits leave the third box open for other services', async ({request,baseURL}) => {
  const {tenant} = provision()
  const db = new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})})
  try {
    const business = await db.business.update({where:{slug:tenant},data:{boxCount:3}})
    const ceramic = await db.service.create({data:{businessId:business.id,name:'Керамика',durationMin:360,priceRub:18900,dailyLimit:2,fullDay:true}})
    const tint = await db.service.create({data:{businessId:business.id,name:'Тонировка',durationMin:60,priceRub:6500}})
    const date = tomorrow()
    const headers = {origin:baseURL!,'x-real-ip':'192.0.2.23'}
    const endpoint = '/api/public/' + tenant
    const response = await request.post(endpoint + '/slots',{headers,data:{serviceId:ceramic.id,date}})
    const {slots} = await response.json() as {slots:{startsAt:string}[]}
    expect(slots.length).toBeGreaterThan(0)
    const startsAt = slots[0].startsAt
    const book = (serviceId:string) => request.post(endpoint + '/booking',{headers,
      data:{serviceId,startsAt,name:'Клиент студии',phone:phone(),consent:true}})
    const result = await Promise.all([book(ceramic.id),book(ceramic.id),book(ceramic.id)])
    expect(result.map(item => item.status()).sort()).toEqual([200,200,409])
    const ceramicSlots = await request.post(endpoint + '/slots',{headers,data:{serviceId:ceramic.id,date}})
    expect((await ceramicSlots.json()).slots).toEqual([])
    expect((await book(tint.id)).status()).toBe(200)
    expect(await db.booking.findMany({where:{businessId:business.id},orderBy:{boxNumber:'asc'},select:{boxNumber:true}}))
      .toEqual([{boxNumber:1},{boxNumber:2},{boxNumber:3}])
  } finally { await db.$disconnect() }
})

for (const capacity of [2,3]) test('full-day ceramics and short visits respect ' + capacity + ' boxes', async ({request,baseURL}) => {
  const {tenant} = provision()
  const db = new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})})
  try {
    const business = await db.business.update({where:{slug:tenant},data:{boxCount:capacity}})
    const [set,ceramic,tint] = await Promise.all([
      db.service.create({data:{businessId:business.id,name:'Комплекс',durationMin:120,priceRub:6000}}),
      db.service.create({data:{businessId:business.id,name:'Керамика',durationMin:360,priceRub:18900,dailyLimit:2,fullDay:true}}),
      db.service.create({data:{businessId:business.id,name:'Тонировка',durationMin:120,priceRub:6500}}),
    ])
    const headers = {origin:baseURL!,'x-real-ip':'192.0.2.' + (22 + capacity)}
    const endpoint = '/api/public/' + tenant
    const date = tomorrow()
    const slots = (serviceId:string) => request.post(endpoint + '/slots',{headers,data:{serviceId,date}}).then(value => value.json())
    const book = (serviceId:string,startsAt:string) => request.post(endpoint + '/booking',{headers,
      data:{serviceId,startsAt,name:'Клиент студии',phone:phone(),consent:true}})

    const ceramicBefore = await slots(ceramic.id)
    expect(ceramicBefore.slots.length).toBeGreaterThan(4)
    const opening = ceramicBefore.slots[0].startsAt as string
    const closing = ceramicBefore.slots[0].endsAt as string
    const lateArrival = ceramicBefore.slots.at(-1).startsAt as string
    expect(lateArrival).toBe(DateTime.fromISO(closing).minus({minutes:30}).toUTC().toISO())
    const shortEnd = DateTime.fromISO(opening).plus({hours:2}).toUTC().toISO()!
    const weekend = DateTime.fromISO(date).weekday > 5
    expect(DateTime.fromISO(closing,{zone:'Europe/Moscow'}).toFormat('HH:mm')).toBe(weekend ? '18:00' : '19:00')

    expect((await book(set.id,opening)).status()).toBe(200)
    const holdResponse = await request.post(endpoint + '/hold',{headers,data:{serviceId:ceramic.id,startsAt:lateArrival}})
    expect(holdResponse.status()).toBe(200)
    const {access:hold} = await holdResponse.json()
    const ceramicResult = await request.post(endpoint + '/booking',{headers,
      data:{serviceId:ceramic.id,startsAt:lateArrival,hold,name:'Клиент студии',phone:phone(),consent:true}})
    expect(ceramicResult.status()).toBe(200)
    const receipt = await ceramicResult.json()
    expect(receipt.startsAt).toBe(lateArrival)
    const record = await request.post(endpoint + '/record',{headers,data:{access:receipt.access}})
    expect((await record.json()).startsAt).toBe(lateArrival)
    expect((await book(tint.id,opening)).status()).toBe(capacity === 3 ? 200 : 409)
    const after = await slots(tint.id)
    expect(after.unavailableSlots).toContainEqual(expect.objectContaining({startsAt:opening}))
    expect(after.slots).toContainEqual(expect.objectContaining({startsAt:shortEnd}))
    expect((await book(tint.id,opening)).status()).toBe(409)
    const visits = await db.booking.findMany({where:{businessId:business.id},orderBy:{boxNumber:'asc'}})
    const assignments = [[set.id,1,opening,null,shortEnd],[ceramic.id,2,lateArrival,opening,closing],[tint.id,3,opening,null,shortEnd]]
    expect(visits.map(item => [item.serviceId,item.boxNumber,item.startsAt.toISOString(),
      item.boxStartsAt?.toISOString() ?? null,item.endsAt.toISOString()])).toEqual(assignments.slice(0,capacity))
  } finally { await db.$disconnect() }
})
