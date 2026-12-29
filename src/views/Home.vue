<template>
  <v-sheet class="attendance" :class="period" :theme="period === 'night' ? 'dark' : 'light'">
    <WeatherLayer :weather="previewWeather || currentWeather" />
    <div class="sky" :class="'sky-' + period">
      <FestivalLayer :festival="activeFestival" />
      <time :datetime="clock" @click="tapClock">{{ clock }}</time>
      <p>{{ dateLabel }}</p>
    </div>

    <section class="check-in" aria-labelledby="check-title">
      <div class="heading">
        <h1 id="check-title">打卡</h1>
        <span class="hours">06:00 – {{ late ? '24:00' : '23:30' }}</span>
      </div>
      <div v-if="shareState.student.isLogin" class="identity">
        <v-icon :icon="mdiCheckCircle" size="18" />
        <strong>已签到</strong>
        <span>{{ shareState.student.name }}</span>
        <span>{{ shareState.student.id }}</span>
        <span v-if="week">第 {{ week }} 周</span>
      </div>
      <div class="actions">
        <label class="field">
          <v-icon :icon="mdiCardAccountDetailsOutline" size="22" />
          <input v-model="inputId" ref="inputField" aria-label="学号" placeholder="请输入学号"
            inputmode="numeric" :disabled="inputIdDisabled" :aria-invalid="!!idError"
            :aria-describedby="idError ? 'id-error' : undefined" @input="idError = ''" />
        </label>
        <button :class="{ primary: !shareState.student.isLogin }"
          :disabled="signUpDisabled" @click="sign('signIn')">签到</button>
        <button :class="{ primary: shareState.student.isLogin }"
          :disabled="inputIdDisabled" @click="sign('signOut')">签退</button>
      </div>
      <p v-if="idError" id="id-error" role="alert">{{ idError }}</p>
      <v-dialog v-model="dialog.show" width="500">
        <AttendancePostcard :record="dialog.msg" :outgoing="dialog.outgoing"
          :loading="dialog.loading" :failed="!dialog.success" :preview-pokemon="previewPokemon"
          @highlight="celebratePartner" @close="dialog.show = false" />
      </v-dialog>
    </section>

    <section v-if="shareState.student.isLogin" class="roster">
      <div class="heading">
        <h2>教室成员 <span>{{ inRoomList.items.length }} 人</span></h2>
        <label class="field search">
          <v-icon :icon="mdiMagnify" size="19" />
          <input v-model="inRoomList.search" type="search" aria-label="搜索成员" placeholder="搜索成员" />
        </label>
      </div>
      <v-data-table no-data-text="暂无成员" no-results-text="未找到匹配的成员" items-per-page-text="每页人数" :headers="inRoomList.headers" :items="inRoomList.items" :search="inRoomList.search" :mobile="false" item-value="userId" :items-per-page="10">
        <template v-slot:[`item.userName`]="{ item }">
          <v-chip color="success">{{ item.userName }}</v-chip>
        </template>
        <template v-slot:[`item.actions`]="{item}">
          <button type="button" class="report-btn" @click.stop="handleReport(item)">举报</button>
        </template>
      </v-data-table>
      <v-dialog v-model="reportDialog.show" width="500">
        <v-card class="feedback campus" :class="period">
          <v-card-title class="feedback-title">确认举报</v-card-title>
          <v-card-text>
            <p class="mb-0 mt-5">
              学号：{{ reportDialog.msg.id }}
              <br />
              姓名：{{ reportDialog.msg.name }}
            </p>
          </v-card-text>
          <v-divider></v-divider>
          <v-card-actions>
            <v-spacer></v-spacer>
            <v-btn class="cancel-btn" variant="text" @click="reportDialog.show = false">取消</v-btn>
            <v-btn variant="text" @click="confirmReport">确认</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
    </section>
  </v-sheet>
</template>

<script setup>
import { computed, inject, onUnmounted, reactive, ref, onMounted } from 'vue'
import { mdiCardAccountDetailsOutline, mdiCheckCircle, mdiMagnify } from '@mdi/js'
import store from '@/store/store.js'
import http from '@/http'
import WeatherLayer from './WeatherLayer.vue'
import FestivalLayer from './FestivalLayer.vue'
import AttendancePostcard from './AttendancePostcard.vue'
import { claimCelebration, crossedWeeklyGoal } from './celebrations.js'

const shareState = store.state
const inputId = ref(shareState.student.id)
const inputField = ref()
function readWeek() {
  try {
    return localStorage.getItem('week')
  } catch {
    return null
  }
}
const week = ref(readWeek())
const idError = ref('')
const dialog = reactive({ show: false, outgoing: false, loading: false, success: false, msg: {} })
const reportDialog = reactive({ show: false, msg: {} })
const inRoomList = reactive({
  search: '',
  headers: [
    { title: '学号', align: 'center', sortable: false, key: 'userId' },
    { title: '姓名', align: 'center', sortable: false, key: 'userName', width: 100 },
    { title: '部门', align: 'center', key: 'userDept', width: 100 },
    { title: '地点', align: 'center', sortable: false, key: 'userLocation' },
    { title: '操作', align: 'center', sortable: false, key: 'actions' }
  ],
  items: []
})

