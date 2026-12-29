<template>
  <section class="campus-panel rank-page">
    <header class="rank-head">
      <div class="rank-title-group">
        <h1>本周签到时长排行榜</h1>
        <p class="rank-summary" data-testid="rank-summary">
          <span>共 {{ filteredRows.length }} 人</span>
          <span v-if="currentWeek" class="summary-sep">第 {{ currentWeek }} 周</span>
          <span v-if="selfSummary" class="summary-self" data-testid="rank-self-summary">
            你在当前筛选中排第 {{ selfSummary.rank }} 名 · {{ selfSummary.hoursText }} h
          </span>
        </p>
      </div>

      <div class="scope-switch" role="group" aria-label="成员筛选">
        <button
          v-for="option in scopeOptions"
          :key="option.value"
          type="button"
          class="scope-btn"
          :class="{ active: scope === option.value }"
          :aria-pressed="scope === option.value"
          @click="setScope(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </header>

    <div v-if="deptOptions.length > 1" class="dept-bar" role="group" aria-label="部门筛选">
      <button
        v-for="option in deptOptions"
        :key="option.value || '__all__'"
        type="button"
        class="dept-pill"
        :class="{ active: dept === option.value }"
        :aria-pressed="dept === option.value"
        @click="setDept(option.value)"
      >
        <span
          v-if="option.value"
          class="dept-dot"
          :class="deptClass(option.value)"
          aria-hidden="true"
        ></span>
        {{ option.label }}
      </button>
    </div>

    <div ref="stageEl" class="rank-stage">
      <div v-if="loading" class="rank-loading" aria-busy="true">
        <p class="loading-text">正在加载排行榜...</p>
        <div
          v-for="(width, idx) in skeletonWidths"
          :key="idx"
          class="skeleton-row"
        >
          <span class="skeleton-rank"></span>
          <span class="skeleton-bar" :style="{ width }"></span>
        </div>
      </div>

      <div v-else-if="errorMsg" class="rank-state" role="alert">
        <p>{{ errorMsg }}</p>
        <button type="button" class="state-btn" @click="loadRank">重新加载</button>
      </div>

      <div v-else-if="filteredRows.length === 0" class="rank-state" data-testid="rank-empty">
        <p>当前筛选下暂无签到记录</p>
        <button
          v-if="scope !== 'all' || dept !== ''"
          type="button"
          class="state-btn"
          @click="resetFilters"
        >
          查看全部成员
        </button>
      </div>

      <TransitionGroup
        v-else
        name="rank-race"
        tag="ol"
        class="rank-list"
        :class="{ 'is-staggering': staggerActive }"
        aria-label="签到时长排行列表"
      >
        <li
          v-for="(row, idx) in filteredRows"
          :key="row.userId"
          class="rank-row"
          :class="{
            'is-self': row.isSelf,
            'is-active': activeId === row.userId
          }"
          :style="{ '--row-index': Math.min(idx, 14) }"
          data-testid="rank-row"
          tabindex="0"
          :aria-label="`第 ${row.rank} 名 ${row.userName}，${row.userDept || '未分组'}，${row.hoursText} 小时`"
          @mouseenter="openTooltip(row, $event)"
          @mouseleave="leaveRow(row)"
          @focus="openTooltip(row, $event)"
          @blur="blurRow(row)"
          @click="toggleRow(row, $event)"
          @keydown.enter.prevent="toggleRow(row, $event)"
          @keydown.space.prevent="toggleRow(row, $event)"
        >
          <span
            class="rank-num"
            :class="rankTierClass(row.rank)"
            aria-hidden="true"
          >
            #{{ row.rank }}
          </span>

          <div v-if="isMobile" class="rank-track mobile-track">
            <div class="mobile-meta">
              <div class="bar-label outside">
                <span v-if="row.isSelf" class="self-tag outside-self">我</span>
                <span class="member-name">{{ row.userName }}</span>
                <span v-if="row.userDept" class="member-dept outside-dept">
                  {{ row.userDept }}
                </span>
              </div>
              <span class="rank-hours">{{ animatedHours(row) }} h</span>
            </div>
            <div class="mobile-bar-rail">
              <div
                class="rank-bar mobile-bar"
                :class="deptClass(row.userDept)"
                :style="barStyle(row)"
              ></div>
            </div>
          </div>

          <div v-else class="rank-track">
            <div
              class="rank-bar"
              :class="deptClass(row.userDept)"
              :style="barStyle(row)"
            >
              <div v-if="!isShortBar(row)" class="bar-label inside">
                <span v-if="row.isSelf" class="self-tag">我</span>
                <span class="member-name">{{ row.userName }}</span>
                <span v-if="row.userDept" class="member-dept">{{ row.userDept }}</span>
              </div>
            </div>

            <div v-if="isShortBar(row)" class="bar-label outside">
              <span v-if="row.isSelf" class="self-tag outside-self">我</span>
              <span class="member-name">{{ row.userName }}</span>
              <span v-if="row.userDept" class="member-dept outside-dept">
                {{ row.userDept }}
              </span>
            </div>

            <span class="rank-hours">{{ animatedHours(row) }} h</span>
          </div>
        </li>
      </TransitionGroup>

      <Transition name="tooltip-pop">
        <div
          v-if="activeRow"
          class="rank-tooltip"
          :class="'place-' + tooltipPos.placement"
          role="tooltip"
          data-testid="rank-tooltip"
          :style="{
            left: tooltipPos.left + 'px',
            top: tooltipPos.top + 'px',
            width: tooltipPos.width + 'px'
          }"
        >
        <div class="tooltip-head">
          <span class="tooltip-rank" :class="rankTierClass(activeRow.rank)">
            第 {{ activeRow.rank }} 名
          </span>
          <strong class="tooltip-name">{{ activeRow.userName }}</strong>
          <span class="tooltip-role">{{ activeRow.senior == null ? '未分组' : activeRow.senior ? '老人' : '新人' }}</span>
        </div>

        <dl class="tooltip-grid">
          <div class="tooltip-field">
            <dt>学号</dt>
            <dd class="tabular">{{ activeRow.userId }}</dd>
          </div>
          <div class="tooltip-field">
            <dt>部门</dt>
            <dd>{{ activeRow.userDept || '未填写' }}</dd>
          </div>
          <div class="tooltip-field">
            <dt>地点</dt>
            <dd>{{ activeRow.userLocation || '未填写' }}</dd>
          </div>
          <div class="tooltip-field">
            <dt>本周总时长</dt>
            <dd class="tabular strong">{{ activeRow.hoursText }} h</dd>
          </div>
        </dl>
      </div>
      </Transition>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import http from '@/http'
