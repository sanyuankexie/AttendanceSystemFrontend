import { onMounted, onUnmounted, ref } from 'vue'

// WMO weather codes returned by Open-Meteo.
export function weatherFor(code) {
  if ([2, 3].includes(code)) return 'cloudy'
  if ([45, 48].includes(code)) return 'fog'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow'
  if ([65, 67, 81, 82, 95, 96, 99].includes(code)) return 'storm'
  if ([51, 53, 55, 56, 57, 61, 63, 66, 80].includes(code)) return 'rain'
  return 'clear'
}

// 花江校区附近的固定天气网格，所有设备共用，不读取个人定位。
const url = 'https://api.open-meteo.com/v1/forecast?latitude=25.32&longitude=110.41&current=weather_code'
const interval = 30 * 60 * 1000

export function useWeather() {
  const currentWeather = ref('clear')
  const weatherStatus = ref('正在获取实时天气…')
  let request
  let timer
  let lastAttempt = 0

  async function refresh() {
    if (document.hidden || request || Date.now() - lastAttempt < interval) return
    lastAttempt = Date.now()
    request = new AbortController()
    const timeout = setTimeout(() => request.abort(), 8000)
    try {
      const response = await fetch(url, { signal: request.signal, referrerPolicy: 'no-referrer' })
      if (!response.ok) throw new Error('Weather unavailable')
      const code = (await response.json()).current?.weather_code
      if (!Number.isInteger(code)) throw new Error('Missing weather code')
      currentWeather.value = weatherFor(code)
      weatherStatus.value = '实时天气 · ' + ({
        clear: '晴', cloudy: '多云', fog: '雾', rain: '小雨', storm: '大雨', snow: '雪'
      })[currentWeather.value]
    } catch {
      currentWeather.value = 'clear'
      weatherStatus.value = '天气暂不可用，已恢复原画'
    } finally {
      clearTimeout(timeout)
      request = null
    }
  }

  onMounted(() => {
    refresh()
    timer = setInterval(refresh, interval)
    document.addEventListener('visibilitychange', refresh)
  })
  onUnmounted(() => {
    request?.abort()
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
  })
  return { currentWeather, weatherStatus }
}
