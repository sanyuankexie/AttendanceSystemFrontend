<template>
  <v-container>
    <v-row>
      <v-col cols="12" v-if="allDisabled">
        <v-alert type="warning">现在不是上班时间</v-alert>
      </v-col>

      <v-col cols="12" v-if="shareState.student.isLogin">
        <v-alert type="success" density="compact" :icon="mdiCheckCircle">
          <h3>已签到</h3>
          <p class="mb-0">学号：{{ shareState.student.id }}</p>
          <p class="mb-0">姓名：{{ shareState.student.name }}</p>
          <p class="mb-0">周序：{{ week }}</p>
        </v-alert>
      </v-col>

      <v-col cols="12">
        <v-text-field :rules="idError" label="输入学号" ref="inputField" hide-details="auto" :disabled="inputIdDisabled" v-model="inputId"></v-text-field>
      </v-col>

      <v-col cols="12">
        <v-btn class="mr-3" :color="signUpDisabled ? undefined : 'primary'" rounded="pill" :disabled="signUpDisabled" @click.stop="sign('signIn')">签到
        </v-btn>
        <v-btn rounded="pill" variant="outlined" :disabled="inputIdDisabled" @click.stop="sign('signOut')">签退</v-btn>
        <v-dialog v-model="signUpDialog.show" width="500">
          <v-card color="primary" v-if="signUpDialog.loading">
            <v-card-text>
              Please stand by
              <v-progress-linear indeterminate color="white" class="mb-0"></v-progress-linear>
            </v-card-text>
          </v-card>
          <v-card v-else-if="signUpDialog.success">
            <v-card-title class="text-h5 bg-light-green">签到成功</v-card-title>
            <v-card-text>
              <p class="mt-5 mb-0">学号：{{ signUpDialog.msg.id }}</p>
              <p class="mb-0">姓名：{{ signUpDialog.msg.name }}</p>
              <p class="mb-0">签到开始时间：{{ signUpDialog.msg.currentTime }}</p>
              <p class="mb-0">本周签到总时长：{{ signUpDialog.msg.allTime }}</p>
            </v-card-text>
            <v-divider></v-divider>
            <v-card-actions>
              <v-spacer></v-spacer>
              <v-btn color="primary" variant="text" @click="signUpDialog.show = false">确认</v-btn>
            </v-card-actions>
          </v-card>
          <v-card v-else>
            <v-card-title class="text-h5 bg-red">签到失败</v-card-title>
            <v-card-text>
              <p class="mb-0 mt-5">{{ signUpDialog.msg.err }}</p>
            </v-card-text>
            <v-card-actions>
              <v-spacer></v-spacer>
              <v-btn color="primary" variant="text" @click="signUpDialog.show = false">确认</v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
        <v-dialog v-model="signOutDialog.show" width="500">
          <v-card color="primary" v-if="signOutDialog.loading">
            <v-card-text>
              Please stand by
              <v-progress-linear indeterminate color="white" class="mb-0"></v-progress-linear>
            </v-card-text>
          </v-card>
          <v-card v-else-if="signOutDialog.success">
            <v-card-title class="text-h5 bg-light-green">签退成功</v-card-title>
            <v-card-text>
              <p class="mt-5 mb-0">学号：{{ signOutDialog.msg.id }}</p>
              <p class="mb-0">姓名：{{ signOutDialog.msg.name }}</p>
              <p class="mb-0">本次签到时长：{{ signOutDialog.msg.accumulatedTime }}h</p>
              <p class="mb-0">签到总时长：{{ signOutDialog.msg.totalTime }}h</p>
            </v-card-text>
            <v-divider></v-divider>
            <v-card-actions>
              <v-spacer></v-spacer>
              <v-btn color="primary" variant="text" @click="signOutDialog.show = false">确认</v-btn>
            </v-card-actions>
          </v-card>
          <v-card v-else>
            <v-card-title class="text-h5 bg-red">签退失败</v-card-title>
            <v-card-text>
              <p class="mt-5 mb-0">{{ signOutDialog.msg.err }}</p>
            </v-card-text>
            <v-divider></v-divider>
            <v-card-actions>
              <v-spacer></v-spacer>
              <v-btn color="primary" variant="text" @click="signOutDialog.show = false">确认</v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
      </v-col>
    </v-row>

    <v-row v-if="shareState.student.isLogin">
      <v-col cols="12">
        <v-card>
          <v-card-title class="d-flex align-center flex-wrap">
            当前在教室的人数：{{ inRoomList.items.length }}
            <v-spacer></v-spacer>
            <v-text-field v-model="inRoomList.search" min-width="130" :append-icon="mdiMagnify" label="Search" single-line hide-details></v-text-field>
          </v-card-title>
          <v-data-table :headers="inRoomList.headers" :items="inRoomList.items" :search="inRoomList.search" :mobile="false" item-value="userId" :items-per-page="10">
            <template v-slot:[`item.userName`]="{ item }">
              <v-chip color="success">{{ item.userName }}</v-chip>
            </template>
            <template v-slot:[`item.actions`]="{item}">
              <v-btn size="small" @click.stop="handleReport(item)">举报</v-btn>
            </template>
          </v-data-table>
        </v-card>
        <v-dialog v-model="reportDialog.show" width="500">
          <v-card>
            <v-card-title class="text-h5 bg-light-green">确认举报</v-card-title>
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
              <v-btn color="grey" variant="text" @click="reportDialog.show = false">取消</v-btn>
              <v-btn color="primary" variant="text" @click="confirmReport">确认</v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { mdiCheckCircle, mdiMagnify } from '@mdi/js'
