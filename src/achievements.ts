import { daysFrom, localDay, weekStart, type State, type Visit } from './model.ts'
import { trainingStreak } from './streak.ts'

export function performances(visits: Visit[]) {
  const best = new Map<string, number>()
  return visits.flatMap(visit => Object.entries(visit.log ?? {}).flatMap(([id,sets]) => {
    let record = false
    let top = 0
    for (const set of sets) {
      if (!set.done || !set.reps) continue
      const key = id + ':' + (set.kg ?? 'unweighted')
      const previous = best.get(key)
      if (previous !== undefined && set.reps > previous) record = true
      top = Math.max(top, set.reps)
    }
    for (const set of sets) {
      if (!set.done || !set.reps) continue
      const key = id + ':' + (set.kg ?? 'unweighted')
      best.set(key, Math.max(best.get(key) ?? 0, set.reps))
    }
    return [{ day: visit.day, id, sets, top, record }]
  }))
}

export const recordCount = (visits: Visit[], day: string) =>
  performances(visits).filter(entry => entry.day === day && entry.record).length

export function jointWeeks(state: State) {
  const pair = state.pair
  const mine = new Set(state.visits.filter(v => v.day >= (pair?.since ?? '')).map(v => weekStart(v.day)))
  return [...new Set(pair?.peerVisits.map(v => weekStart(v.day)))].filter(week => mine.has(week))
}

export function duoStreak(state: State, today = localDay()) {
  const wins = new Set(jointWeeks(state))
  let week = weekStart(today)
  if (!wins.has(week)) week = daysFrom(week,-7)
  let streak = 0
  while (wins.has(week)) {
    streak++
    week = daysFrom(week,-7)
  }
  return streak
}

export function rewards(state: State) {
  const days = new Set(state.visits.map(v => v.day))
  const returns = state.visits.filter(v => v.comeback).length
  const records = new Set(performances(state.visits).filter(e => e.record).map(e => e.day))
  const weeks = new Set([...days].map(weekStart))
  const met = [...weeks].filter(week => trainingStreak(state, daysFrom(week,6)).met).length
  const duo = new Set([...(state.duoWins ?? []), ...jointWeeks(state)]).size
  const xp = days.size * 50 + returns * 50 + records.size * 25 + met * 100 + duo * 75
  const badges = [
    ['Starter', days.size >= 1, 'Log one visit'],
    ['Back again', returns > 0, 'Return after a missed day'],
    ['Steady', met > 0, 'Reach a weekly target'],
    ['Stronger', records.size > 0, 'Beat a previous set'],
    ['In sync', duo > 0, 'Each log a visit in one week'],
    ['Regular', days.size >= 10, 'Show up on ten days'],
  ] as const
  return { xp, level: Math.floor(xp / 300) + 1, badges, returns, met, duo }
}
