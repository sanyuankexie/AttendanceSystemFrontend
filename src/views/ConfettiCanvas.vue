<template>
  <canvas
    ref="canvasRef"
    class="confetti-canvas"
    aria-hidden="true"
    data-testid="confetti-canvas"
    :data-burst-count="burstCount"
    :data-last-kind="lastKind"
  />
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const PALETTES = {
  milestone: ['#00899f', '#e7b552', '#ea7b6e', '#58b4e3', '#a38ed8', '#42b8a6'],
  legendary: ['#8f67e8', '#c6a4ff', '#f3c75f', '#ffe89c', '#7ed3fc', '#b7ecff'],
  shiny: ['#f5c95d', '#ffe8a3', '#fff4d2', '#4fd4e8', '#9befff', '#d9a441']
}

const MAX_PARTICLES = 360

const canvasRef = ref(null)
const burstCount = ref(0)
const lastKind = ref('')

let ctx = null
let particles = []
let rafId = 0
let lastFrame = 0
let viewWidth = 0
let viewHeight = 0

function random(min, max) {
  return min + Math.random() * (max - min)
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function resize() {
  const canvas = canvasRef.value
  if (!canvas || !ctx) return
  viewWidth = window.innerWidth
  viewHeight = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.max(1, Math.round(viewWidth * dpr))
  canvas.height = Math.max(1, Math.round(viewHeight * dpr))
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function spawnMilestone() {
  const colors = PALETTES.milestone
  const perSide = 45
  const originY = viewHeight * 0.68
  const power = Math.min(Math.max(viewWidth, viewHeight), 1200)

  for (let side = 0; side < 2; side++) {
    const isLeft = side === 0
    const originX = isLeft ? -8 : viewWidth + 8
    for (let i = 0; i < perSide; i++) {
      const spread = random(-0.42, 0.36)
      const angle = isLeft ? -Math.PI * 0.28 + spread : -Math.PI * 0.72 - spread
      const speed = random(0.45, 1.05) * power * 0.82
      const isRibbon = Math.random() < 0.78
      particles.push({
        x: originX + random(-6, 6),
        y: originY + random(-24, 24),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - random(80, 210),
        gravity: random(560, 760),
        drag: random(0.978, 0.988),
        color: pick(colors),
        shape: isRibbon ? 'ribbon' : 'circle',
        w: isRibbon ? random(7, 13) : random(4, 7),
        h: isRibbon ? random(4, 6.5) : random(4, 7),
        rotation: random(0, Math.PI * 2),
        rotSpeed: random(-7, 7),
        tilt: random(0, Math.PI * 2),
        tiltSpeed: random(5, 11),
        swayAmp: random(18, 52),
        swayFreq: random(2.5, 5.2),
        swayPhase: random(0, Math.PI * 2),
        twinkleSpeed: 0,
        twinklePhase: 0,
        age: 0,
        life: random(2.4, 3.1)
      })
    }
  }
}

function spawnLegendary() {
  const colors = PALETTES.legendary
  const count = 65
  const cx = viewWidth * 0.5
  const cy = viewHeight * 0.32
  const scale = Math.min(viewWidth, viewHeight)

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + random(-0.08, 0.08)
    const outerRing = i % 2 === 0
    const speed = (outerRing ? random(0.36, 0.68) : random(0.16, 0.38)) * Math.max(scale, 540)
    const isStar = Math.random() < 0.55
    particles.push({
      x: cx + random(-14, 14),
      y: cy + random(-14, 14),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - random(20, 90),
      gravity: random(260, 390),
      drag: random(0.968, 0.982),
      color: pick(colors),
      shape: isStar ? 'star' : 'ribbon',
      w: isStar ? random(6, 11) : random(8, 14),
      h: isStar ? random(6, 11) : random(3.5, 5.5),
      rotation: random(0, Math.PI * 2),
      rotSpeed: random(-5.5, 5.5),
      tilt: random(0, Math.PI * 2),
      tiltSpeed: isStar ? random(1.5, 3.5) : random(5, 9),
      swayAmp: random(8, 24),
      swayFreq: random(2, 4),
      swayPhase: random(0, Math.PI * 2),
      twinkleSpeed: isStar ? random(6, 11) : 0,
      twinklePhase: random(0, Math.PI * 2),
      age: 0,
      life: random(2.4, 3.0)
    })
  }
}

function spawnShiny() {
  const colors = PALETTES.shiny
  const count = 75
  const cx = viewWidth * 0.5
  const cy = viewHeight * 0.34
  const scale = Math.min(viewWidth, viewHeight)

  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2)
    const speed = random(0.14, 0.62) * Math.max(scale, 500)
    const isSparkle = Math.random() < 0.6
    particles.push({
      x: cx + random(-24, 24),
      y: cy + random(-20, 20),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - random(30, 100),
      gravity: random(170, 280),
      drag: random(0.962, 0.978),
      color: pick(colors),
      shape: isSparkle ? 'sparkle' : 'diamond',
      w: isSparkle ? random(6, 12) : random(5, 9),
      h: isSparkle ? random(6, 12) : random(7, 12),
      rotation: random(0, Math.PI * 2),
      rotSpeed: random(-4, 4),
      tilt: random(0, Math.PI * 2),
      tiltSpeed: random(2, 5),
      swayAmp: random(6, 18),
      swayFreq: random(2, 3.8),
      swayPhase: random(0, Math.PI * 2),
      twinkleSpeed: random(10, 18),
      twinklePhase: random(0, Math.PI * 2),
      age: 0,
      life: random(2.3, 3.0)
    })
  }
}

