export const POKEMON_MAX_ID = 1025

export const POKEMON_PREVIEW_OPTIONS = {
  '': '正常抽取',
  normal: '普通伙伴',
  rare: '珍稀伙伴',
  legendary: '传说宝可梦',
  mythical: '幻兽',
  shiny: '闪光异色'
}

// Curated iconic starters, final evolutions, pseudo-legendaries, and fan favorites.
const CURATED_RARE_IDS = new Set([
  1, 3, 4, 6, 7, 9,
  25, 59, 94, 130, 131, 133, 143, 149,
  152, 154, 155, 157, 158, 160,
  197, 212, 248,
  252, 254, 255, 257, 258, 260,
  282, 350, 359, 373, 376,
  387, 389, 390, 392, 393, 395,
  445, 448,
  495, 497, 498, 500, 501, 503,
  571, 635, 637,
  650, 652, 653, 655, 656, 658,
  700, 706,
  722, 724, 725, 727, 728, 730,
  778, 784,
  810, 812, 813, 815, 816, 818,
  887,
  906, 908, 909, 911, 912, 914,
  937, 959, 998
])

export const HABITAT_SCENES = {
  meadow: { key: 'meadow', label: '林间草地', encounter: '今日在林间遇见' },
  coast: { key: 'coast', label: '海滨水岸', encounter: '今日在水岸遇见' },
  mountain: { key: 'mountain', label: '暖阳山谷', encounter: '今日在山谷遇见' },
  sky: { key: 'sky', label: '晴空云海', encounter: '今日在云端遇见' },
  astral: { key: 'astral', label: '星空秘境', encounter: '今日在星海遇见' },
  town: { key: 'town', label: '暖色街景', encounter: '今日在街角遇见' }
}

const FALLBACK_HABITATS = ['meadow', 'coast', 'mountain', 'sky', 'town']

const API_HABITAT_MAP = {
  forest: 'meadow',
  grassland: 'meadow',
  'waters-edge': 'coast',
  sea: 'coast',
  mountain: 'mountain',
  'rough-terrain': 'mountain',
  urban: 'town',
  rare: 'astral',
  cave: 'astral'
}

const COLOR_HABITAT_MAP = {
  green: 'meadow',
  blue: 'coast',
  red: 'mountain',
  brown: 'mountain',
  gray: 'mountain',
  white: 'sky',
  pink: 'sky',
  yellow: 'sky',
  purple: 'astral',
  black: 'astral'
}

const PREVIEW_DRAWS = {
  normal: { id: 54, shiny: false, curatedRare: false, forcedTier: 'normal', defaultHabitat: 'coast' },
  rare: { id: 25, shiny: false, curatedRare: true, forcedTier: 'rare', defaultHabitat: 'meadow' },
  legendary: { id: 384, shiny: false, curatedRare: false, forcedTier: 'legendary', defaultHabitat: 'astral' },
  mythical: { id: 151, shiny: false, curatedRare: false, forcedTier: 'mythical', defaultHabitat: 'astral' },
  shiny: { id: 384, shiny: true, curatedRare: false, forcedTier: 'legendary', defaultHabitat: 'astral' }
}

const SPECIES_CACHE_PREFIX = 'pokemon_species_v2_'
const SPECIES_API_BASE = 'https://pokeapi.co/api/v2/pokemon-species/'
const SPECIES_TIMEOUT_MS = 8000

function fnv1a32(input) {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x85ebca6b)
  hash ^= hash >>> 13
  return hash >>> 0
}

