import { formatDateKey } from './pokemon.js'

const seen = new Map()

// Keep only the last celebration date per student and occasion.
export function claimCelebration(userId, occasion, date = new Date()) {
  const start = new Date(date)
  if (occasion === 'weekly') start.setDate(start.getDate() - (start.getDay() + 6) % 7)
  const period = formatDateKey(start)
  const key = `attendance:confetti:${occasion}:${userId}`
  if (seen.get(key) === period) return false
  try {
    if (localStorage.getItem(key) === period) return false
    localStorage.setItem(key, period)
  } catch {
    // Storage may be unavailable. Keep deduplication within this page.
  }
  seen.set(key, period)
  return true
}

export function crossedWeeklyGoal(total, session) {
  const hours = Math.round(Number(total) * 100)
  const added = Math.round(Number(session) * 100)
  return Number.isFinite(hours) && Number.isFinite(added) &&
    hours >= 1800 && added > 0 && hours - added < 1800
}