const {
  now,
  clock,
  period,
  previewWeather,
  currentWeather,
  activeFestival,
  previewPokemon,
  togglePreview,
  fireConfetti
} = inject('campusClock')

function celebratePartner(kind) {
  if (claimCelebration(dialog.msg.id, 'partner')) fireConfetti(kind)
}

let taps = 0
let tapStart = 0
function tapClock() {
  const timestamp = performance.now()
  if (!taps || timestamp - tapStart > 2500) {
    tapStart = timestamp
    taps = 0
  }
  if (++taps === 5) {
    taps = 0
    togglePreview()
  }
}
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
const dateLabel = computed(() => dateFormat.format(now.value).replace('星期', '　星期'))
const late = computed(() => [5, 6].includes(now.value.getDay()))
const inputIdDisabled = computed(() => dialog.loading)
const signUpDisabled = computed(() => inputIdDisabled.value || shareState.student.isLogin)

let listRequest
async function getList() {
  listRequest?.abort()
  listRequest = new AbortController()
  try {
    const { data } = await http.get('/api/record/online', { signal: listRequest.signal })
    if (data.code !== 0) return alert(data.msg)
    inRoomList.items = data.data
    const me = inRoomList.items.find(item => String(item.userId) === shareState.student.id)
    if (me) store.setLogin({ id: String(me.userId), name: me.userName })
    else store.setLogOut()
  } catch (error) {
    if (error.code !== 'ERR_CANCELED') alert('获取在线名单失败，请稍后重试')
  }
}

function refreshRoster() {
  if (shareState.student.id) getList()
}
onMounted(() => {
  refreshRoster()
  window.addEventListener('focus', refreshRoster)
})
onUnmounted(() => {
  window.removeEventListener('focus', refreshRoster)
  listRequest?.abort()
})

async function sign(action) {
  const incoming = action === 'signIn'
  if (inputIdDisabled.value || (incoming && signUpDisabled.value)) return
  idError.value = !inputId.value
    ? '请输入学号'
    : /\s/.test(inputId.value)
      ? '学号不能包含空格'
      : !/^\d+$/.test(inputId.value)
        ? '学号必须为纯数字'
        : ''
  if (idError.value) {
    inputField.value?.focus()
    return
  }
  listRequest?.abort()
  const userId = inputId.value
  Object.assign(dialog, { show: true, outgoing: !incoming, loading: true, success: false, msg: {} })
  try {
    const path = '/api/user/' + action
    const { data } = await http.post(path, { userId }, { timeout: 5000 })
    if (data.code !== 0) {
      if (!incoming && data.code === -202) store.setLogOut()
      dialog.msg.err = data.msg
      return
    }
    const result = data.data
    dialog.success = true
    dialog.msg = { id: userId, name: result.userName, totalTime: result.totalTime }
    if (incoming) {
      dialog.msg.currentTime = new Date().toLocaleString('sv-SE')
      store.setLogin({ id: userId, name: result.userName })
      week.value = result.week
      try {
        localStorage.setItem('week', result.week)
      } catch {
        // Ignore storage errors in restricted browser contexts.
      }
    } else {
      dialog.msg.accumulatedTime = result.accumulatedTime
      const accumulated = Number(result.accumulatedTime)
      const milestones = []
      if (crossedWeeklyGoal(result.totalTime, accumulated) && claimCelebration(userId, 'weekly')) {
        milestones.push('本周已达成 18 小时目标！')
        fireConfetti('milestone')
      }
      if (Number.isFinite(accumulated) && accumulated >= 3) milestones.push('单次专注满 3 小时！')
      dialog.msg.milestones = milestones
      store.setLogOut()
    }
    if (inputField.value && shareState.student.isLogin) getList()
  } catch (error) {
    dialog.msg.err = error.code === 'ECONNABORTED'
      ? '超时错误'
      : error.response?.data?.msg || '无法连接签到服务，请稍后重试'
  } finally {
    dialog.loading = false
  }
}

function handleReport(item) {
  reportDialog.msg = { id: item.userId, name: item.userName }
  reportDialog.show = true
}

async function confirmReport() {
  reportDialog.show = false
  try {
    const { data } = await http.post('/api/user/complaint', {
      targetUserId: reportDialog.msg.id,
      operatorUserId: shareState.student.id
    })
    alert(data.code === 0 ? '举报成功' : data.msg)
    if (inputField.value) getList()
  } catch {
    alert('举报失败，请稍后重试')
  }
}
</script>

