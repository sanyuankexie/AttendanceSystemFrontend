import { test, expect } from '@playwright/test'

const student = { userId: 2023000001, userName: '小林', userDept: '软件部', userLocation: '5108' }
const other = { ...student, userId: 2023000002, userName: '小周' }
const id = String(student.userId)

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-05-11T12:00:00+08:00'))
  // 未声明的请求也不转发给开发代理，避免测试改动真实考勤。
  await page.route('**/api/**', route => route.abort())
  await page.route('https://api.open-meteo.com/**', route =>
    route.fulfill({ json: { current: { weather_code: 0 } } }))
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

test('排行榜随时间切换主题，菜单可切换新人和老人榜', async ({ page }) => {
  await mock(page, 'record/topFive', Array.from({ length: 6 }, (_, i) => ({
    ...student, userId: student.userId + i, userName: '新人' + (i + 1), totalTime: String(10 - i)
  })))
  await mock(page, 'record/topFive?old-man=true', [{ ...other, totalTime: '15.50' }])
  await visitAsStudent(page, 'rank')
  const table = page.getByRole('table')
  await expect(table).toContainText('新人6')
  await expect(page.locator('#main canvas').first()).toBeVisible()
  const menu = page.getByRole('button', { name: '打开菜单' })
  await menu.click()
  await expect(page.getByText(/Theme Dark|Theme Light/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Open-Meteo/ })).toBeVisible()
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--light/)
  await page.clock.setFixedTime(new Date('2026-05-11T19:00:00+08:00'))
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)
  await page.getByRole('link', { name: '老人' }).click()
  await expect(table).toContainText('小周')
  await expect(table).not.toContainText('新人6')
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
