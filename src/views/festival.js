export const FESTIVAL_OPTIONS = {
  '': '自动（按日期）',
  none: '关闭装饰',
  christmas: '圣诞节',
  newyear: '跨年 / 元旦',
  spring: '春节'
}

export const FESTIVAL_META = {
  christmas: {
    id: 'christmas',
    name: '圣诞节',
    badge: '圣诞快乐',
    greeting: '冬日平安，在花江实验室收获温暖灵感'
  },
  newyear: {
    id: 'newyear',
    name: '跨年 / 元旦',
    badge: '新年快乐',
    greeting: '新岁启程，愿今年代码少 Bug、灵感常在线'
  },
  spring: {
    id: 'spring',
    name: '春节',
    badge: '新春大吉',
    greeting: '岁岁安康，祝科协新一年万事顺意'
  }
}

// Gregorian dates for Lunar New Year Day 1 (2025 to 2040).
const SPRING_FESTIVAL_DATES = {
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
  2036: [1, 28],
  2037: [2, 15],
  2038: [2, 4],
  2039: [1, 24],
  2040: [2, 12]
}

const MS_PER_DAY = 86400000

export function detectFestival(date = new Date()) {
  const target = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(target.getTime())) return ''

  const year = target.getFullYear()
  const month = target.getMonth() + 1
  const day = target.getDate()

  if (month === 12 && (day === 24 || day === 25)) return 'christmas'
  if ((month === 12 && day === 31) || (month === 1 && day === 1)) return 'newyear'

  const spring = SPRING_FESTIVAL_DATES[year]
  if (spring) {
    // Compare UTC midnights so DST transitions cannot shift the day offset.
    const currentDay = Date.UTC(year, month - 1, day)
    const springDay = Date.UTC(year, spring[0] - 1, spring[1])
    const diffDays = (currentDay - springDay) / MS_PER_DAY
    if (diffDays >= -1 && diffDays <= 6) return 'spring'
  }

  return ''
}
