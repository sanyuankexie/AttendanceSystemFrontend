<template>
  <section class="campus-panel">
    <h1>{{ senior ? '老人' : '新人' }}签到时长排行</h1>
    <div id="main" ref="chartElement"></div>
    <v-data-table :headers="headers" :items="items" item-value="userId" hide-default-footer :mobile="false" />
  </section>
</template>

<script setup>
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, ToolboxComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import http from '@/http'

echarts.use([BarChart, GridComponent, TooltipComponent, ToolboxComponent, CanvasRenderer])

const props = defineProps({ senior: Boolean })
const chartElement = ref(null)
const items = ref([])
const headers = [
  { title: '学号', key: 'userId' },
  { title: '姓名', key: 'userName', width: 100 },
  { title: '部门', key: 'userDept', width: 100 },
  { title: '地点', key: 'userLocation' },
  { title: '总时长', key: 'totalTime' },
  { title: '排名', key: 'index' }
].map(header => ({ ...header, align: 'center', sortable: false }))

const { period } = inject('campusClock')
let chart

function styleChart() {
  const style = getComputedStyle(chartElement.value)
  const ink = style.color
  const accent = style.getPropertyValue('--accent').trim()
  const axisLabel = { fontSize: 12, color: ink }
  chart.setOption({
    toolbox: { iconStyle: { borderColor: ink } },
    xAxis: { axisLabel, axisLine: { lineStyle: { color: ink, opacity: .25 } } },
    yAxis: { axisLabel, splitLine: { lineStyle: { color: ink, opacity: .12 } } },
    series: [{
      label: { color: ink },
      itemStyle: { color: accent, borderRadius: [8, 8, 0, 0] }
    }]
  })
}

watch(period, styleChart, { flush: 'post' })

function resizeChart() {
  chart.resize()
}

onMounted(async () => {
  chart = echarts.init(chartElement.value)
  window.addEventListener('resize', resizeChart)
  chart.setOption({
    grid: { left: 40, right: 16, top: 56, bottom: 50 },
    tooltip: { show: true },
    toolbox: {
      show: true,
      orient: 'horizontal',
      feature: { saveAsImage: { show: true, name: '签到时长排名' } }
    },
    xAxis: { type: 'category', data: [] },
    yAxis: { type: 'value' },
    series: [{
      name: '周签到时长',
      type: 'bar',
      data: [],
      label: { show: true, position: 'top' },
      barMaxWidth: 56
    }]
  })

  styleChart()

  try {
    const { data } = await http.get('/api/record/topFive' + (props.senior ? '?old-man=true' : ''))
    if (chart.isDisposed()) return
    if (data.code !== 0) return alert(data.msg)
    items.value = data.data.map((row, index) => ({ ...row, index: index + 1 }))
    chart.setOption({
      xAxis: { data: items.value.map(row => row.userName) },
      series: [{ data: items.value.map(row => row.totalTime) }]
    })
  } catch (error) {
    if (!chart.isDisposed()) alert(error.message)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeChart)
  chart.dispose()
})
</script>

<style scoped>
#main { width: 100%; height: clamp(260px, 38vh, 400px); }
</style>
