<template>
  <div>
    <div class="charts container">
      <div id="main" ref="chartElement" style="width: 100%;height:400px;"></div>
    </div>
    <v-container>
      <v-row>
        <v-col cols="12">
          <v-data-table
              :headers="headers"
              :items="items"
              item-value="userId"
              hide-default-footer
              :mobile="false"
          ></v-data-table>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, TitleComponent, ToolboxComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import http from '@/http'

echarts.use([BarChart, GridComponent, TooltipComponent, TitleComponent, ToolboxComponent, CanvasRenderer])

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

const colors = ['#28bf7e', '#ed7c2f', '#dfcb56', '#b6c2ff', '#e33e33', '#46afe4']
const axisLabel = { fontSize: 14, color: '#0282fd' }
let chart

function resizeChart() {
  chart.resize()
}

onMounted(async () => {
  chart = echarts.init(chartElement.value)
  window.addEventListener('resize', resizeChart)
  chart.setOption({
    title: {
      text: '签到时长排名',
      textStyle: { color: '#b03a5b', fontSize: 18 },
      left: 'center',
      top: 20
    },
    color: ['#46afe4'],
    tooltip: { show: true },
    toolbox: {
      show: true,
      orient: 'horizontal',
      feature: { saveAsImage: { show: true, name: '签到时长排名' } }
    },
    xAxis: {
      type: 'category',
      data: [],
      axisLabel,
      axisLine: { lineStyle: { color: '#90caf9' } }
    },
    yAxis: {
      type: 'value',
      axisLabel,
      axisLine: { lineStyle: { color: '#e7e7e7' } }
    },
    series: [{
      name: '周签到时长',
      type: 'bar',
      data: [],
      label: { show: true, position: 'top' },
      itemStyle: { color: params => colors[params.dataIndex % colors.length] }
    }]
  })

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

<style>
.charts {
  width: 100%;
  height: 100%;
  display: flex;
  display: -webkit-flex;
  justify-content: center;
  align-items: center;
  margin-bottom: -60px;
}
</style>
