<template>
  <section class="campus-panel">
    <h1>签到记录</h1>
    <p>时长低于 0.05 小时的记录不显示。</p>
    <v-select v-model="term" class="term" :items="terms" :disabled="loading" @update:model-value="loadRecords"
      item-title="label" item-value="value" label="学期" variant="outlined" density="compact" hide-details />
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
              <button
                v-if="item.canAppeal ?? (!term && item.status === '被迫下线')"
                type="button"
                class="appeal-btn"
                @click="router.push({ name: 'Appeal', params: { id: item.id } })"
              >
                申诉
              </button>
            </td>
          </tr>
        </tbody>
      </template>
    </v-table>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import http from '@/http'
import store from '@/store/store'

function readStoredId() {
  try {
    return localStorage.getItem('id')
  } catch {
    return null
  }
}

const router = useRouter()
const userId = store.state.student.id || readStoredId()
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
.term { max-width: 300px; margin: 20px 0; }
.appeal-btn {
  padding: 5px 14px;
  border-radius: 999px;
  border: 1px solid var(--accent);
  background: transparent;
  color: var(--accent);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color .18s ease, color .18s ease;
}
.appeal-btn:hover {
  background: var(--accent);
  color: var(--on-accent);
}
.appeal-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
