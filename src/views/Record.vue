<template>
  <div>
    <v-card max-width="1024" class="mx-auto">
      <v-container fluid>
        <v-card-title>截至今日，宁的所有的签到记录</v-card-title>
        <v-card-subtitle>为了简约，时长低于0.05不展示</v-card-subtitle>
        <v-row align="center" class="term">
          <v-col class="d-flex">
            <v-select v-model="term" :items="terms" :disabled="loading" @update:model-value="loadRecords" item-title="label" item-value="value" label="学期"></v-select>
          </v-col>
        </v-row>
        <v-table fixed-header>
          <template #default>
            <thead>
              <tr>
                <th>学号</th>
                <th>姓名</th>
                <th>部门</th>
                <th>地点</th>
                <th>开始时间</th>
                <th>结束时间</th>
                <th>累计</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in tableData" :key="item.id">
                <td>{{item.userId}}</td>
                <td>{{item.userName}}</td>
                <td>{{item.userDept}}</td>
                <td>{{item.userLocation}}</td>
                <td>{{item.start}}</td>
                <td>{{item.end}}</td>
                <td>{{item.accumulatedTime}}</td>
                <td>{{item.status}}</td>
                <td>
                  <v-btn v-if="item.canAppeal ?? (!term && item.status === '被迫下线')" size="small" @click="router.push({ name: 'Appeal', params: { id: item.id } })">申诉</v-btn>
                </td>
              </tr>
            </tbody>
          </template>
        </v-table>
      </v-container>
    </v-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import http from '@/http'
import store from '@/store/store'

const router = useRouter()
const userId = store.state.student.id || localStorage.getItem('id')
const tableData = ref([])
const term = ref('')
const terms = ref([{ label: '当前学期', value: '' }])
const loading = ref(false)

async function loadTerms() {
  try {
    const { data } = await http.get('/api/record/term/' + encodeURIComponent(userId))
    if (data.code !== 0) return alert(data.msg)
    for (const value of data.data) {
      const [start, end, half] = value.split('_')
      terms.value.push({ label: start + '-' + end + (half === '1' ? '上学期' : '下学期'), value })
    }
  } catch (error) {
    alert(error.message)
  }
}

async function loadRecords(value) {
  loading.value = true
  tableData.value = []
  try {
    const suffix = value ? '/' + encodeURIComponent(value) : ''
    const { data } = await http.get('/api/record/' + encodeURIComponent(userId) + suffix)
    if (data.code !== 0) return alert(data.msg)
    // 被迫下线的记录可能没有累计时长，仍需保留申诉入口。
    tableData.value = data.data.filter(row => row.status === '被迫下线' || Number(row.accumulatedTime) > 0.05)
  } catch (error) {
    alert(error.message)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (!userId) {
    alert('宁还没有签到')
    router.replace('/')
    return
  }
  loadTerms()
  loadRecords()
})
</script>

<style scoped>
th,
td {
  white-space: nowrap;
}
.term {
  margin-left: 5px;
  width: 300px;
  height: 87px;
  margin-top: -20px;
}
</style>