import store from '@/store/store'

const SCOPE_KEY = 'rankScope'
const DEPT_KEY = 'rankDept'
const VALID_SCOPES = ['freshman', 'senior', 'all']
const CANONICAL_DEPTS = ['软件部', '硬件部', '多媒体部', '安全部']
const DEPT_CLASS_MAP = {
  软件部: 'dept-software',
  硬件部: 'dept-hardware',
  多媒体部: 'dept-media',
  安全部: 'dept-security'
}

const scopeOptions = [
  { value: 'freshman', label: '新人' },
  { value: 'senior', label: '老人' },
  { value: 'all', label: '全部' }
]
const skeletonWidths = ['82%', '68%', '56%', '44%', '32%', '24%']

function readStoredScope() {
  try {
    const saved = localStorage.getItem(SCOPE_KEY)
    return VALID_SCOPES.includes(saved) ? saved : 'freshman'
  } catch {
    return 'freshman'
  }
}

function readStoredDept() {
  try {
    return localStorage.getItem(DEPT_KEY) || ''
  } catch {
    return ''
  }
}

const scope = ref(readStoredScope())
const dept = ref(readStoredDept())
const rawRows = ref([])
const loading = ref(true)
const errorMsg = ref('')

const stageEl = ref(null)
const activeId = ref(null)
const pinnedId = ref(null)
const tooltipPos = ref({ left: 0, top: 0, width: 280, placement: 'top' })
const isMobile = ref(typeof window !== 'undefined' ? window.innerWidth <= 640 : false)
const barsRevealed = ref(false)
const staggerActive = ref(false)
const numberProgress = ref(1)

