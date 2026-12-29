<template>
  <v-app class="campus" :class="period" :theme="period === 'night' ? 'dark' : 'light'">
    <header class="home-nav">
      <img src="/logo.jpg" alt="" width="32" height="32">
      三院科协
      <v-btn variant="text" :icon="mdiMenu" aria-label="打开菜单" @click="drawer = true" />
    </header>

    <v-navigation-drawer v-model="drawer" temporary class="campus-menu">
      <v-list nav>
        <v-list-item to="/" :prepend-icon="mdiApps" title="首页" />

        <v-list-item v-if="logined" to="/rank" :prepend-icon="mdiPodium" title="新人" />

        <v-list-item v-if="logined" to="/old-man-rank" :prepend-icon="mdiTrophyOutline" title="老人" />

        <v-list-item v-if="logined" to="/record" :prepend-icon="mdiCalendarClock" title="记录" />

        <v-list-item v-if="logined" to="/appeal" :prepend-icon="mdiFileDocumentEditOutline" title="申诉" />

        <v-list-item v-if="logined" to="/about" :prepend-icon="mdiInformationOutline" title="关于" />
      </v-list>
      <template v-slot:append>
        <a class="weather-credit" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          天气数据来自 Open-Meteo
        </a>
      </template>
    </v-navigation-drawer>

    <v-main :class="{ 'inner-page': $route.name !== 'Home' }">
      <router-view></router-view>
    </v-main>
  </v-app>
</template>

<script setup>
import { computed, onUnmounted, provide, ref } from 'vue'
import {
  mdiApps, mdiMenu, mdiInformationOutline, mdiCalendarClock,
  mdiTrophyOutline, mdiPodium, mdiFileDocumentEditOutline
} from '@mdi/js'
import store from './store/store'

const drawer = ref(false)
const logined = computed(() => store.state.student.logined)
const now = ref(new Date())
const timer = setInterval(() => { now.value = new Date() }, 1000)
onUnmounted(() => clearInterval(timer))
const previewTime = ref('')
const realTime = computed(() => now.value.toTimeString().slice(0, 5))
const clock = computed(() => previewTime.value || realTime.value)
const period = computed(() => {
  const displayHour = Number(clock.value.slice(0, 2))
  if (displayHour < 5 || displayHour >= 19) return 'night'
  if (displayHour < 10) return 'dawn'
  return displayHour < 17 ? 'noon' : 'sunset'
})
provide('campusClock', { now, realTime, clock, period, previewTime })
</script>

<style>
.campus {
  --landscape: url('./assets/noon.webp');
  --mist: #d9f0fc;
  --base: #f3fbff;
  --ink: #103451;
  --accent: #006b82;
  --on-accent: white;
  --glass: 255 255 255;
  --edge: color-mix(in srgb, var(--ink) 19%, transparent);
}
.campus.dawn {
  --landscape: url('./assets/dawn.webp');
  --mist: #e1f3ff;
  --base: #f8fcff;
}
.campus.sunset {
  --landscape: url('./assets/sunset.webp');
  --mist: #f4dfed;
  --base: #fff3ec;
  --ink: #422f59;
  --accent: #76426e;
}
.campus.night {
  --landscape: url('./assets/night.webp');
  --mist: #32588b;
  --base: #183961;
  --ink: #f1f9ff;
  --accent: #a2eaff;
  --on-accent: #113654;
  --glass: 24 56 98;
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
.campus-menu .weather-credit {
  display: block;
  padding: 12px 20px;
  font-size: 12px;
  color: var(--accent);
  text-underline-offset: 3px;
}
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
.campus-panel .v-table .v-table__wrapper thead th {
  background: var(--base);
  color: var(--accent);
}
.campus-panel .v-table tbody tr:hover { background: rgb(var(--glass) / .4); }

.home-nav {
  position: absolute;
  inset: 0 0 auto;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 68px;
  padding: 0 clamp(20px, 5vw, 80px);
  color: var(--ink);
  font-size: 17px;
  font-weight: 700;
}
.home-nav img { border-radius: 8px; }
.home-nav .v-btn { margin: 0 -12px 0 auto; }

.v-data-table th, .v-data-table td {
  white-space: nowrap;
}
@media (max-width: 600px) {
  .v-table.v-data-table .v-table__wrapper > table > :is(thead, tbody) > tr > :is(th, td) {
    padding-inline: 5px;
  }
}
</style>
