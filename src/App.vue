<template>
  <v-app>
    <v-app-bar theme="dark" class="text-white" :color="dark ? 'grey-darken-4' : 'blue-lighten-3'">
      <v-img alt="kexie Logo" class="ml-4" src="/logo.jpg" transition="scale-transition" max-width="40" height="40" />
      <v-toolbar-title class="ml-2">三院科协</v-toolbar-title>

      <v-app-bar-nav-icon aria-label="打开菜单" @click="drawer = true">
        <v-icon :icon="mdiMenu" />
      </v-app-bar-nav-icon>
    </v-app-bar>

    <v-navigation-drawer v-model="drawer" temporary>
      <v-list nav density="compact">
        <v-list-item to="/" :prepend-icon="mdiApps" title="首页" />

        <v-list-item v-if="logined" to="/rank" :prepend-icon="mdiBrightness5" title="新人" />

        <v-list-item v-if="logined" to="/old-man-rank" :prepend-icon="mdiBrightness7" title="老人" />

        <v-list-item v-if="logined" to="/record" :prepend-icon="mdiEmoticon" title="记录" />

        <v-list-item v-if="logined" to="/appeal" :prepend-icon="mdiCloudUpload" title="申诉" />

        <v-list-item v-if="logined" to="/about" :prepend-icon="mdiInformationOutline" title="关于" />
      </v-list>
      <template v-slot:append>
        <v-switch v-model="dark" class="ml-4" label="Theme Dark"></v-switch>
      </template>
    </v-navigation-drawer>

    <v-main>
      <router-view></router-view>
    </v-main>
  </v-app>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useTheme } from 'vuetify'
import {
  mdiApps, mdiMenu, mdiInformationOutline, mdiEmoticon,
  mdiBrightness7, mdiBrightness5, mdiCloudUpload
} from '@mdi/js'
import store from './store/store'

const drawer = ref(false)
const logined = computed(() => store.state.student.logined)
const theme = useTheme()
const saved = localStorage.getItem('themeDark')
const dark = ref(saved === null ? window.matchMedia('(prefers-color-scheme: dark)').matches : saved === 'true')
watch(dark, value => {
  theme.change(value ? 'dark' : 'light')
  localStorage.setItem('themeDark', String(value))
}, { immediate: true })
</script>

<style>
/* 保留 Vuetify 2 的表头样式，正文沿用组件默认值。 */
.v-application .v-table .v-table__wrapper thead th {
  height: 48px;
  font-size: 0.75rem;
  font-weight: bold;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.v-application .v-table thead th.v-data-table__th--sorted {
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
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