let alive = true
let mediaQuery
let revealRaf1 = 0
let revealRaf2 = 0
let countRaf = 0
let staggerTimer = 0

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function cancelAnimations() {
  if (revealRaf1) cancelAnimationFrame(revealRaf1)
  if (revealRaf2) cancelAnimationFrame(revealRaf2)
  if (countRaf) cancelAnimationFrame(countRaf)
  if (staggerTimer) clearTimeout(staggerTimer)
  revealRaf1 = 0
  revealRaf2 = 0
  countRaf = 0
  staggerTimer = 0
}

function runBarReveal() {
  cancelAnimations()
  if (prefersReducedMotion()) {
    barsRevealed.value = true
    staggerActive.value = false
    numberProgress.value = 1
    return
  }
  barsRevealed.value = false
  staggerActive.value = true
  numberProgress.value = 0

  revealRaf1 = requestAnimationFrame(() => {
    revealRaf2 = requestAnimationFrame(() => {
      if (!alive) return
      barsRevealed.value = true
      const duration = 560
      const start = performance.now()
      const step = now => {
        if (!alive) return
        const t = Math.min(1, (now - start) / duration)
        numberProgress.value = 1 - Math.pow(1 - t, 3)
        if (t < 1) {
          countRaf = requestAnimationFrame(step)
        } else {
          countRaf = 0
          numberProgress.value = 1
        }
      }
      countRaf = requestAnimationFrame(step)
      staggerTimer = setTimeout(() => {
        staggerActive.value = false
        staggerTimer = 0
      }, 900)
    })
  })
}

function animatedHours(row) {
  if (numberProgress.value >= 1) return row.hoursText
  return (row.hours * numberProgress.value).toFixed(2)
}