export function formatDateKey(date = new Date()) {
  const target = date instanceof Date ? date : new Date(date)
  const year = target.getFullYear()
  const month = String(target.getMonth() + 1).padStart(2, '0')
  const day = String(target.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function drawDailyPokemon(userId, date = new Date(), previewMode = '') {
  const dateKey = formatDateKey(date)
  if (previewMode && Object.hasOwn(PREVIEW_DRAWS, previewMode)) {
    return { ...PREVIEW_DRAWS[previewMode], dateKey }
  }
  const seed = `${String(userId ?? '').trim()}:${dateKey}`
  const idHash = fnv1a32(`id|${seed}`)
  const shinyHash = fnv1a32(`shiny|${seed}`)
  const id = (idHash % POKEMON_MAX_ID) + 1
  const shiny = shinyHash % 50 === 0
  return {
    id,
    dateKey,
    shiny,
    curatedRare: CURATED_RARE_IDS.has(id),
    forcedTier: ''
  }
}

export function artworkUrls(id, shiny = false) {
  const variant = shiny ? 'shiny/' : ''
  return [
    `https://fastly.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${variant}${id}.png`,
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${variant}${id}.png`
  ]
}

function readSpeciesCache(id) {
  try {
    const raw = localStorage.getItem(`${SPECIES_CACHE_PREFIX}${id}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && parsed.name ? parsed : null
  } catch {
    return null
  }
}

function writeSpeciesCache(id, species) {
  try {
    localStorage.setItem(`${SPECIES_CACHE_PREFIX}${id}`, JSON.stringify(species))
  } catch {
    return
  }
}

function pickLocalizedValue(entries, field, languages) {
  if (!Array.isArray(entries)) return ''
  for (const lang of languages) {
    const target = lang.toLowerCase()
    const match = entries.find(entry => entry?.language?.name?.toLowerCase() === target && entry?.[field])
    if (match) return match[field]
  }
  return ''
}

function cleanFlavorText(text) {
  return String(text || '')
    .replace(/[\r\n\f]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function pickFlavorText(entries, languages) {
  if (!Array.isArray(entries)) return ''
  for (const lang of languages) {
    const target = lang.toLowerCase()
    for (const entry of entries) {
      if (entry?.language?.name?.toLowerCase() !== target) continue
      const cleaned = cleanFlavorText(entry.flavor_text)
      if (cleaned) return cleaned
    }
  }
  return ''
}

export async function fetchPokemonSpecies(id, signal) {
  const cached = readSpeciesCache(id)
  if (cached) return cached

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), SPECIES_TIMEOUT_MS)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }

  try {
    const response = await fetch(`${SPECIES_API_BASE}${id}`, {
      signal: controller.signal,
      referrerPolicy: 'no-referrer'
    })
    if (!response.ok) throw new Error(`PokeAPI HTTP ${response.status}`)
    const json = await response.json()
    const fallbackName = `#${String(id).padStart(4, '0')}`
    const species = {
      name: pickLocalizedValue(json.names, 'name', ['zh-hans', 'zh-hant', 'en']) || fallbackName,
      genus: pickLocalizedValue(json.genera, 'genus', ['zh-hans', 'zh-hant']),
      flavorText: pickFlavorText(json.flavor_text_entries, ['zh-hans', 'zh-hant']),
      habitat: json.habitat?.name?.toLowerCase() || '',
      color: json.color?.name?.toLowerCase() || '',
      isLegendary: Boolean(json.is_legendary),
      isMythical: Boolean(json.is_mythical)
    }
    writeSpeciesCache(id, species)
    return species
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', onAbort)
  }
}

export function resolveRarity(draw, species = null) {
  let tier = 'normal'
  let label = '今日伙伴'
  if (draw.forcedTier === 'mythical' || species?.isMythical) {
    tier = 'mythical'
    label = '幻兽'
  } else if (draw.forcedTier === 'legendary' || species?.isLegendary) {
    tier = 'legendary'
    label = '传说'
  } else if (draw.forcedTier === 'rare' || draw.curatedRare) {
    tier = 'rare'
    label = '珍稀'
  }
  const shiny = Boolean(draw.shiny)
  const isHighlight = Boolean(shiny || tier === 'legendary' || tier === 'mythical')
  return { tier, label, shiny, isHighlight }
}

export function resolveHabitat(draw, species = null) {
  let key
  if (
    draw.forcedTier === 'legendary' ||
    draw.forcedTier === 'mythical' ||
    species?.isLegendary ||
    species?.isMythical
  ) {
    key = 'astral'
  } else if (species?.habitat && API_HABITAT_MAP[species.habitat]) {
    key = API_HABITAT_MAP[species.habitat]
  } else if (species?.color && COLOR_HABITAT_MAP[species.color]) {
    key = COLOR_HABITAT_MAP[species.color]
  } else if (draw.defaultHabitat && HABITAT_SCENES[draw.defaultHabitat]) {
    key = draw.defaultHabitat
  } else {
    key = FALLBACK_HABITATS[Math.abs(Number(draw.id) || 0) % FALLBACK_HABITATS.length]
  }
  return HABITAT_SCENES[key]
}