function drawStar(radius) {
  const inner = radius * 0.44
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : inner
    const a = (i * Math.PI) / 5 - Math.PI / 2
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fill()
}

function drawSparkle(radius) {
  const inner = radius * 0.28
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : inner
    const a = (i * Math.PI) / 4
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fill()
}

function drawParticle(p, alpha) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(p.x, p.y)
  ctx.rotate(p.rotation)
  ctx.fillStyle = p.color

  if (p.shape === 'ribbon') {
    const flutter = Math.cos(p.tilt)
    ctx.scale(1, Math.abs(flutter) < 0.16 ? 0.16 : flutter)
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
  } else if (p.shape === 'circle') {
    ctx.beginPath()
    ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2)
    ctx.fill()
  } else if (p.shape === 'star') {
    drawStar(p.w * 0.58)
  } else if (p.shape === 'sparkle') {
    const pulse = 0.82 + 0.28 * Math.sin(p.age * p.twinkleSpeed + p.twinklePhase)
    ctx.scale(pulse, pulse)
    drawSparkle(p.w * 0.65)
  } else {
    ctx.beginPath()
    ctx.moveTo(0, -p.h * 0.55)
    ctx.lineTo(p.w * 0.45, 0)
    ctx.lineTo(0, p.h * 0.55)
    ctx.lineTo(-p.w * 0.45, 0)
    ctx.closePath()
    ctx.fill()
  }

  ctx.restore()
}

function tick(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05)
  lastFrame = now

  ctx.clearRect(0, 0, viewWidth, viewHeight)

  const dragStep = dt * 60
  const alive = []

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    p.age += dt
    if (p.age >= p.life) continue

    const damping = Math.pow(p.drag, dragStep)
    p.vx *= damping
    p.vy = p.vy * damping + p.gravity * dt
    p.x += (p.vx + Math.sin(p.age * p.swayFreq + p.swayPhase) * p.swayAmp) * dt
    p.y += p.vy * dt
    p.rotation += p.rotSpeed * dt
    p.tilt += p.tiltSpeed * dt

    if (p.y > viewHeight + 60) continue

    const progress = p.age / p.life
    let alpha = progress < 0.65 ? 1 : Math.max(0, 1 - (progress - 0.65) / 0.35)
    if (p.twinkleSpeed > 0) {
      alpha *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.age * p.twinkleSpeed + p.twinklePhase))
    }

    drawParticle(p, alpha)
    alive.push(p)
  }

  particles = alive
  if (particles.length > 0) {
    rafId = requestAnimationFrame(tick)
  } else {
    rafId = 0
    ctx.clearRect(0, 0, viewWidth, viewHeight)
  }
}

function fire(kind = 'milestone') {
  const burstKind = kind || 'milestone'
  burstCount.value += 1
  lastKind.value = burstKind

  if (prefersReducedMotion()) return
  if (!ctx && canvasRef.value) {
    ctx = canvasRef.value.getContext('2d')
  }
  if (!ctx) return
  if (!viewWidth || !viewHeight) resize()

  if (burstKind === 'legendary') spawnLegendary()
  else if (burstKind === 'shiny') spawnShiny()
  else spawnMilestone()

  if (particles.length > MAX_PARTICLES) {
    particles = particles.slice(particles.length - MAX_PARTICLES)
  }

  if (!rafId) {
    lastFrame = performance.now()
    rafId = requestAnimationFrame(tick)
  }
}

onMounted(() => {
  ctx = canvasRef.value?.getContext('2d') || null
  resize()
  window.addEventListener('resize', resize)
})

onUnmounted(() => {
  window.removeEventListener('resize', resize)
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
  particles = []
})

defineExpose({ fire })
</script>

<style scoped>
/* Render above Vuetify dialogs (z-index 2400). */
.confetti-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 2500;
}
</style>
