import { test, expect } from '@playwright/test'

const student = { userId: 2023000001, userName: '小林', userDept: '软件部', userLocation: '5108' }
const other = { ...student, userId: 2023000002, userName: '小周' }
const id = String(student.userId)
const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)
const pokemonCatalog = {
  25: { name: '皮卡丘', genus: '鼠宝可梦', flavor: '双颊上有储存电力的囊袋。', habitat: 'forest', color: 'yellow' },
  54: { name: '可达鸭', genus: '鸭宝可梦', flavor: '总是被头痛困扰着。', habitat: 'waters-edge', color: 'yellow' },
  151: { name: '梦幻', genus: '新种宝可梦', flavor: '据说拥有所有宝可梦的基因。', habitat: 'rare', color: 'pink', isMythical: true },
  384: { name: '烈空坐', genus: '天空宝可梦', flavor: '在臭氧层中生活了数亿年。', habitat: 'rare', color: 'green', isLegendary: true }
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-05-11T12:00:00+08:00'))
  // 未声明的请求也不转发给开发代理，避免测试改动真实考勤。
  await page.route('**/api/**', route => route.abort())
  await page.route('https://api.open-meteo.com/**', route =>
    route.fulfill({ json: { current: { weather_code: 0 } } }))
  await page.route('https://pokeapi.co/api/v2/pokemon-species/**', route => {
    const speciesId = Number(route.request().url().split('/').filter(Boolean).pop())
    const entry = pokemonCatalog[speciesId] || {
      name: `测试宝可梦${speciesId}`,
      genus: '伙伴宝可梦',
      flavor: '今日也会陪你在实验室认真学习。'
    }
    return route.fulfill({
      json: {
        id: speciesId,
        is_legendary: Boolean(entry.isLegendary),
        is_mythical: Boolean(entry.isMythical),
        habitat: entry.habitat ? { name: entry.habitat } : null,
        color: entry.color ? { name: entry.color } : { name: 'green' },
        names: [{ language: { name: 'zh-hans' }, name: entry.name }],
        genera: [{ language: { name: 'zh-hans' }, genus: entry.genus }],
        flavor_text_entries: [{ language: { name: 'zh-hans' }, flavor_text: entry.flavor }]
      }
    })
  })
  await page.route('**/PokeAPI/sprites**', route =>
    route.fulfill({ status: 200, contentType: 'image/png', body: tinyPng }))
})

function mock(page, path, data) {
  return page.route('**/api/' + path, route => route.fulfill({ json: { code: 0, data } }))
}

async function visitAsStudent(page, path) {
  await page.addInitScript(value => localStorage.setItem('id', value), id)
  await page.goto('/#/' + path)
}

async function selectOption(page, label, option) {
  await page.locator('.v-select .v-field').filter({ hasText: label }).click()
  await page.getByRole('option', { name: option }).click()
}

test('手机签到、刷新、搜索、举报及签退', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await mock(page, 'user/signIn', { ...student, week: 10, totalTime: '3.50' })
  let online = [student, other]
  await page.route('**/api/record/online', route => route.fulfill({ json: { code: 0, data: online } }))
  await mock(page, 'user/complaint', null)
  await page.route('**/api/user/signOut', route => {
    online = []
    return route.fulfill({ json: { code: 0, data: { ...student, accumulatedTime: '1.25', totalTime: '4.75' } } })
  })
  await page.goto('/')
  const button = name => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await page.getByLabel('学号').fill(id)
  const signIn = page.waitForRequest('**/api/user/signIn')
  await button('签到').click()
  expect((await signIn).postDataJSON()).toEqual({ userId: id })
  await expect(dialog).toContainText('签到成功')
  await button('确认').click()
  const nameCell = page.getByRole('cell', { name: '小周', exact: true })
  await expect(nameCell).toBeVisible()
  await expect(nameCell.locator('.v-chip.text-success')).toHaveText('小周')
  await page.reload()
  await expect(button('签到')).toBeDisabled()
  await page.getByLabel('搜索成员').fill('小周')
  await button('举报').click()
  await expect(dialog).toContainText('小周')
  const report = page.waitForRequest('**/api/user/complaint')
  await dialog.getByRole('button', { name: /确认/ }).click()
  expect((await report).postDataJSON()).toEqual({ operatorUserId: id, targetUserId: other.userId })
  await button('签退').click()
  await expect(dialog).toContainText('签退成功')
  await expect(dialog).toContainText('1.25')
  await button('确认').click()
  await expect(button('签到')).toBeEnabled()
  await expect(page.getByLabel('学号')).toHaveValue(id)
})