function setScope(next) {
  if (!VALID_SCOPES.includes(next)) return
  scope.value = next
  try {
    localStorage.setItem(SCOPE_KEY, next)
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

function setDept(next) {
  dept.value = next
  try {
    localStorage.setItem(DEPT_KEY, next)
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

function resetFilters() {
  setScope('all')
  setDept('')
}

function parseHours(val) {
  const num = Number(val)
  return Number.isFinite(num) && num >= 0 ? num : 0
}

function normalizeRow(row, seniorOverride) {
  const hours = parseHours(row.totalTime)
  return {
    userId: String(row.userId ?? ''),
    userName: String(row.userName ?? ''),
    userDept: String(row.userDept ?? '').trim(),
    userLocation: String(row.userLocation ?? '').trim(),
    week: row.week ?? null,
    senior: seniorOverride ?? row.senior,
    hours,
    hoursText: hours.toFixed(2)
  }
}

function sortByHoursDesc(rows) {
  return [...rows].sort((a, b) => b.hours - a.hours)
}

async function fetchFallback() {
  const [freshRes, seniorRes] = await Promise.all([
    http.get('/api/record/topFive'),
    http.get('/api/record/topFive?old-man=true')
  ])
  const freshData = freshRes.data?.code === 0 && Array.isArray(freshRes.data.data)
    ? freshRes.data.data.map(row => normalizeRow(row, false))
    : []
  const seniorData = seniorRes.data?.code === 0 && Array.isArray(seniorRes.data.data)
    ? seniorRes.data.data.map(row => normalizeRow(row, true))
    : []
  if (freshRes.data?.code !== 0 && seniorRes.data?.code !== 0) {
    throw new Error(freshRes.data?.msg || seniorRes.data?.msg || '获取排行榜失败')
  }
  const merged = new Map()
  for (const row of [...freshData, ...seniorData]) {
    if (!row.userId || merged.has(row.userId)) continue
    merged.set(row.userId, row)
  }
  return sortByHoursDesc(merged.values())
}

async function loadRank() {
  loading.value = true
  errorMsg.value = ''
  try {
    const { data } = await http.get('/api/record/rank')
    if (!alive) return
    if (data.code !== 0) {
      errorMsg.value = data.msg || '获取排行榜失败'
      return
    }
    const list = Array.isArray(data.data) ? data.data : []
    rawRows.value = sortByHoursDesc(list.map(row => normalizeRow(row)))
    runBarReveal()
  } catch (error) {
    if (!alive) return
    if (error.response?.status === 404) {
      try {
        const fallbackRows = await fetchFallback()
        if (!alive) return
        rawRows.value = fallbackRows
        runBarReveal()
      } catch (fallbackError) {
        if (!alive) return
        errorMsg.value = fallbackError.message || '获取排行榜失败'
      }
    } else {
      errorMsg.value = error.message || '获取排行榜失败'
    }
  } finally {
    if (alive) loading.value = false
  }
}

const deptOptions = computed(() => {
  const present = new Set()
  for (const row of rawRows.value) {
    if (row.userDept) present.add(row.userDept)
  }
  if (dept.value) present.add(dept.value)
  const ordered = []
  for (const name of CANONICAL_DEPTS) {
    if (present.has(name)) {
      ordered.push(name)
      present.delete(name)
    }
  }
  const extras = [...present].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  return [
    { value: '', label: '全部部门' },
    ...[...ordered, ...extras].map(name => ({ value: name, label: name }))
  ]
})

const filteredRows = computed(() => {
  const selfId = String(store.state.student.id || '')
  const matched = rawRows.value.filter(row => {
    if (scope.value === 'freshman' && row.senior !== false) return false
    if (scope.value === 'senior' && row.senior !== true) return false
    if (dept.value && row.userDept !== dept.value) return false
    return true
  })
  return matched.map((row, index) => ({
    ...row,
    rank: index + 1,
    isSelf: Boolean(selfId) && row.userId === selfId
  }))
})

const maxHours = computed(() => {
  let peak = 0
  for (const row of filteredRows.value) {
    if (row.hours > peak) peak = row.hours
  }
  return peak
})

const currentWeek = computed(() => {
  const found = filteredRows.value.find(row => row.week) || rawRows.value.find(row => row.week)
  return found ? found.week : null
})

const selfSummary = computed(() => filteredRows.value.find(row => row.isSelf) || null)

const activeRow = computed(() => {
  if (!activeId.value) return null
  return filteredRows.value.find(row => row.userId === activeId.value) || null
})

function deptClass(name) {
  return DEPT_CLASS_MAP[name] || 'dept-other'
}

function rankTierClass(rank) {
  if (rank === 1) return 'tier-gold'
  if (rank === 2) return 'tier-silver'
  if (rank === 3) return 'tier-bronze'
  return ''
}

function barRatio(row) {
  if (maxHours.value <= 0) return 0
  return Math.max(0, Math.min(1, row.hours / maxHours.value))
}

function isShortBar(row) {
  return barRatio(row) < 0.38
}

function barStyle(row) {
  if (!barsRevealed.value) return { '--bar-frac': '0' }
  const minFrac = isMobile.value ? 0.08 : 0.06
  const frac = Math.max(minFrac, barRatio(row))
  return { '--bar-frac': frac.toFixed(4) }
}

function updateTooltipPosition(targetEl) {
  if (!targetEl || !stageEl.value) return
  const rowRect = targetEl.getBoundingClientRect()
  const stageRect = stageEl.value.getBoundingClientRect()
  const margin = 12
  const topSafeMargin = 68
  const width = Math.min(288, Math.max(220, window.innerWidth - margin * 2))
  const estimatedHeight = 164

  const desiredVpLeft = rowRect.left + rowRect.width / 2 - width / 2
  const clampedVpLeft = Math.max(margin, Math.min(desiredVpLeft, window.innerWidth - margin - width))

  const spaceAbove = rowRect.top - topSafeMargin
  const spaceBelow = window.innerHeight - rowRect.bottom - margin
  const placeAbove = spaceAbove >= estimatedHeight + 10 || spaceAbove > spaceBelow

  const top = placeAbove
    ? rowRect.top - stageRect.top - 10
    : rowRect.bottom - stageRect.top + 10

  tooltipPos.value = {
    left: Math.round(clampedVpLeft - stageRect.left),
    top: Math.round(top),
    width: Math.round(width),
    placement: placeAbove ? 'top' : 'bottom'
  }
}

function openTooltip(row, event) {
  activeId.value = row.userId
  updateTooltipPosition(event.currentTarget)
}

function leaveRow(row) {
  if (pinnedId.value === row.userId) return
  if (activeId.value === row.userId) activeId.value = null
}

function blurRow(row) {
  if (pinnedId.value === row.userId) return
  if (activeId.value === row.userId) activeId.value = null
}

function toggleRow(row, event) {
  if (pinnedId.value === row.userId) {
    pinnedId.value = null
    activeId.value = null
    return
  }
  pinnedId.value = row.userId
  activeId.value = row.userId
  updateTooltipPosition(event.currentTarget)
}

function closeTooltip() {
  pinnedId.value = null
  activeId.value = null
}

function handleDocumentPointer(event) {
  if (!activeId.value) return
  if (event.target.closest?.('.rank-row, [data-testid="rank-tooltip"]')) return
  closeTooltip()
}

function handleKeydown(event) {
  if (event.key === 'Escape' && activeId.value) {
    closeTooltip()
  }
}

function handleMediaChange(event) {
  isMobile.value = event.matches
}

watch([scope, dept], closeTooltip)

onMounted(() => {
  mediaQuery = window.matchMedia('(max-width: 640px)')
  isMobile.value = mediaQuery.matches
  mediaQuery.addEventListener('change', handleMediaChange)
  document.addEventListener('pointerdown', handleDocumentPointer)
  document.addEventListener('keydown', handleKeydown)
  loadRank()
})

onBeforeUnmount(() => {
  alive = false
  cancelAnimations()
  mediaQuery?.removeEventListener('change', handleMediaChange)
  document.removeEventListener('pointerdown', handleDocumentPointer)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.rank-page {
  --bar-software: #0e7490;
  --bar-hardware: #c26a32;
  --bar-media: #7e529d;
  --bar-security: #257a60;
  --bar-other: #4b6884;
  --val-reserve: 86px;
}

:global(.campus.night) .rank-page {
  --bar-software: #2689ab;
  --bar-hardware: #cf773f;
  --bar-media: #8e63b0;
  --bar-security: #2e8c6e;
  --bar-other: #5a7aa0;
}

.rank-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 14px;
}

.rank-title-group h1 {
  margin-bottom: 4px;
}

.rank-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin: 0;
  font-size: 13px;
  color: color-mix(in srgb, var(--ink) 74%, transparent);
  font-variant-numeric: tabular-nums;
}

.summary-sep::before {
  content: '·';
  margin-right: 12px;
  opacity: .55;
}

.summary-self {
  padding: 2px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  color: var(--accent);
  font-weight: 600;
}

.scope-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ink) 8%, transparent);
  border: 1px solid var(--edge);
}

.scope-btn {
  padding: 6px 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color .2s ease, color .2s ease;
}

.scope-btn:hover {
  background: color-mix(in srgb, var(--ink) 8%, transparent);
}

.scope-btn.active {
  background: var(--accent);
  color: var(--on-accent);
}

.scope-btn:focus-visible,
.dept-pill:focus-visible,
.state-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.dept-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.dept-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--edge);
  background: rgb(var(--glass) / .5);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color .2s ease, border-color .2s ease, color .2s ease;
}

