<template>
  <div
    class="pokemon-card"
    :class="[rarity.tier, { shiny: rarity.shiny }]"
    data-testid="pokemon-card"
    :data-tier="rarity.tier"
    :data-shiny="String(rarity.shiny)"
    :data-habitat="habitat.key"
  >
    <div class="scene" :class="'scene-' + habitat.key" :style="{ '--habitat-bg': `url(${habitatBg})` }">
      <div class="backdrop" aria-hidden="true"></div>
      <div class="caption">
        <div class="eyebrow">{{ habitat.encounter }}</div>
        <strong class="pokemon-name">{{ displayName }}</strong>
        <div class="index">
          <span v-if="showDexNumber" class="dex-number">{{ formattedId }}</span>
          <span>{{ species?.genus }}</span>
        </div>
        <div v-if="rarity.tier !== 'normal' || rarity.shiny" class="special">
          <span v-if="rarity.shiny">✦ 闪光</span>
          <span v-if="rarity.tier !== 'normal'">{{ rarity.label }}</span>
        </div>
      </div>
      <div class="portrait">
        <div v-if="artReady" class="ground-shadow" aria-hidden="true"></div>
        <svg v-if="!artReady" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="40" fill="#fff" fill-opacity=".55" />
          <path d="M10 50a40 40 0 0 1 80 0Z" fill="currentColor" opacity=".6" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="3"/>
          <path d="M10 50h80" stroke="currentColor" stroke-width="4"/>
          <circle cx="50" cy="50" r="12" fill="var(--base)" stroke="currentColor" stroke-width="4"/>
          <circle cx="50" cy="50" r="6" fill="currentColor" opacity=".45"/>
        </svg>
        <img v-if="!imgFailed && currentArtworkUrl" :key="currentArtworkUrl"
          :src="currentArtworkUrl" alt="" referrerpolicy="no-referrer"
          :class="{ ready: artReady }" @load="artReady = true" @error="handleImageError" />
      </div>
    </div>
    <p class="flavor-text">{{ descriptionText }}</p>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  artworkUrls,
  drawDailyPokemon,
  fetchPokemonSpecies,
  formatDateKey,
  resolveHabitat,
  resolveRarity
} from './pokemon.js'
import meadowBg from '../assets/habitats/meadow.webp'
import coastBg from '../assets/habitats/coast.webp'
import mountainBg from '../assets/habitats/mountain.webp'
import skyBg from '../assets/habitats/sky.webp'
import astralBg from '../assets/habitats/astral.webp'
import townBg from '../assets/habitats/town.webp'

const HABITAT_IMAGES = {
  meadow: meadowBg,
  coast: coastBg,
  mountain: mountainBg,
  sky: skyBg,
  astral: astralBg,
  town: townBg
}

const props = defineProps({
  userId: { type: String, required: true },
  date: { type: Date, default: () => new Date() },
  previewMode: { type: String, default: '' }
})

const emit = defineEmits(['highlight'])

const draw = ref(drawDailyPokemon(props.userId, props.date, props.previewMode))
const species = ref(null)
const loading = ref(false)
const artReady = ref(false)
const imgIndex = ref(0)
const imgFailed = ref(false)

let controller = null
let drawSequence = 0

const rarity = computed(() => resolveRarity(draw.value, species.value))
const habitat = computed(() => resolveHabitat(draw.value, species.value))
const habitatBg = computed(() => HABITAT_IMAGES[habitat.value.key] || meadowBg)
const formattedId = computed(() => `#${String(draw.value.id).padStart(4, '0')}`)
const displayName = computed(() => species.value?.name || '神秘伙伴')
const showDexNumber = computed(() => displayName.value !== formattedId.value)
const descriptionText = computed(() => {
  if (species.value?.flavorText) return species.value.flavorText
  if (species.value?.name) return '今天，和' + displayName.value + '一起学习吧。'
  return loading.value ? '正在读取图鉴档案…' : '今日同行伙伴已就位，祝学习顺利。'
})

const candidateUrls = computed(() => artworkUrls(draw.value.id, draw.value.shiny))
const currentArtworkUrl = computed(() => candidateUrls.value[imgIndex.value] || '')

function handleImageError() {
  if (imgIndex.value + 1 < candidateUrls.value.length) {
    imgIndex.value += 1
  } else {
    imgFailed.value = true
  }
}

