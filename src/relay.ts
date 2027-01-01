import { localDay, todayProgress, weekVisits, type State } from './model.ts'

export type RelayView = {
  name: string; mine: number; peer: number; mineDone: boolean; peerDone: boolean; hidden: boolean; line: string
}

/** The week's relay as two lanes from 0 to 1. Sets move a lane. A saved visit of any length finishes it. */
export function relayView(state: State, today = localDay()): RelayView {
  const pair = state.pair
  const name = pair?.peer?.name ?? 'Your friend'
  const mineDone = weekVisits(state.visits.filter(visit => visit.day >= (pair?.since ?? '')), today) > 0
  const peerDone = weekVisits(pair?.peerVisits ?? [], today) > 0
  const own = todayProgress(state, today)
  // The count is a fact about today's sets. It never says whether my friend is training at this moment.
  const live = !pair?.left && pair?.peerToday?.day === today ? pair.peerToday : undefined
  const part = (done = 0, total = 0) => total ? Math.min(1, done / total) : 0
  const mine = mineDone ? 1 : part(own.done, own.total)
  const peer = peerDone ? 1 : part(live?.done, live?.total)
  const hidden = pair?.peerSharing === 'Private'
  const line = !pair?.peer ? 'Your lane moves with every set. Invite a friend to fill the other one.'
    : mineDone && peerDone ? 'This week’s relay is complete. A new one starts Monday.'
    : pair.left ? name + ' left this relay.'
    : mineDone && hidden ? 'Your half is done. ' + name + ' keeps visits private.'
    : mineDone ? 'You passed the baton. ' + name + ' has until Sunday, any workout counts.'
    : peerDone ? name + ' finished their half. The baton is yours, whenever you’re ready.'
    : peer > 0 ? name + ' has completed ' + Math.round(peer * 100) + '% of today’s workout.'
    : 'One visit each by Sunday. Short ones count.'
  return { name, mine, peer, mineDone, peerDone, hidden, line }
}