.dept-pill:hover {
  border-color: color-mix(in srgb, var(--accent) 50%, transparent);
}

.dept-pill.active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
}

.dept-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dept-pill.active .dept-dot {
  box-shadow: 0 0 0 1.5px var(--on-accent);
}

.dept-dot.dept-software { background: var(--bar-software); }
.dept-dot.dept-hardware { background: var(--bar-hardware); }
.dept-dot.dept-media { background: var(--bar-media); }
.dept-dot.dept-security { background: var(--bar-security); }
.dept-dot.dept-other { background: var(--bar-other); }

.rank-stage {
  position: relative;
}

.rank-list {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rank-race-move {
  transition: transform .46s cubic-bezier(.22, 1, .36, 1);
}

.rank-race-enter-active {
  transition: opacity .34s ease, transform .42s cubic-bezier(.22, 1, .36, 1);
  transition-delay: calc(var(--row-index, 0) * 24ms);
}

.rank-race-enter-from {
  opacity: 0;
  transform: translateX(-18px);
}

.rank-race-enter-active .rank-bar {
  transform-origin: left center;
  animation: bar-sweep .52s cubic-bezier(.16, 1, .3, 1) both;
  animation-delay: calc(var(--row-index, 0) * 28ms);
}

@keyframes bar-sweep {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

.rank-race-leave-active {
  position: absolute;
  left: 0;
  right: 0;
  pointer-events: none;
  transition: opacity .2s ease, transform .24s ease;
}

.rank-race-leave-to {
  opacity: 0;
  transform: translateX(16px);
}

.rank-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 10px;
  border-radius: 14px;
  border: 1px solid transparent;
  background: rgb(var(--glass) / .28);
  cursor: pointer;
  transition: background-color .18s ease, border-color .18s ease, transform .2s ease;
}

.rank-row:hover,
.rank-row.is-active {
  background: rgb(var(--glass) / .62);
  border-color: var(--edge);
  transform: translateX(2px);
}

.rank-row:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  background: rgb(var(--glass) / .62);
}

