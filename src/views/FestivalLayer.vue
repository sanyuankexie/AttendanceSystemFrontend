<template>
  <div v-if="meta" class="festival-layer" :class="[festival, { compact }]" :data-festival="festival">
    <svg v-for="side in (compact ? 1 : 2)" :key="side" viewBox="0 0 140 150"
      :class="side === 1 ? 'left' : 'right'" aria-hidden="true">
      <path v-if="festival !== 'newyear'" class="thread" d="M0 0 Q70 19 140 0" fill="none" stroke="#e9ba66" stroke-width="3"/>
      <template v-if="festival === 'spring'">
        <g v-for="n in 2" :key="n" :transform="n === 1 ? 'translate(45 63)' : 'translate(108 38) scale(.62)'">
          <path :d="n === 1 ? 'M0 -54V-25' : 'M0 -50V-25'" stroke="#ac482c" stroke-width="2"/>
          <path d="M0 22V60M-3 38L-5 60M3 38L5 60" stroke="#ca402c" stroke-width="3"/>
          <circle cy="32" r="4" fill="#ffcd66"/>
          <ellipse rx="35" ry="26" fill="#c43127"/>
          <ellipse rx="27" ry="26" fill="#eb4d33"/>
          <ellipse rx="15" ry="26" fill="#ff7642"/>
          <path d="M-12 -24Q-40 0 -12 24M12 -24Q40 0 12 24M0 -24V24" fill="none" stroke="#ffdd8e" opacity=".72"/>
          <path d="M-13 -24H13M-13 24H13" stroke="#7c372a" stroke-width="7"/>
          <path d="M-13 -21H13M-13 21H13" stroke="#ffd884" stroke-width="3"/>
        </g>
      </template>
      <template v-else-if="festival === 'christmas'">
        <g v-for="n in 3" :key="n" :transform="['translate(28 44) scale(.6)', 'translate(72 90)', 'translate(116 35) scale(.48)'][n-1]">
          <path :d="['M0 -64V-26', 'M0 -80V-26', 'M0 -61V-26'][n-1]" stroke="#fce9ae" stroke-width="2"/>
          <rect x="-7" y="-31" width="14" height="10" rx="2" fill="#dba355"/>
          <circle r="24" :fill="['#307668','#c44846','#dfaa45'][n-1]"/>
          <path d="M-17 -8Q-14 -16 -7 -17" stroke="white" stroke-width="4" stroke-linecap="round" opacity=".55" fill="none"/>
          <path v-for="i in 6" :key="i" :transform="'rotate('+ i*60 +')'" d="M0 0V15M-4 7L0 11L4 7" fill="none" stroke="#fff4d6" stroke-width="1.6"/>
        </g>
      </template>
      <template v-else>
        <g v-for="n in 2" :key="n" :transform="n === 1 ? 'translate(57 67)' : 'translate(113 110) scale(.44)'">
          <g v-for="i in 16" :key="i" :transform="'rotate('+ i*22.5 +')'" stroke-linecap="round">
            <path :d="i%2 ? 'M0 12Q2 30 0 41' : 'M0 9V31'" :stroke="i%2 ? '#ffca5c' : '#fff4d5'" stroke-width="3"/>
            <circle :cy="i%2 ? 51 : 39" r="2.5" fill="#fff4d5"/>
          </g>
          <path d="M0 -12L3 -3L12 0L3 3L0 12L-3 3L-12 0L-3 -3Z" fill="#fff9d4"/>
        </g>
      </template>
    </svg>
    <span>{{ meta.badge }}</span>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { FESTIVAL_META } from './festival.js'

const props = defineProps({
  festival: { type: String, default: '' },
  compact: Boolean
})
const meta = computed(() => FESTIVAL_META[props.festival])
</script>

<style scoped>
.festival-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: flex;
  justify-content: center;
  align-items: flex-end;
  padding-bottom: clamp(16px, 3svh, 36px);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: .18em;
}
svg {
  position: absolute;
  top: 0;
  width: clamp(70px, 11vw, 152px);
  filter: drop-shadow(0 3px 5px #83422328);
}
.left { left: 17%; }
.right { right: 17%; transform: scaleX(-1); }
.newyear svg { top: 24%; filter: drop-shadow(0 1px 3px #b1662b88); }
.festival-layer.compact {
  position: static;
  align-self: stretch;
  align-items: center;
  margin-left: auto;
  padding: 0;
  gap: 6px;
  font-size: 13px;
  letter-spacing: .08em;
}
.compact svg { position: static; align-self: flex-start; width: 48px; }
.compact.newyear svg { align-self: center; }
@media (max-width: 900px) {
  .left { left: 24%; }
  .right { right: 14%; }
}
@media (max-width: 740px) {
  .festival-layer:not(.compact) { inset: 64px -16px 0; padding-bottom: 12px; font-size: 12px; overflow: hidden; }
  svg { width: min(18vw, 88px); }
  .left { left: 0; }
  .right { right: 0; }
  .newyear svg { top: 10%; }
}
@media (max-height: 620px) {
  .festival-layer:not(.compact) span { display: none; }
  .festival-layer:not(.compact) svg { width: min(17vw, 88px); }
}
@media (max-width: 390px) {
  .compact span { display: none; }
}
</style>
