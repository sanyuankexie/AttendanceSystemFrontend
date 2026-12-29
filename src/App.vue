<template>
  <v-app class="campus" :class="period" :theme="period === 'night' ? 'dark' : 'light'">
    <header class="home-nav">
      <router-link to="/" class="brand">
        <img src="/logo.jpg" alt="" width="32" height="32">
        <span>三院科协</span>
      </router-link>

      <nav class="top-nav" aria-label="主导航">
        <router-link to="/" class="top-nav-link" exact-active-class="is-active">首页</router-link>
        <router-link v-if="logined" to="/rank" class="top-nav-link" active-class="is-active">排行榜</router-link>
        <router-link v-if="logined" to="/record" class="top-nav-link" active-class="is-active">记录</router-link>
        <router-link v-if="logined" to="/appeal" class="top-nav-link" active-class="is-active">申诉</router-link>
        <router-link v-if="logined" to="/about" class="top-nav-link" active-class="is-active">关于</router-link>
      </nav>

      <div class="nav-end">
        <FestivalLayer v-if="$route.name !== 'Home'" :festival="activeFestival" compact />
        <v-btn class="menu-btn" variant="text" :icon="mdiMenu" aria-label="打开菜单" @click="drawer = true" />
      </div>
    </header>

    <v-navigation-drawer v-model="drawer" temporary class="campus-menu">
      <v-list nav>
        <v-list-item to="/" :prepend-icon="mdiApps" title="首页" />

        <v-list-item v-if="logined" to="/rank" :prepend-icon="mdiPodium" title="排行榜" />

        <v-list-item v-if="logined" to="/record" :prepend-icon="mdiCalendarClock" title="记录" />

        <v-list-item v-if="logined" to="/appeal" :prepend-icon="mdiFileDocumentEditOutline" title="申诉" />

        <v-list-item v-if="logined" to="/about" :prepend-icon="mdiInformationOutline" title="关于" />
      </v-list>
    </v-navigation-drawer>

    <v-main :class="{ 'inner-page': $route.name !== 'Home' }">
      <router-view></router-view>
    </v-main>

    <Teleport to="body">
      <ConfettiCanvas ref="confetti" />
    </Teleport>

    <ScenePreview
      ref="panel"
      v-model:time="previewTime"
      v-model:weather="previewWeather"
      v-model:festival="previewFestival"
      v-model:pokemon="previewPokemon"
      :real-time="realTime"
      @preview-card="previewReceipt"
      @test-confetti="fireConfetti('milestone')"
    >
      <small>{{ weatherStatus }}</small>
    </ScenePreview>

    <v-dialog v-model="showSample" width="500">
      <AttendancePostcard
        sample
        :outgoing="sampleType !== 'signIn'"
        :record="sampleRecord"
        :preview-pokemon="previewPokemon"
        @close="showSample = false"
      />
    </v-dialog>
  </v-app>
</template>

<script setup>
import { computed, onUnmounted, provide, ref, watch } from 'vue'
import {
  mdiApps, mdiMenu, mdiInformationOutline, mdiCalendarClock,
  mdiPodium, mdiFileDocumentEditOutline
} from '@mdi/js'
import store from './store/store'
import { detectFestival } from './views/festival.js'
import { useWeather } from './views/weather.js'
import FestivalLayer from './views/FestivalLayer.vue'
import ScenePreview from './views/ScenePreview.vue'
import ConfettiCanvas from './views/ConfettiCanvas.vue'
import AttendancePostcard from './views/AttendancePostcard.vue'