import store from '@/store/store.js'
import http from '@/http'

const shareState = store.state
const inputId = ref(shareState.student.id)
const inputField = ref()
const week = ref(localStorage.getItem('week'))
const idError = [
  val => !(val || '').includes(' ') || '不允许输入空格',
  val => !!val || '不能留空'
]
const signUpDialog = reactive({ show: false, loading: false, success: false, msg: {} })
const signOutDialog = reactive({ show: false, loading: false, success: false, msg: {} })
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

function checkTimeValid() {
  const now = new Date()
  const late = [5, 6].includes(now.getDay())
  return now.getHours() >= 6 && (late || now.getHours() < 23 || now.getMinutes() < 30)
}

const allDisabled = ref(!checkTimeValid())
const timer = setInterval(() => { allDisabled.value = !checkTimeValid() }, 1000)
const inputIdDisabled = computed(() => allDisabled.value || signUpDialog.loading || signOutDialog.loading)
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

watch(allDisabled, disabled => {
  if (!disabled && shareState.student.id) getList()
}, { immediate: true })
onUnmounted(() => {
  clearInterval(timer)
  listRequest?.abort()
})

async function sign(action) {
  const incoming = action === 'signIn'
  if ((await inputField.value.validate()).length || inputIdDisabled.value) return
  listRequest?.abort()
  const dialog = incoming ? signUpDialog : signOutDialog
  const userId = inputId.value
  Object.assign(dialog, { show: true, loading: true, success: false, msg: {} })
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
    dialog.msg = { id: userId, name: result.userName }
    if (incoming) {
      dialog.msg.currentTime = new Date().toLocaleString('sv-SE')
      dialog.msg.allTime = result.totalTime
      store.setLogin({ id: userId, name: result.userName })
      week.value = result.week
      localStorage.setItem('week', result.week)
    } else {
      dialog.msg.accumulatedTime = result.accumulatedTime
      dialog.msg.totalTime = result.totalTime
      store.setLogOut()
    }
    if (inputField.value && shareState.student.isLogin) getList()
  } catch (error) {
    dialog.msg.err = error.code === 'ECONNABORTED' ? '超时错误' : '无法连接签到服务，请稍后重试'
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