.rank-row.is-self {
  background: color-mix(in srgb, var(--accent) 11%, rgb(var(--glass) / .45));
  border-color: color-mix(in srgb, var(--accent) 44%, transparent);
}

.rank-num {
  flex: 0 0 42px;
  text-align: center;
  font-size: 13.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--ink) 66%, transparent);
  padding: 4px 0;
  border-radius: 9px;
}

.rank-num.tier-gold {
  background: #ebc563;
  color: #3a2300;
}

.rank-num.tier-silver {
  background: #cdd9e6;
  color: #1e2d3d;
}

.rank-num.tier-bronze {
  background: #dba278;
  color: #3a1b07;
}

.rank-track {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.rank-bar {
  position: relative;
  flex: 0 0 auto;
  width: calc((100% - var(--val-reserve)) * var(--bar-frac));
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 11px;
  color: #ffffff;
  transition: width .52s cubic-bezier(.16, 1, .3, 1);
  overflow: hidden;
}

.rank-list.is-staggering .rank-bar {
  transition-delay: calc(var(--row-index, 0) * 32ms);
}

.rank-bar.dept-software { background: var(--bar-software); }
.rank-bar.dept-hardware { background: var(--bar-hardware); }
.rank-bar.dept-media { background: var(--bar-media); }
.rank-bar.dept-security { background: var(--bar-security); }
.rank-bar.dept-other { background: var(--bar-other); }

.bar-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}

.bar-label.inside {
  max-width: 100%;
  justify-content: flex-end;
}

.bar-label.outside {
  flex: 0 1 auto;
  overflow: hidden;
  color: var(--ink);
}

.member-name {
  font-size: 13.5px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
}

.member-dept,
.self-tag {
  font-size: 11px;
  line-height: 1.3;
  padding: 1px 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.bar-label.inside .member-dept {
  background: rgba(255, 255, 255, .22);
  color: #ffffff;
}

.bar-label.inside .self-tag {
  background: #ffffff;
  color: #0e4a63;
  font-weight: 700;
}

.outside-dept {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
  color: color-mix(in srgb, var(--ink) 86%, transparent);
}

.outside-self {
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 700;
}

.rank-hours {
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: var(--ink);
}

.rank-tooltip {
  position: absolute;
  z-index: 30;
  pointer-events: none;
  padding: 14px 16px;
  border-radius: 16px;
  color: var(--ink);
  background: rgb(var(--glass) / .96);
  border: 1px solid var(--edge);
  box-shadow: 0 14px 36px rgba(10, 32, 56, .22);
  backdrop-filter: blur(16px);
}

:global(.campus.night) .rank-tooltip {
  background: rgba(15, 31, 54, .96);
  border-color: rgba(158, 205, 255, .32);
  box-shadow: 0 18px 42px rgba(2, 8, 20, .62), 0 0 0 1px rgba(158, 205, 255, .1);
}

.rank-tooltip.place-top {
  transform: translateY(-100%);
}

.rank-tooltip.place-bottom {
  transform: translateY(0);
}

.tooltip-pop-enter-active,
.tooltip-pop-leave-active {
  transition: opacity .16s ease, transform .18s cubic-bezier(.22, 1, .36, 1);
}

.tooltip-pop-enter-from,
.tooltip-pop-leave-to {
  opacity: 0;
}

.tooltip-pop-enter-from.place-top,
.tooltip-pop-leave-to.place-top {
  transform: translateY(calc(-100% + 6px));
}

.tooltip-pop-enter-from.place-bottom,
.tooltip-pop-leave-to.place-bottom {
  transform: translateY(-6px);
}

.tooltip-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--edge);
}