watch(
  [() => props.userId, () => props.previewMode, () => formatDateKey(props.date)],
  async ([userId, previewMode]) => {
    controller?.abort()
    controller = new AbortController()
    const seq = ++drawSequence

    const nextDraw = drawDailyPokemon(userId, props.date, previewMode)
    draw.value = nextDraw
    species.value = null
    artReady.value = false
    imgIndex.value = 0
    imgFailed.value = false
    loading.value = true

    let highlighted = false
    const emitHighlightOnce = currentRarity => {
      if (highlighted || !currentRarity.isHighlight) return
      highlighted = true
      emit('highlight', currentRarity.shiny ? 'shiny' : 'legendary')
    }

    emitHighlightOnce(resolveRarity(nextDraw, null))

    try {
      const data = await fetchPokemonSpecies(nextDraw.id, controller.signal)
      if (seq !== drawSequence) return
      species.value = data
      emitHighlightOnce(resolveRarity(nextDraw, data))
    } catch {
      if (seq !== drawSequence) return
    } finally {
      if (seq === drawSequence) loading.value = false
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  controller?.abort()
})
</script>

<style scoped>
.pokemon-card {
  --tint: var(--accent);
  background: var(--base);
  color: var(--ink);
}
.rare { --tint: #459e8b; }
.legendary { --tint: #e5a43a; }
.mythical { --tint: #ce7cbe; }
.shiny { --tint: #f9c551; }
.scene {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  align-items: center;
  grid-template-columns: 52% 48%;
  min-height: 204px;
  color: #103451;
}
.backdrop {
  position: absolute;
  inset: 0;
  z-index: -2;
  background: var(--habitat-bg) center right / cover no-repeat;
  transform: scale(1.02);
}
.scene::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    linear-gradient(
      to right,
      rgb(246 251 255 / .84) 0%,
      rgb(246 251 255 / .52) 44%,
      rgb(246 251 255 / .1) 74%,
      transparent 100%
    ),
    linear-gradient(to top, var(--base) 0%, transparent 18%);
}
.scene .eyebrow { color: #006b82; }
.scene .special span {
  background: color-mix(in srgb, var(--tint) 24%, #f4fafd);
  color: #103451;
}
.scene-astral {
  color: #f3f8ff;
}
.scene-astral::after {
  background:
    linear-gradient(
      to right,
      rgb(22 33 66 / .76) 0%,
      rgb(22 33 66 / .46) 44%,
      rgb(22 33 66 / .08) 76%,
      transparent 100%
    ),
    linear-gradient(to top, color-mix(in srgb, var(--base) 70%, transparent) 0%, transparent 14%);
}
.scene-astral .eyebrow { color: #a8e4ff; }
.scene-astral .special span {
  background: color-mix(in srgb, var(--tint) 34%, rgb(20 30 60 / .72));
  color: #fff6dc;
  border: 1px solid color-mix(in srgb, var(--tint) 58%, transparent);
}
:global(.campus.night) .scene:not(.scene-astral) .backdrop {
  filter: brightness(.93) saturate(1.02);
}
:global(.campus.night) .scene:not(.scene-astral)::after {
  background: linear-gradient(
    to right,
    rgb(244 249 253 / .82) 0%,
    rgb(244 249 253 / .48) 44%,
    rgb(244 249 253 / .08) 74%,
    transparent 100%
  );
  box-shadow: inset 0 -1px 0 rgb(255 255 255 / .16);
}
.caption { padding: 22px 0 18px clamp(18px, 6vw, 30px); overflow-wrap: anywhere; }
.eyebrow { font-size: 12.5px; font-weight: 600; letter-spacing: .12em; }
.pokemon-name { display: block; margin: 7px 0 5px; font-size: clamp(24px, 6vw, 34px); line-height: 1.22; }
.index, .special { display: flex; gap: 3px 8px; flex-wrap: wrap; font-size: 12.5px; }
.index { opacity: .8; }
.dex-number { font-variant-numeric: tabular-nums; letter-spacing: .04em; opacity: .64; }
.special { margin-top: 10px; font-weight: 700; }
.special span { padding: 2px 9px; border-radius: 12px; }
.portrait {
  position: relative;
  display: grid;
  place-items: center;
  width: 96%;
  aspect-ratio: 1;
}
.ground-shadow {
  position: absolute;
  bottom: 7%;
  width: 66%;
  height: 16px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgb(16 36 58 / .28), transparent 72%);
  filter: blur(2px);
  pointer-events: none;
}
.scene-astral .ground-shadow {
  background: radial-gradient(ellipse, rgb(120 185 255 / .24), transparent 72%);
}
.portrait img, .portrait svg { position: absolute; width: 92%; height: 92%; object-fit: contain; }
.portrait svg { width: 58%; color: var(--accent); }
.scene-astral .portrait svg { color: #b7e5ff; }
.portrait img { opacity: 0; filter: drop-shadow(0 8px 10px #1728382e); transition: opacity .22s ease; }
.portrait img.ready { opacity: 1; }
.flavor-text { padding: 14px clamp(18px, 6vw, 30px) 20px; line-height: 1.75; font-size: 14px; overflow-wrap: anywhere; }
@media (max-width: 480px) {
  .scene { min-height: 174px; }
  .index { font-size: 12px; }
}
</style>