test('本地时间不拦截打卡，显示后端返回的提示', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-05-11T23:30:00+08:00'))
  await page.route('**/api/user/signIn', route =>
    route.fulfill({ json: { code: -1, msg: '当前不在签到时段' } }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '打卡', exact: true })).toBeVisible()
  await expect(page.getByText(/^(可打卡|未开放)$/)).toHaveCount(0)
  await page.getByLabel('学号').fill(id)
  await expect(page.getByRole('button', { name: '签退', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '签到', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('当前不在签到时段')
})

test('排行榜以横向条形图展示全员、持久化筛选、详情浮层并兼容旧路由', async ({ page }) => {
  const depts = ['软件部', '硬件部', '多媒体部', '安全部']
  const freshmen = Array.from({ length: 12 }, (_, i) => ({
    userId: student.userId + i,
    userName: i === 0 ? student.userName : '新人' + (i + 1),
    userDept: depts[i % depts.length],
    userLocation: '510' + (i % 4 + 5),
    totalTime: (22 - i * 1.4).toFixed(2),
    week: 10,
    senior: false
  }))
  const seniors = [
    { userId: 2021000001, userName: '小周', userDept: '硬件部', userLocation: '5201', totalTime: '26.50', week: 10, senior: true },
    { userId: 2021000002, userName: '老林', userDept: '软件部', userLocation: '5108', totalTime: '18.00', week: 10, senior: true }
  ]
  await mock(page, 'record/rank', [...freshmen, ...seniors])
  await visitAsStudent(page, 'rank')

  const rows = page.getByTestId('rank-row')
  await expect(rows).toHaveCount(12)
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByTestId('rank-self-summary')).toContainText('第 1 名')
  await expect(page.getByTestId('rank-self-summary')).toContainText('22.00 h')

  const tooltip = page.getByTestId('rank-tooltip')
  await rows.first().hover()
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText('第 1 名')
  await expect(tooltip).toContainText(student.userName)
  await expect(tooltip).toContainText(String(student.userId))
  await expect(tooltip).toContainText('软件部')
  await expect(tooltip).toContainText('5105')
  await expect(tooltip).toContainText('22.00 h')
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)

  await rows.nth(1).focus()
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText('第 2 名')
  await expect(tooltip).toContainText('新人2')
  await expect(tooltip).toContainText('硬件部')
  await expect(tooltip).toContainText('5106')
  await expect(tooltip).toContainText('20.60 h')
  await page.keyboard.press('Escape')

  const scopeGroup = page.getByRole('group', { name: '成员筛选' })
  const deptGroup = page.getByRole('group', { name: '部门筛选' })

  await scopeGroup.getByRole('button', { name: '全部', exact: true }).click()
  await expect(rows).toHaveCount(14)
  await expect(rows.first()).toContainText('小周')
  await expect(rows.first()).not.toContainText('老人')
  await expect(rows.first()).not.toContainText('新人')

  await rows.first().hover()
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText('老人')
  await page.keyboard.press('Escape')

  await scopeGroup.getByRole('button', { name: '老人', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('小周')

  await deptGroup.getByRole('button', { name: '硬件部', exact: true }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('小周')

  await page.reload()
  await expect(scopeGroup.getByRole('button', { name: '老人', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(deptGroup.getByRole('button', { name: '硬件部', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('小周')

  const topNav = page.getByRole('navigation', { name: '主导航' })
  await expect(topNav).toBeVisible()
  await expect(page.getByRole('button', { name: '打开菜单' })).toBeHidden()
  await expect(topNav.getByRole('link', { name: '排行榜', exact: true })).toBeVisible()
  await expect(topNav.getByRole('link', { name: '新人', exact: true })).toHaveCount(0)
  await expect(topNav.getByRole('link', { name: '老人', exact: true })).toHaveCount(0)
  await expect(page.getByText(/Theme Dark|Theme Light/)).toHaveCount(0)
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--light/)
  await page.clock.setFixedTime(new Date('2026-05-11T19:00:00+08:00'))
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)
  await expect(page.locator('html')).toHaveAttribute('data-period', 'night')

  await topNav.getByRole('link', { name: '关于', exact: true }).click()
  await expect(page).toHaveURL(/#\/about$/)
  await expect(page.getByRole('link', { name: /Open-Meteo/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /PokéAPI/ })).toBeVisible()
  await expect(page.getByTestId('app-version')).toContainText(/^VERSION v\d+\.\d+\.\d+/)

  await page.goto('/#/old-man-rank')
  await expect(page).toHaveURL(/#\/rank$/)
  await expect(rows).toHaveCount(1)
})

test('未分组成员保留在全榜，不混入新人或老人分榜', async ({ page }) => {
  await mock(page, 'record/rank', [
    { ...student, totalTime: '3.00', senior: false },
    { ...other, totalTime: '5.00', userName: '未归类成员' }
  ])
  await visitAsStudent(page, 'rank')
  const rows = page.getByTestId('rank-row')
  const group = page.getByRole('group', { name: '成员筛选' })
  await expect(rows).toHaveCount(1)
  await group.getByRole('button', { name: '老人', exact: true }).click()
  await expect(rows).toHaveCount(0)
  await group.getByRole('button', { name: '全部', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await rows.first().hover()
  await expect(page.getByTestId('rank-tooltip')).toContainText('未分组')
})

test('排行榜在新接口 404 时平滑降级到旧接口', async ({ page }) => {
  await page.route('**/api/record/rank', route => route.fulfill({ status: 404, json: { code: 404, msg: 'Not Found' } }))
  await page.route('**/api/record/topFive*', route => {
    const isOldMan = new URL(route.request().url()).searchParams.get('old-man') === 'true'
    const data = isOldMan
      ? [{ ...other, userDept: '硬件部', userLocation: '5201', totalTime: '15.50' }]
      : [{ ...student, totalTime: '11.25' }]
    return route.fulfill({ json: { code: 0, data } })
  })
  await visitAsStudent(page, 'rank')
  const rows = page.getByTestId('rank-row')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(student.userName)

  const scopeGroup = page.getByRole('group', { name: '成员筛选' })
  await scopeGroup.getByRole('button', { name: '老人', exact: true }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('小周')

  await scopeGroup.getByRole('button', { name: '全部', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('小周')
})

test('按学期查询记录，提交关联记录和证明图片的申诉', async ({ page }) => {
  const term = '2025_2026_1'
  const record = { ...student, id: 'record-1', accumulatedTime: '0.00', status: '被迫下线', canAppeal: true }
  const previous = '2024_2025_2'
  await mock(page, 'record/term/' + id, [term, previous])
  await mock(page, 'record/' + id + '/' + previous, [{ ...record, canAppeal: false }])
  await mock(page, 'record/' + id, [])
  await mock(page, 'record/' + id + '/' + term, [record])
  await mock(page, 'appeal/uploadImage', ['proof.png'])
  await mock(page, 'appeal/uploadAppeal', 'appeal-123')
  await visitAsStudent(page, 'record')
  await selectOption(page, '学期', '2024-2025下学期')
  await expect(page.locator('tbody')).toContainText('被迫下线')
  await expect(page.getByRole('button', { name: '申诉' })).toHaveCount(0)
  await selectOption(page, '学期', '2025-2026上学期')
  await page.getByRole('button', { name: '申诉' }).click()
  await expect(page).toHaveURL(/#\/appeal\/record-1$/)
  await page.getByLabel('学号').fill(id)
  await page.getByLabel('姓名').fill(student.userName)
  await page.getByLabel('邮箱').fill('student@example.org')
  await selectOption(page, '部门', student.userDept)
  await selectOption(page, '方向', 'App开发')
  await selectOption(page, '教室', student.userLocation)
  await page.getByLabel('补加时长').fill('1.25')
  await page.getByLabel('补加详细原因').fill('签到期间被误报')
  await page.locator('input[type=file]').setInputFiles('public/logo.jpg')
  await expect(page.locator('.preview-card')).toBeVisible()
  const submit = page.getByRole('button', { name: '提交申诉' })
  await page.route('**/api/appeal/uploadImage', route =>
    route.fulfill({ json: { code: -1, msg: '证明上传失败' } }), { times: 1 })
  await submit.click()
  await expect(page.getByRole('dialog')).toContainText('证明上传失败')
  await page.getByRole('button', { name: '确认' }).click()
  const upload = page.waitForRequest('**/api/appeal/uploadImage')
  const appeal = page.waitForRequest('**/api/appeal/uploadAppeal')
  await submit.click()
  expect((await upload).postDataBuffer().toString()).toContain('name="images"; filename="logo.jpg"')
  expect((await appeal).postDataJSON()).toMatchObject({
    signRecordId: record.id,
    requireAddTime: '1.25',
    appealImageUrls: ['proof.png'],
    appealUser: { name: student.userName, dept: student.userDept, location: student.userLocation }
  })
  await expect(page.getByRole('dialog')).toContainText('appeal-123')
})

test('签到请求中断后可以重试，业务错误不会被当作签到成功', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('学号').fill(id)
  const sign = page.getByRole('button', { name: '签到', exact: true })
  await page.route('**/api/user/signIn', route => route.abort(), { times: 1 })
  await sign.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('签到失败')
  await expect(dialog).toContainText('无法连接签到服务')
  await dialog.getByRole('button', { name: '确认' }).click()
  await page.route('**/api/user/signIn', route =>
    route.fulfill({ json: { code: -203, msg: '学号不存在' } }))
  await sign.click()
  await expect(dialog).toContainText('学号不存在')
  await dialog.getByRole('button', { name: '确认' }).click()
  await expect(page.getByLabel('学号')).toHaveValue(id)
  await expect(sign).toBeEnabled()
})

test('打卡页随本地时间切换水彩背景，学号输入不受时段限制', async ({ page }) => {
  await page.goto('/')
  for (const [time, period] of [
    ['04:59', 'night'], ['05:00', 'dawn'], ['06:00', 'dawn'],
    ['10:00', 'noon'], ['17:00', 'sunset'], ['19:00', 'night'],
    ['23:30', 'night']
  ]) {
    await page.clock.setFixedTime(new Date('2026-05-11T' + time + ':00+08:00'))
    await expect(page.locator('time')).toHaveText(time)
    await expect(page.locator('.sky')).toHaveClass('sky sky-' + period)
    await expect(page.getByLabel('学号')).toBeEnabled()
  }
})

test('深色偏好下白天仍显示浅色打卡页，学号错误可就地修正', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('themeDark', 'true'))
  await page.goto('/')
  await expect(page.locator('.attendance')).toHaveClass(/v-theme--light/)
  const input = page.getByLabel('学号')
  const sign = page.getByRole('button', { name: '签到', exact: true })
  await sign.click()
  await expect(input).toBeFocused()
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await input.fill('20 23')
  await sign.click()
  await expect(page.getByRole('alert')).toContainText('空格')
  await input.fill(id)
  await expect(input).toHaveAttribute('aria-invalid', 'false')
  await page.clock.setFixedTime(new Date('2026-05-11T19:00:00+08:00'))
  await expect(page.locator('.attendance')).toHaveClass(/v-theme--dark/)
  await expect(input).toHaveValue(id)
})

test('花江天气与调试预览互不干扰，模拟时间不改变真实考勤', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', route =>
    route.fulfill({ json: { current: { weather_code: 61 } } }))
  await page.goto('/')
  await expect(page.locator('.weather.rain')).toBeVisible()
  const panel = page.getByRole('complementary', { name: '画面调试' })
  await expect(panel).toBeHidden()
  await page.locator('time').click({ clickCount: 5 })
  await panel.getByLabel('预览时间').fill('03:15')
  await panel.getByLabel('天气效果').selectOption('snow')
  await expect(page.locator('time')).toHaveText('03:15')
  await expect(page.locator('.weather.snow')).toBeVisible()
  await expect(page.getByLabel('学号')).toBeEnabled()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '预览中 · 调试' }).click()
  await panel.getByText('恢复实时画面').click()
  await expect(page.locator('time')).toHaveText('12:00')
  await expect(page.locator('.weather.rain')).toBeVisible()
})

test('天气请求失败时仍能打卡和手动预览', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', route => route.abort())
  await page.goto('/')
  await page.keyboard.press('Alt+Shift+D')
  await expect(page.getByText(/天气暂不可用/)).toBeVisible()
  await expect(page.getByLabel('学号')).toBeEnabled()
  await page.getByLabel('天气效果').selectOption('fog')
  await expect(page.locator('.weather.fog')).toBeVisible()
})

test('签到展示每日同行宝可梦，同日稳定且图鉴失败时优雅降级', async ({ page }) => {
  await mock(page, 'user/signIn', { ...student, week: 10, totalTime: '3.50' })
  await mock(page, 'user/signOut', { ...student, accumulatedTime: '1.00', totalTime: '4.50' })
  await mock(page, 'record/online', [])
  await page.goto('/')
  const signInBtn = page.getByRole('button', { name: '签到', exact: true })
  const signOutBtn = page.getByRole('button', { name: '签退', exact: true })
  const dialog = page.getByRole('dialog')
  const card = dialog.getByTestId('pokemon-card')

  await page.getByLabel('学号').fill(id)
  await signInBtn.click()
  await expect(dialog).toContainText('签到成功')
  await expect(card).toBeVisible()
  await expect(card.locator('.pokemon-name')).not.toHaveText('神秘伙伴')
  await expect(card.locator('.dex-number')).toHaveText(/^#\d{4}$/)
  const firstName = await card.locator('.pokemon-name').textContent()
  const firstDex = await card.locator('.dex-number').textContent()
  await dialog.getByRole('button', { name: '确认' }).click()

  await signOutBtn.click()
  await expect(dialog).toContainText('签退成功')
  await dialog.getByRole('button', { name: '确认' }).click()

  await signInBtn.click()
  await expect(card.locator('.pokemon-name')).toHaveText(firstName)
  await expect(card.locator('.dex-number')).toHaveText(firstDex)
  await dialog.getByRole('button', { name: '确认' }).click()

  await signOutBtn.click()
  await expect(dialog).toContainText('签退成功')
  await dialog.getByRole('button', { name: '确认' }).click()

  await page.evaluate(() => localStorage.clear())
  await page.route('https://pokeapi.co/api/v2/pokemon-species/**', route => route.abort())
  await signInBtn.click()
  await expect(dialog).toContainText('签到成功')
  await expect(card).toBeVisible()
  await expect(card.locator('.pokemon-name')).toHaveText('神秘伙伴')
  await expect(card.locator('.dex-number')).toHaveText(firstDex)
  await expect(card).toContainText('今日同行伙伴已就位')
})

test('调试面板可预览闪光宝可梦并试放礼花炮', async ({ page }) => {
  await mock(page, 'user/signIn', { ...student, week: 10, totalTime: '3.50' })
  await mock(page, 'record/online', [student])
  await page.goto('/')
  const confetti = page.getByTestId('confetti-canvas')
  await expect(confetti).toHaveAttribute('data-burst-count', '0')

  await page.keyboard.press('Alt+Shift+D')
  const panel = page.getByRole('complementary', { name: '画面调试' })
  await panel.getByLabel('宝可梦预览').selectOption('shiny')

  await page.getByLabel('学号').fill(id)
  await page.getByRole('button', { name: '签到', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const card = dialog.getByTestId('pokemon-card')
  await expect(card).toHaveAttribute('data-shiny', 'true')
  await expect(card).toHaveAttribute('data-habitat', 'astral')
  await expect(card).toContainText('今日在星海遇见')
  await expect(card).toContainText('✦')
  await expect(card).toContainText('闪光')
  await expect(card).toContainText('烈空坐')
  await expect(confetti).toHaveAttribute('data-last-kind', 'shiny')
  await expect(confetti).toHaveAttribute('data-burst-count', '1')
  await dialog.getByRole('button', { name: '确认' }).click()

  await panel.getByRole('button', { name: '试放礼花炮' }).click()
  await expect(confetti).toHaveAttribute('data-last-kind', 'milestone')
  await expect(confetti).toHaveAttribute('data-burst-count', '2')
})

test('仅首次跨过周目标放礼花，单次专注只显示文字', async ({ page }) => {
  let responseData = { ...student, accumulatedTime: '1.25', totalTime: '4.75' }
  await page.route('**/api/user/signOut', route =>
    route.fulfill({ json: { code: 0, data: responseData } }))
  await page.goto('/')
  await page.getByLabel('学号').fill(id)
  const signOutBtn = page.getByRole('button', { name: '签退', exact: true })
  const dialog = page.getByRole('dialog')
  const confetti = page.getByTestId('confetti-canvas')

  await signOutBtn.click()
  await expect(dialog).toContainText('签退成功')
  await expect(dialog.getByTestId('pokemon-card')).toBeVisible()
  await expect(dialog).toContainText('本次签到时长')
  await expect(dialog).toContainText('4.75 h')
  await expect(dialog.getByRole('button', { name: '确认' })).toHaveCSS('height', '44px')
  await expect(dialog.getByTestId('milestone-banner')).toHaveCount(0)
  await expect(confetti).toHaveAttribute('data-burst-count', '0')
  await dialog.getByRole('button', { name: '确认' }).click()

  responseData = { ...student, accumulatedTime: '1.50', totalTime: '18.25' }
  await signOutBtn.click()
  await expect(dialog.getByTestId('milestone-banner')).toBeVisible()
  await expect(dialog.getByTestId('milestone-banner')).toContainText('18 小时')
  await expect(confetti).toHaveAttribute('data-last-kind', 'milestone')
  await expect(confetti).toHaveAttribute('data-burst-count', '1')
  await dialog.getByRole('button', { name: '确认' }).click()

  // A repeated response must not replay the weekly celebration.
  await signOutBtn.click()
  await expect(dialog).toContainText('签退成功')
  await expect(dialog.getByTestId('milestone-banner')).toHaveCount(0)
  await expect(confetti).toHaveAttribute('data-burst-count', '1')
  await dialog.getByRole('button', { name: '确认' }).click()

  responseData = { ...student, accumulatedTime: '3.25', totalTime: '21.50' }
  await signOutBtn.click()
  await expect(dialog.getByTestId('milestone-banner')).toBeVisible()
  await expect(dialog.getByTestId('milestone-banner')).toContainText('3 小时')
  await expect(confetti).toHaveAttribute('data-last-kind', 'milestone')
  await expect(confetti).toHaveAttribute('data-burst-count', '1')
  await dialog.getByRole('button', { name: '确认' }).click()
})

test('节日装饰按日期自动显现，并可跨内页预览及清除', async ({ page }) => {
  await mock(page, 'record/rank', [{ ...student, totalTime: '10.00', senior: false }])
  await mock(page, 'record/online', [student])
  await page.addInitScript(value => localStorage.setItem('id', value), id)
  await page.goto('/')
  const layer = page.locator('.festival-layer')
  await expect(layer).toHaveCount(0)

  for (const [dateStr, expected] of [
    ['2026-12-25T12:00:00+08:00', 'christmas'],
    ['2026-01-01T12:00:00+08:00', 'newyear'],
    ['2026-02-17T12:00:00+08:00', 'spring']
  ]) {
    await page.clock.setFixedTime(new Date(dateStr))
    await expect(layer).toHaveAttribute('data-festival', expected)
  }

  await page.clock.setFixedTime(new Date('2026-05-11T12:00:00+08:00'))
  await expect(layer).toHaveCount(0)

  await page.keyboard.press('Alt+Shift+D')
  const panel = page.getByRole('complementary', { name: '画面调试' })
  await panel.getByLabel('预览时间').fill('21:00')
  await panel.getByLabel('节日装饰').selectOption('spring')
  await expect(layer).toHaveAttribute('data-festival', 'spring')
  await page.keyboard.press('Escape')

  const topNav = page.getByRole('navigation', { name: '主导航' })
  await topNav.getByRole('link', { name: '排行榜' }).click()
  await expect(page).toHaveURL(/#\/rank$/)
  await expect(layer).toHaveAttribute('data-festival', 'spring')
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)
  await page.getByRole('button', { name: '预览中 · 调试' }).click()
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: '恢复实时画面' }).click()
  await expect(layer).toHaveCount(0)
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--light/)
})

test('手机预览伙伴回执无需提交考勤，节日装饰留在时钟区域', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  const submissions = []
  page.on('request', request => {
    if (request.method() === 'POST') submissions.push(request.url())
  })
  await page.goto('/')
  await page.keyboard.press('Alt+Shift+D')
  await page.getByLabel('节日装饰').selectOption('spring')
  await expect(page.locator('.sky .festival-layer')).toContainText('新春大吉')
  await page.getByLabel('宝可梦预览').selectOption('shiny')
  await page.getByRole('button', { name: '预览伙伴卡片' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('签到预览')
  await expect(dialog).toContainText('烈空坐')
  await expect(dialog.getByRole('button', { name: '关闭预览' })).toBeInViewport()
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(submissions).toEqual([])
})
