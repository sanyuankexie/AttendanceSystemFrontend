import { test, expect } from '@playwright/test'

const student = { userId: 2023000001, userName: '小林', userDept: '软件部', userLocation: '5108' }
const other = { ...student, userId: 2023000002, userName: '小周' }
const id = String(student.userId)

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-05-11T12:00:00+08:00'))
  // 未声明的请求也不转发给开发代理，避免测试改动真实考勤。
  await page.route('**/api/**', route => route.abort())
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
  await page.getByLabel('Search').fill('小周')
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

test('周一 23:30 停止签到，周五同一时间仍开放', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-05-11T23:30:00+08:00'))
  await page.goto('/')
  await expect(page.getByLabel('学号')).toBeDisabled()
  await page.clock.setFixedTime(new Date('2026-05-15T23:30:00+08:00'))
  await expect(page.getByLabel('学号')).toBeEnabled()
})

test('切换深色主题后刷新仍保留，菜单可以切换两组排名', async ({ page }) => {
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
  await page.getByText('Theme Dark').click()
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)
  await page.reload()
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)
  await expect(table).toContainText('新人6')
  await menu.click()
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