<style scoped>
.attendance {
  --scene-height: clamp(440px, 43vw, 78svh);
  position: relative;
  isolation: isolate;
  min-height: 100dvh;
  padding: 0 20px 64px;
  color: var(--ink);
  background: linear-gradient(var(--mist) 30svh, var(--base) 105svh);
}
.feedback.v-card {
  background: var(--base);
  color: var(--ink);
  border-radius: 20px;
  padding: 10px;
}
.feedback-title { color: var(--accent); font-weight: 600; }
.feedback .v-btn { color: var(--accent); border-radius: 999px; }
.feedback .cancel-btn { color: color-mix(in srgb, var(--ink) 68%, transparent); }
.attendance::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  z-index: -1;
  height: var(--scene-height);
  background: var(--landscape) center / cover no-repeat;
  mask-image: linear-gradient(to bottom, #fff 62%, transparent);
}
.sky {
  position: relative;
  height: clamp(306px, 40svh, 480px);
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 14px;
  padding-top: 40px;
}
.sky-night { text-shadow: 0 2px 12px #133b70; }
.attendance.night::before { background-image: linear-gradient(#1738661a, #17386655), var(--landscape); }
time {
  user-select: none;
  touch-action: manipulation;
  font: 500 clamp(84px, 8vw, 128px)/1 Georgia, 'Times New Roman', serif;
  letter-spacing: -.055em;
  padding-right: .055em;
  font-variant-numeric: tabular-nums;
}
.sky p {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 16px;
  letter-spacing: .08em;
}
.sky p::before, .sky p::after {
  content: '';
  width: 36px;
  height: 1px;
  background: currentColor;
  opacity: .4;
}
.check-in, .roster {
  width: min(100%, 800px);
  margin: auto;
  padding: 28px 32px 32px;
  background: rgb(var(--glass) / .73);
  backdrop-filter: blur(16px);
  border: 1px solid #ffffff55;
  border-radius: 24px;
  box-shadow: 0 12px 48px #1245680d;
}
.heading, .identity, .field {
  display: flex;
  align-items: center;
  gap: 10px;
}
h1, h2 { font-size: 22px; letter-spacing: .04em; }
.identity, h2 span { color: var(--accent); font-size: 14px; }
.hours { margin-left: auto; font-size: 15px; font-variant-numeric: tabular-nums; }
.identity { flex-wrap: wrap; overflow-wrap: anywhere; margin-top: 14px; }
.actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(2, 19%);
  gap: 12px;
  margin-top: 20px;
}
.field, .actions button {
  height: 54px;
  border-radius: 15px;
  border: 1px solid var(--edge);
}
.field {
  background: rgb(var(--glass) / .58);
  padding: 0 16px;
  min-width: 0;
  cursor: text;
}
.field .v-icon { color: var(--accent); }
input { width: 100%; min-width: 0; height: 100%; color: inherit; outline: none; font-size: 16px; }
input::placeholder { color: inherit; opacity: .68; }
.field:focus-within, .actions button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
#id-error { margin-top: 10px; color: rgb(var(--v-theme-error)); }
.actions button {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: .08em;
  color: var(--accent);
  border-color: currentColor;
}
.actions .primary { background: var(--accent); color: var(--on-accent); border-color: transparent; }
.actions button:enabled:hover { box-shadow: 0 4px 14px #12456826; filter: brightness(1.08); }
.actions button:enabled:active { transform: translateY(1px); }
.actions button:disabled, input:disabled { cursor: not-allowed; opacity: .5; }
.roster { margin-top: 24px; padding-bottom: 8px; background: rgb(var(--glass) / .51); }
.roster .heading { justify-content: space-between; flex-wrap: wrap; margin-bottom: 14px; }
h2 { font-size: 19px; }
h2 span { margin-left: 6px; font-weight: 500; }
.search { width: 210px; height: 40px; border-radius: 20px; }
.roster :deep(.v-table) { background: transparent; color: inherit; }
.roster :deep(.v-data-table-footer) { padding-inline: 0; }
.report-btn {
  padding: 5px 14px;
  border-radius: 999px;
  border: 1px solid var(--edge);
  background: rgb(var(--glass) / .56);
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color .18s ease, border-color .18s ease, color .18s ease;
}
.report-btn:hover {
  border-color: rgb(var(--v-theme-error));
  background: color-mix(in srgb, rgb(var(--v-theme-error)) 12%, transparent);
  color: rgb(var(--v-theme-error));
}
.report-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

@media (max-width: 740px) {
  .attendance { padding-inline: 16px; }
  .attendance { --scene-height: clamp(340px, 105vw, 60svh); }
  .sky { height: clamp(240px, 35svh, 340px); padding-top: 28px; gap: 10px; }
  time { font-size: clamp(62px, 18vw, 84px); }
  .sky p { font-size: 14px; }
  .check-in { padding: 22px 18px; }
  .heading { gap: 6px; flex-wrap: wrap; }
  h1, h2 { font-size: 18px; }
  .hours { font-size: 13px; }
  .actions { grid-template-columns: 1fr 1fr; margin-top: 16px; }
  .actions .field { grid-column: 1 / -1; }
  .actions button { height: 50px; }
  .roster { padding: 16px 8px 8px; margin-top: 18px; }
  .roster .heading { padding: 0 6px; }
  .search { flex: 1 1 140px; max-width: 100%; }
}
@media (max-height: 540px) {
  .sky { height: 180px; gap: 6px; padding-top: 32px; }
  time { font-size: 54px; }
}
</style>
