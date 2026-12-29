<template>
  <aside v-if="open" aria-label="画面调试">
    <header>
      <strong>画面调试</strong>
      <button aria-label="收起调试面板" @click="open = false">收起</button>
    </header>
    <label>预览时间 <input type="time" :value="time || realTime" @input="time = $event.target.value" /></label>
    <div class="choices">
      <button v-for="(name, value) in times" :key="value" :aria-pressed="time === value"
        @click="time = value">{{ name }}</button>
    </div>
    <label>天气效果
      <select v-model="weather">
        <option v-for="(name, value) in weatherNames" :key="value" :value="value">{{ name }}</option>
      </select>
    </label>
    <slot />
    <small>仅预览画面，打卡按实际时间 {{ realTime }} 执行。</small>
    <button class="reset" @click="reset">恢复实时画面</button>
  </aside>
  <button v-else-if="time || weather" class="preview" @click="open = true">预览中 · 调试</button>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

defineProps({ realTime: { type: String, required: true } })
const time = defineModel('time', { type: String, required: true })
const weather = defineModel('weather', { type: String, required: true })
const times = { '07:30': '清晨', '12:00': '晴午', '17:30': '黄昏', '21:00': '星夜' }
const weatherNames = { '': '自动', clear: '晴天', cloudy: '多云', fog: '雾', rain: '小雨', storm: '大雨', snow: '飘雪' }
const open = ref(false)
function reset() {
  time.value = ''
  weather.value = ''
}
function toggle() { open.value = !open.value }
function shortcut(event) {
  if (event.key === 'Escape') open.value = false
  if (event.altKey && event.shiftKey && event.code === 'KeyD' && !event.repeat) {
    event.preventDefault()
    toggle()
  }
}
onMounted(() => window.addEventListener('keydown', shortcut))
onUnmounted(() => window.removeEventListener('keydown', shortcut))
defineExpose({ toggle })
</script>

<style scoped>
aside, .preview {
  position: fixed;
  right: 16px;
  bottom: max(16px, env(safe-area-inset-bottom));
  z-index: 3;
  background: var(--base);
  border: 1px solid var(--edge);
  box-shadow: 0 8px 35px #14385d24;
  border-radius: 18px;
  color: var(--ink);
  font-size: 14px;
}
aside {
  width: min(308px, 100% - 32px);
  padding: 16px;
  display: grid;
  gap: 12px;
  max-height: calc(100dvh - 32px);
  overflow: auto;
  overscroll-behavior: contain;
}
header, label, .choices { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
button, input, select {
  padding: 6px 10px;
  border-radius: 10px;
  background: rgb(var(--glass) / .7);
  color: inherit;
  border: 1px solid var(--edge);
  min-height: 38px;
}
select { appearance: auto; }
input, select { width: 140px; }
.choices button { flex: 1; padding: 5px; }
[aria-pressed=true], .reset { background: var(--accent); color: var(--on-accent); }
.preview { padding: 8px 16px; }
small { font-size: 12px; }
</style>