const drawer = ref(false)
const logined = computed(() => store.state.student.logined)
const now = ref(new Date())
const timer = setInterval(() => { now.value = new Date() }, 1000)
onUnmounted(() => clearInterval(timer))
const { currentWeather, weatherStatus } = useWeather()
const panel = ref()
const confetti = ref()
const previewTime = ref('')
const previewWeather = ref('')
const previewFestival = ref('')
const previewPokemon = ref('')
const showSample = ref(false)
const sampleType = ref('signIn')
const realTime = computed(() => now.value.toTimeString().slice(0, 5))
const clock = computed(() => previewTime.value || realTime.value)
const period = computed(() => {
  const displayHour = Number(clock.value.slice(0, 2))
  if (displayHour < 5 || displayHour >= 19) return 'night'
  if (displayHour < 10) return 'dawn'
  return displayHour < 17 ? 'noon' : 'sunset'
})
watch(period, value => {
  document.documentElement.dataset.period = value
}, { immediate: true })
const activeFestival = computed(() => {
  if (previewFestival.value === 'none') return ''
  return previewFestival.value || detectFestival(now.value)
})
const sampleRecord = computed(() => ({
  id: '0000000000',
  name: '示例同学',
  totalTime: sampleType.value === 'milestone' ? '18.25' : '12.50',
  accumulatedTime: '1.50',
  milestones: sampleType.value === 'milestone' ? ['本周已达成 18 小时目标！'] : [],
  currentTime: now.value.toLocaleDateString('sv-SE') + ' ' + clock.value + ':00'
}))
function previewReceipt(type) {
  sampleType.value = type
  showSample.value = true
}
function togglePreview() {
  panel.value?.toggle()
}
function fireConfetti(kind = 'milestone') {
  confetti.value?.fire(kind)
}
provide('campusClock', {
  now,
  realTime,
  clock,
  period,
  previewTime,
  previewWeather,
  currentWeather,
  previewFestival,
  activeFestival,
  previewPokemon,
  togglePreview,
  fireConfetti
})
</script>

<style>
:root,
.campus {
  --landscape: url('./assets/noon.webp');
  --mist: #d9f0fc;
  --base: #f3fbff;
  --ink: #103451;
  --accent: #006b82;
  --on-accent: white;
  --glass: 255 255 255;
  --edge: color-mix(in srgb, var(--ink) 19%, transparent);
  color-scheme: light;
}
:root[data-period="dawn"],
.campus.dawn {
  --landscape: url('./assets/dawn.webp');
  --mist: #e1f3ff;
  --base: #f8fcff;
}
:root[data-period="sunset"],
.campus.sunset {
  --landscape: url('./assets/sunset.webp');
  --mist: #f4dfed;
  --base: #fff3ec;
  --ink: #422f59;
  --accent: #76426e;
}
:root[data-period="night"],
.campus.night {
  --landscape: url('./assets/night.webp');
  --mist: #32588b;
  --base: #183961;
  --ink: #f1f9ff;
  --accent: #a2eaff;
  --on-accent: #113654;
  --glass: 24 56 98;
  color-scheme: dark;
}

@media (max-width: 740px) {
  .campus { --landscape: url('./assets/noon-mobile.webp'); }
  .campus.dawn { --landscape: url('./assets/dawn-mobile.webp'); }
  .campus.sunset { --landscape: url('./assets/sunset-mobile.webp'); }
  .campus.night { --landscape: url('./assets/night-mobile.webp'); }
}
.v-application.campus {
  color: var(--ink);
  background: var(--base);
}
.v-navigation-drawer.campus-menu {
  background: linear-gradient(var(--mist), var(--base) 65%);
  color: var(--ink);
  border: 0;
  border-radius: 0 24px 24px 0;
  padding: 16px 8px;
}
.campus-menu .v-list-item { border-radius: 14px; min-height: 48px; }
.campus-menu .v-list-item--active { color: var(--accent); font-weight: 700; }
.v-main.inner-page {
  position: relative;
  isolation: isolate;
  min-height: 100dvh;
  padding: clamp(96px, 15svh, 160px) max(16px, (100% - 1060px) / 2) 64px;
  background: linear-gradient(var(--mist), var(--base) 85svh);
}
.inner-page::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  z-index: -1;
  height: clamp(380px, 40vw, 640px);
  background: var(--landscape) center / cover no-repeat;
  mask-image: linear-gradient(black 38%, transparent);
}
.inner-page .campus-panel {
  margin: auto;
  padding: clamp(16px, 3vw, 32px);
  color: var(--ink);
  background: rgb(var(--glass) / .86);
  border: 1px solid #ffffff55;
  border-radius: 24px;
  box-shadow: 0 12px 48px #1245680d;
  backdrop-filter: blur(16px);
  min-width: 0;
}
.campus-panel h1 { font-size: clamp(21px, 3vw, 26px); margin-bottom: 12px; }
.campus-panel .v-field { border-radius: 14px; }
.campus-panel .v-btn { border-radius: 20px; box-shadow: none; }
.campus-panel .v-btn[type=submit] { background: var(--accent); color: var(--on-accent); }
.campus-panel .v-table { color: inherit; background: transparent; border-radius: 14px; }
.campus-panel .v-table .v-table__wrapper > table > thead > tr > th {
  background: var(--base) !important;
  color: var(--accent) !important;
}
.campus-panel .v-table tbody tr:hover { background: rgb(var(--glass) / .4); }

