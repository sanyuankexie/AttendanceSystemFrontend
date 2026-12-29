<template>
  <div v-if="weather !== 'clear'" class="weather" :class="weather" aria-hidden="true">
    <i v-for="n in count" :key="n" :style="particle(n)" />
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ weather: { type: String, required: true } })
const count = computed(() => ({ rain: 64, snow: 44, storm: 104 })[props.weather] || 0)

// Fixed positions keep the pattern stable while the clock updates.
function particle(n) {
  const snow = props.weather === 'snow'
  const depth = ((n * 31) % 47) / 47
  return {
    left: ((n * 61.8) % 110) + '%',
    opacity: 0.26 + 0.65 * depth,
    animationDelay: -(n * 1.37) + 's',
    animationDuration: (snow ? 12 - 6 * depth : 1.4 - 0.72 * depth) + 's',
    '--size': (snow ? 2 + 4 * depth : 11 + 17 * depth) + 'px'
  }
}
</script>

<style scoped>
.weather {
  position: absolute;
  inset: 0 0 auto;
  height: var(--scene-height);
  overflow: hidden;
  pointer-events: none;
  z-index: -1;
  mask-image: linear-gradient(#fff 68%, transparent);
  background: linear-gradient(165deg, #42618a55, #aac6d11f);
  backdrop-filter: saturate(.63);
}
.weather::before {
  content: '';
  position: absolute;
  inset: 0 -40%;
  background:
    radial-gradient(ellipse 28% 24% at 28% 29%, #edf6ff9c, transparent),
    radial-gradient(ellipse 40% 30% at 78% 42%, #dee9faa6, transparent);
  animation: drift 34s ease-in-out infinite alternate;
}
.fog::before {
  background:
    radial-gradient(ellipse 40% 19% at 20% 68%, #edf6ffdf, transparent),
    radial-gradient(ellipse 50% 28% at 76% 58%, #ecf5ffe6, transparent),
    linear-gradient(transparent, #e7f4ff9c);
}
.storm { background-color: #27446850; }
.night .weather::before { opacity: .29; }
.weather i {
  position: absolute;
  top: -30px;
  width: 1px;
  height: var(--size);
  background: linear-gradient(transparent, white);
  animation: rain linear infinite;
}
.snow i {
  width: var(--size);
  border-radius: 50%;
  background: white;
  box-shadow: 0 0 5px #ffffff90;
  animation-name: snow;
}
@keyframes drift { from { transform: translateX(-12%); } to { transform: translateX(12%); } }
@keyframes rain {
  from { transform: rotate(12deg); }
  to { transform: translate(-10vw, calc(var(--scene-height) + 45px)) rotate(12deg); }
}
@keyframes snow {
  0% { transform: translateX(-5vw); }
  50% { transform: translate(-1vw, calc(var(--scene-height) / 2)); }
  100% { transform: translate(-6vw, calc(var(--scene-height) + 40px)); }
}
@media (prefers-reduced-motion: reduce) {
  .weather::before, .weather i { animation-play-state: paused; }
}
</style>