.tooltip-rank {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 16%, transparent);
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.tooltip-rank.tier-gold {
  background: #ebc563;
  color: #3a2300;
}

.tooltip-rank.tier-silver {
  background: #cdd9e6;
  color: #1e2d3d;
}

.tooltip-rank.tier-bronze {
  background: #dba278;
  color: #3a1b07;
}

.tooltip-name {
  font-size: 15px;
  font-weight: 700;
}

.tooltip-role {
  margin-left: auto;
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid var(--edge);
  color: color-mix(in srgb, var(--ink) 80%, transparent);
}

.tooltip-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  margin: 0;
}

.tooltip-field {
  min-width: 0;
}

.tooltip-field dt {
  font-size: 11.5px;
  color: color-mix(in srgb, var(--ink) 62%, transparent);
  margin-bottom: 2px;
}

.tooltip-field dd {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  word-break: break-all;
}

.tooltip-field dd.tabular {
  font-variant-numeric: tabular-nums;
}

.tooltip-field dd.strong {
  color: var(--accent);
  font-weight: 700;
}

.rank-loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 0;
}

.loading-text {
  margin: 0 0 4px;
  font-size: 13px;
  color: color-mix(in srgb, var(--ink) 70%, transparent);
}

.skeleton-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 10px;
}

.skeleton-rank {
  width: 42px;
  height: 24px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--ink) 12%, transparent);
}

.skeleton-bar {
  height: 34px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ink) 12%, transparent);
  animation: pulse 1.4s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: .45; }
  50% { opacity: .9; }
}

.rank-state {
  text-align: center;
  padding: 36px 16px;
  color: color-mix(in srgb, var(--ink) 76%, transparent);
}

.rank-state p {
  margin: 0 0 12px;
  font-size: 14.5px;
}

.state-btn {
  padding: 7px 18px;
  border-radius: 999px;
  border: 1px solid var(--accent);
  background: transparent;
  color: var(--accent);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.state-btn:hover {
  background: var(--accent);
  color: var(--on-accent);
}

@media (max-width: 640px) {
  .rank-row {
    gap: 10px;
    padding: 8px 10px;
  }

  .rank-num {
    flex: 0 0 34px;
    font-size: 12px;
  }

  .mobile-track {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .mobile-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }

  .mobile-bar-rail {
    width: 100%;
    height: 12px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--ink) 9%, transparent);
    overflow: hidden;
  }

  .mobile-bar {
    width: calc(100% * var(--bar-frac));
    height: 100%;
    padding: 0;
    border-radius: 999px;
  }

  .member-name {
    font-size: 13px;
  }

  .member-dept,
  .self-tag {
    font-size: 10.5px;
    padding: 1px 6px;
  }

  .rank-hours {
    font-size: 13px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rank-bar,
  .rank-row,
  .rank-race-move,
  .rank-race-enter-active,
  .rank-race-leave-active,
  .tooltip-pop-enter-active,
  .tooltip-pop-leave-active,
  .scope-btn,
  .dept-pill {
    transition: none;
    transition-delay: 0ms;
  }

  .skeleton-bar,
  .rank-race-enter-active .rank-bar {
    animation: none;
  }
}
</style>