/* Keep teleported Vuetify select/menu dropdowns synced with the active campus theme. */
.v-overlay-container .v-menu .v-overlay__content {
  border-radius: 14px !important;
  border: 1px solid var(--edge);
  background: var(--base) !important;
  box-shadow: 0 12px 32px color-mix(in srgb, var(--ink) 18%, transparent);
}
.v-overlay-container .v-menu .v-overlay__content .v-list {
  background: var(--base) !important;
  color: var(--ink) !important;
  padding: 6px;
}
.v-overlay-container .v-menu .v-overlay__content .v-list-item {
  border-radius: 10px;
  color: var(--ink) !important;
  min-height: 40px;
}
.v-overlay-container .v-menu .v-overlay__content .v-list-item:hover {
  background: color-mix(in srgb, var(--accent) 12%, transparent) !important;
}
.v-overlay-container .v-menu .v-overlay__content .v-list-item--active,
.v-overlay-container .v-menu .v-overlay__content .v-list-item[aria-selected="true"] {
  background: var(--accent) !important;
  color: var(--on-accent) !important;
  font-weight: 600;
}
.v-overlay-container .v-menu .v-overlay__content .v-list-item--active .v-list-item__overlay,
.v-overlay-container .v-menu .v-overlay__content .v-list-item[aria-selected="true"] .v-list-item__overlay {
  opacity: 0 !important;
}

.home-nav {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 14px;
  height: 68px;
  padding: 0 clamp(20px, 5vw, 80px);
  color: var(--ink);
  font-size: 17px;
  font-weight: 700;
}
.home-nav .brand {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: inherit;
  text-decoration: none;
  flex-shrink: 0;
}
.home-nav img { border-radius: 8px; }
.top-nav {
  justify-self: center;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgb(var(--glass) / .58);
  border: 1px solid var(--edge);
  backdrop-filter: blur(12px);
}
.top-nav-link {
  display: inline-flex;
  align-items: center;
  padding: 6px 16px;
  border-radius: 999px;
  color: var(--ink);
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  transition: background-color .18s ease, color .18s ease;
}
.top-nav-link:hover {
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.top-nav-link.is-active {
  background: var(--accent);
  color: var(--on-accent);
}
.top-nav-link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.nav-end {
  justify-self: end;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 100%;
}
.home-nav .menu-btn {
  display: none;
  margin-right: -12px;
}

@media (max-width: 740px) {
  .home-nav {
    display: flex;
    justify-content: space-between;
  }
  .top-nav { display: none; }
  .home-nav .menu-btn { display: inline-flex; }
}

.v-data-table th, .v-data-table td {
  white-space: nowrap;
}
@media (max-width: 600px) {
  .v-table.v-data-table .v-table__wrapper > table > :is(thead, tbody) > tr > :is(th, td) {
    padding-inline: 5px;
  }
}
</style>
