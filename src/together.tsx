import { useState, type FormEvent, type ReactNode } from 'react'
import { CalendarPlus, Clock3, Copy, Link2, LogOut, Share2, UserRoundPlus } from 'lucide-react'
import { duoStreak } from './achievements'
import { saveVisitFile } from './calendar'
import { findExercise, tips } from './content'
import {
  cheers, daysFrom, decodePacket, labelDay, labelTime, localDay, packetIssue, privacyLevels, supports, weekStart,
  type Packet, type Pair, type Sharing, type State, type Visit,
} from './model'
import { relayView } from './relay'
import type { Leaving, SyncStatus } from './relay-sync'
import { trainingStreak } from './streak'
import { Drawer, Primary } from './ui'
import { RelayTrack } from './visuals'

const sharingOptions: Record<Sharing, { label: string; detail: string }> = {
  Private: { label: 'Nothing', detail: 'Only the plan and any tip or cheer you send.' },
  Activity: { label: 'That I showed up', detail: 'Visit dates since you paired. No exercises, sets or goals.' },
  Progress: { label: 'My visits and milestones', detail: 'Visit dates, weekly target, pinned badge, new moves, short visits and returns.' },
  Duo: { label: 'My live lane', detail: 'Visits and milestones, plus how many sets you’ve done today.' },
}

type Actions = {
  onPatch: (patch: Partial<Pair>, send?: boolean) => void
  onPlan: (day: string, time: string, sharing?: Sharing, name?: string) => void
  onShare: (kind: Packet['kind']) => void
  onAccept: () => void; onTrain: () => void; onUse: (exercise: string) => void; onSuggest: (exercise: string) => void
  onImport: () => void; onLeave: () => void
}

export function Together({ state, sync, leaving, ...actions }: Actions & { state: State; sync: SyncStatus; leaving: Leaving }) {
  const [sheet, setSheet] = useState<'plan' | 'leave'>()
  const { pair } = state
  const close = () => setSheet(undefined)

  return <div className="screen-stack">
    <div className="page-title"><h1>Together</h1><p>Different workouts, equal credit.</p></div>
    {state.leaving && <section className="card stack tight" role="status">
      <h2>{leaving.failed ? 'Not fully left yet' : 'Leaving the relay'}</h2>
      <p className="muted">{leaving.failed ? 'We couldn’t confirm that your check-in was removed, so your friend may still see it. Nothing new is shared. This finishes by itself once you’re connected.'
        : 'Removing your check-in. Nothing new is shared.'}</p>
      <button className="secondary" disabled={!leaving.failed} onClick={leaving.retry}>{leaving.failed ? 'Try again now' : 'Removing…'}</button>
    </section>}
    {!pair ? <section className="card together-intro"><RelayTrack mine={.62} peer={.38} preview/>
      <h2>Run your week as a relay</h2>
      <p className="muted">Send one link. Your sets move your lane and theirs move the other. One visit each completes the week, even if one of you only had five minutes.</p>
      <Primary onClick={() => setSheet('plan')}>Invite a friend</Primary>
      <button className="text-button centered" onClick={actions.onImport}><Link2 aria-hidden />I have a friend’s link</button>
    </section> : <>
      <RelayCard state={state} sync={sync} actions={actions} onReplan={() => setSheet('plan')} onLeave={() => setSheet('leave')}/>
      {pair.peer && !pair.left && <VisitCard state={state} actions={actions} onReplan={() => setSheet('plan')}/>}
      <Suggestion state={state} onUse={actions.onUse}/>
      <More state={state} actions={actions} onLeave={() => setSheet('leave')}/>
    </>}
    {sheet === 'plan' && <PlanVisit state={state} onClose={close} onSave={(...plan) => { close(); actions.onPlan(...plan) }}/>}
    {sheet === 'leave' && <Drawer title="Leave this relay?" onClose={close}><div className="stack">
      <p className="muted">Your workouts and streak stay on this phone. Your shared check-ins are removed from the relay.</p>
      <Primary onClick={() => { close(); actions.onLeave() }}>Leave relay</Primary>
    </div></Drawer>}
  </div>
}

function RelayCard({ state, sync, actions, onReplan, onLeave }: { state: State; sync: SyncStatus; actions: Actions; onReplan: () => void; onLeave: () => void }) {
  const pair = state.pair!
  const view = relayView(state)
  const weeks = duoStreak(state)
  const waiting = pair.phase === 'reply' && !pair.peer
  const offline = sync === 'offline'
  const both = view.mineDone && view.peerDone
  const friendStatus = pair.left && !view.peerDone ? 'Left the relay' : view.hidden ? 'Keeps visits private' : laneStatus(view.peer, view.peerDone)

  // One main action, chosen from where the pair is right now.
  const [title, line, label, run] = pair.left ? [view.name + ' left this relay', 'Your visits and streak are safe. Start again with someone else any time.', 'Leave and start fresh', onLeave] as const
    : waiting ? ['Waiting for your friend', 'Send the invite. This screen updates by itself once they join.', 'Share invite', () => actions.onShare('invite')] as const
    : pair.phase === 'proposed' ? [view.name + ' picked a new time', labelDay(pair.meet.day) + ' at ' + labelTime(pair.meet.time) + '. Your workout stays your own.', 'Accept new time', actions.onAccept] as const
    : pair.phase === 'send' && offline ? ['You’re in', 'Automatic updates are off right now. Send your reply so ' + view.name + ' can see it.', 'Share acceptance', () => actions.onShare('accept')] as const
    : both ? ['You both showed up', view.line, 'Plan our next visit', onReplan] as const
    : view.mineDone ? ['Baton passed', view.line, 'Plan our next visit', onReplan] as const
    : [view.peerDone ? 'Your turn' : 'This week’s relay', view.line, state.draft ? 'Resume my workout' : 'Go to my workout', actions.onTrain] as const

  return <section className="card stack relay-panel">
    <div className="row split">
      <span className="eyebrow"><i className={'status-dot' + (sync === 'live' ? '' : ' off')} />{sync === 'live' ? 'Updates by itself' : sync === 'offline' ? 'Using links for now' : sync === 'full' ? 'This relay is full' : 'Connecting'}</span>
      {weeks > 0 && <strong className="duo-streak">{weeks} wk duo streak</strong>}
    </div>
    <div><h2>{title}</h2><p className="muted">{line}</p></div>
    <div className="lanes">
      <div className="row split small"><strong>You</strong><span>{laneStatus(view.mine, view.mineDone)}</span></div>
      <RelayTrack mine={view.mine} peer={view.peer} label={'You ' + laneStatus(view.mine, view.mineDone) + ', ' + view.name + ' ' + friendStatus}/>
      <div className="row split small"><strong>{waiting ? 'Open lane' : view.name}</strong><span>{waiting ? 'Not joined yet' : friendStatus}</span></div>
    </div>
    {pair.receivedCheer && <p className="cheer">{view.name} says “{pair.receivedCheer}”</p>}
    <Primary onClick={run}>{label}</Primary>
    {pair.peer && !pair.left && <div className="option-wrap" role="group" aria-label={'Cheer ' + view.name}>
      {cheers.map(text => <button key={text} className="secondary compact" aria-pressed={pair.reaction === text} onClick={() => actions.onPatch({ reaction: text }, sync !== 'live')}>{text}</button>)}
    </div>}
    {pair.sharing === 'Private' && <button className="secondary" onClick={() => actions.onPatch({ sharing: 'Duo' })}>Let {pair.peer ? view.name : 'my friend'} see my lane</button>}
    {offline && pair.phase === 'confirmed' && <button className="secondary" onClick={() => actions.onShare('update')}>Share update</button>}
  </section>
}

const laneStatus = (value: number, done: boolean) => done ? 'Finished' : value ? Math.round(value * 100) + '% today' : 'Not started'

function VisitCard({ state, actions, onReplan }: { state: State; actions: Actions; onReplan: () => void }) {
  const pair = state.pair!
  const past = pair.meet.day < localDay() || state.visits.some(visit => visit.day === pair.meet.day)
  const name = pair.peer!.name
  return <section className="card stack">
    <div className="row split"><h2>{past ? 'Last plan' : 'Next visit'}</h2><button className="pill" onClick={onReplan}>{past ? 'Plan again' : 'Change'}</button></div>
    <p className="row"><Clock3 aria-hidden /><strong>{labelDay(pair.meet.day)} · {labelTime(pair.meet.time)}</strong></p>
    {!past && <>
      {pair.phase === 'reply' && <div className="row split"><small>Waiting for {name} to accept.</small><button className="text-button" onClick={() => actions.onShare('invite')}>Send link</button></div>}
      <div className="segmented" role="group" aria-label="Your visit mode">
        <button aria-pressed={pair.mode === 'together'} onClick={() => actions.onPatch({ mode: 'together' })}>Same gym</button>
        <button aria-pressed={pair.mode === 'solo'} onClick={() => actions.onPatch({ mode: 'solo' })}>On my own</button>
      </div>
      <small>{pair.peerMode === 'solo' ? name + ' is training separately. It still counts.' : pair.mode === 'solo' ? 'You’re training separately. It still counts.' : 'You can take turns at one station from your workout.'}</small>
      <button className="text-button" onClick={() => saveVisitFile(pair.meet, 'Set Relay with ' + name, state.profile!.minutes)}><CalendarPlus aria-hidden />Add to calendar</button>
    </>}
  </section>
}

function Suggestion({ state, onUse }: { state: State; onUse: (exercise: string) => void }) {
  const tip = state.pair?.suggested
  if (!tip || !state.profile) return null
  const exercise = findExercise(tip.exercise)
  const possible = supports(state.profile, exercise)
  return <section className="card stack tight">
    <h2>Try {state.pair!.peer?.name}’s move</h2>
    <p>{exercise.name}</p><p className="muted small">{tips[tip.tip]}</p>
    <button className="secondary" disabled={!possible} onClick={() => onUse(exercise.id)}>Use in my next visit</button>
    {!possible && <small>This move needs equipment outside your plan.</small>}
  </section>
}

function More({ state, actions, onLeave }: { state: State; actions: Actions; onLeave: () => void }) {
  const pair = state.pair!
  const name = pair.peer?.name ?? 'Your friend'
  const sharing = pair.sharing ?? 'Private'
  const last = state.visits.at(-1)
  const today = localDay()
  const week = weekStart(today)
  const inWeek = (visit: Visit) => visit.day >= week && visit.day < daysFrom(week, 7) && visit.day >= (pair.since ?? '')
  const mine = state.visits.filter(inWeek)
  const peer = pair.peerVisits.filter(inWeek)
  const target = pair.peerWeek === week ? pair.peerTarget : undefined
  const challenges: [string, boolean][] = [
    ['Something new · a new move each', mine.some(visit => visit.discovery) && peer.some(visit => visit.discovery)],
    ['Team effort · six visits', mine.length + peer.length >= 6 && !!mine.length],
    ['Dynamic duo · same session', mine.some(visit => visit.duo === pair.id && peer.some(other => other.duo === pair.id && other.day === visit.day))],
    ['Comeback crew · return together', !!mine.length && !!peer.length && [...mine, ...peer].some(visit => visit.comeback)],
    ['Consistency · both weekly targets', !!target && peer.length >= target && trainingStreak(state).met],
  ]

  return <section className="card">
    <details><summary>Sharing and more</summary><div className="stack">
      <label className="field">What {name} can see<select aria-label="What I share" value={sharing} onChange={event => actions.onPatch({ sharing: event.target.value as Sharing })}>
        {privacyLevels.map(level => <option key={level} value={level}>{sharingOptions[level].label}</option>)}
      </select><small>{sharingOptions[sharing].detail} Food and weights are never shared. An exercise is sent only if you recommend it.</small></label>
      {pair.peer && last && <button className="text-button" onClick={() => actions.onSuggest(last.exercise)}><Share2 aria-hidden />Recommend my last move</button>}
      {pair.peer && <>
        <Fold title="Weekly challenges">
          {challenges.map(([label, won]) => <p key={label} className="small">{won ? '✓' : '○'} {label}</p>)}
          <small>Both of you need “My visits and milestones” or “My live lane”.</small>
        </Fold>
        <Month state={state} name={name}/>
      </>}
      <Fold title="Links and leaving">
        <small>Links are the backup if automatic updates are unavailable.</small>
        {pair.phase === 'confirmed' && <button className="text-button" onClick={() => actions.onShare('update')}><Link2 aria-hidden />Share an update link</button>}
        <button className="text-button" onClick={actions.onImport}><Link2 aria-hidden />Open a buddy link</button>
        <button className="text-button" onClick={onLeave}><LogOut aria-hidden />Leave this relay</button>
      </Fold>
    </div></details>
  </section>
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return <details><summary>{title}</summary><div className="stack tight">{children}</div></details>
}

function Month({ state, name }: { state: State; name: string }) {
  const [previous, setPrevious] = useState(false)
  const pair = state.pair!
  const date = new Date(localDay() + 'T12:00:00')
  date.setDate(1)
  if (previous) date.setMonth(date.getMonth() - 1)
  const month = localDay(date).slice(0, 7)
  const mine = state.visits.filter(visit => visit.day.startsWith(month) && visit.day >= (pair.since ?? ''))
  const theirs = pair.peerVisits.filter(visit => visit.day.startsWith(month))
  const both = mine.filter(visit => theirs.some(other => other.day === visit.day))
  return <Fold title="Our month together">
    <div className="row split"><strong>{date.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</strong>
      <button className="text-button" onClick={() => setPrevious(!previous)}>{previous ? 'This month' : 'Previous month'}</button></div>
    <p className="small">Your visits · {mine.length}</p>
    <p className="small">{name} · {pair.peerSharing === 'Private' ? 'Keeps visits private' : theirs.length}</p>
    <p className="small">Days you both trained · {both.length}</p>
  </Fold>
}

/** What a friend may see is asked once, in words, at the moment of pairing. Neither answer is preselected. */
function SharingChoice({ yes, no, onChoose }: { yes: string; no: string; onChoose: (sharing: Sharing) => void }) {
  return <>
    <p className="muted small">Your friend can see your lane move as you complete sets, and that you showed up. Your exercises, weights and food stay on your phone.</p>
    <Primary onClick={() => onChoose('Duo')}>{yes}</Primary>
    <button className="secondary" onClick={() => onChoose('Private')}>{no}</button>
  </>
}

function PlanVisit({ state, onSave, onClose }: { state: State; onSave: Actions['onPlan']; onClose: () => void }) {
  const { pair } = state
  const today = localDay()
  const [day, setDay] = useState(pair && daysFrom(pair.meet.day, 7) > today ? daysFrom(pair.meet.day, 7) : today)
  const [time, setTime] = useState(pair?.meet.time ?? '18:00')
  const [name, setName] = useState('')
  const unnamed = state.profile!.name === 'Gym buddy'
  const ready = !!time && day >= today
  return <Drawer title={pair ? 'Plan a visit' : 'Pick your first shared day'} onClose={onClose}>
    <form className="stack" onSubmit={event => { event.preventDefault(); if (ready && pair?.sharing) onSave(day, time) }}>
      <p className="muted">It’s a plan, not a deadline. Any visit by Sunday counts.</p>
      <div className="two-fields">
        <label className="field">Visit date<input type="date" min={today} value={day} required onChange={event => setDay(event.target.value)} /></label>
        <label className="field">Visit time<input type="time" value={time} required onChange={event => setTime(event.target.value)} /></label>
      </div>
      {unnamed && <label className="field">Your name<input value={name} maxLength={18} placeholder="So they know who’s asking" onChange={event => setName(event.target.value)} /></label>}
      {pair?.sharing ? <Primary type="submit">Save visit</Primary>
        : <SharingChoice yes="Share my lane and invite" no="Invite, but keep my visits private" onChoose={sharing => { if (ready) onSave(day, time, sharing, name.trim()) }}/>}
    </form>
  </Drawer>
}

export function ReceiveLink({ state, packet, onApply, onClose }: {
  state: State; packet: Packet; onApply: (sharing?: Sharing) => void; onClose: () => void
}) {
  const issue = packetIssue(state, packet)
  const { name } = packet.sender
  const title = packet.kind === 'invite' ? 'Join ' + name + '’s relay' : packet.kind === 'accept' ? name + ' is in' : 'Update from ' + name
  return <Drawer title={title} onClose={onClose}>
    <div className="stack">
      {issue ? <p className="notice" role="status">{issue}</p> : <>
        <p className="notice"><Clock3 aria-hidden /><span>{labelDay(packet.meet.day)} · {labelTime(packet.meet.time)}</span></p>
        {packet.kind === 'invite' ? <>
          <p className="muted">You keep your own workout. One visit each completes the week, together or apart.</p>
          {state.pair?.sharing ? <Primary onClick={() => onApply()}>Accept invite</Primary>
            : <SharingChoice yes="Join and share my lane" no="Join, but keep my visits private" onChoose={onApply}/>}
        </> : <>
          <p className="muted">{packet.mode === 'solo' ? name + ' is training separately. Your workout stays available.' : 'Save the latest check-ins from ' + name + '.'}</p>
          <Primary onClick={() => onApply()}>{packet.kind === 'accept' ? 'Confirm buddy' : 'Import update'}</Primary>
        </>}
      </>}
    </div>
  </Drawer>
}

export function ShareLink({ link, kind, meet, onClose }: { link: string; kind: Packet['kind']; meet: { day: string; time: string }; onClose: () => void }) {
  const [status, setStatus] = useState('')
  const canShare = typeof navigator.share === 'function'
  const text = kind === 'invite' ? 'I saved you a lane on Set Relay. ' + labelDay(meet.day) + ', ' + labelTime(meet.time) + '? Your own workout, any gym or home. No sign-up.' : 'My Set Relay update'
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setStatus('Link copied. Paste it in your chat.')
    } catch { setStatus('Select and copy the link below.') }
  }
  async function share() {
    try { await navigator.share({ title: 'Set Relay', text, url: link }) }
    catch { setStatus('You can copy the link and share it in your chat.') }
  }
  return <Drawer title={kind === 'invite' ? 'Send this to your friend' : kind === 'accept' ? 'Share acceptance' : 'Share update'} onClose={onClose}>
    <div className="stack">
      <p className="muted">{kind === 'invite' ? 'They open it, set up their own plan and join. After that you both update automatically.' : 'Your friend sees this change when they open the link.'}</p>
      <Primary onClick={() => void (canShare ? share() : copy())}>{canShare ? 'Send to a friend' : 'Copy link'}</Primary>
      {canShare && <button className="secondary" onClick={() => void copy()}><Copy aria-hidden />Copy link</button>}
      <label className="field">Link<input aria-label="Share link" className="link-input" readOnly value={link} onFocus={event => event.currentTarget.select()} /></label>
      <small><UserRoundPlus aria-hidden /> Send it to one person. Anyone with the link can read the plan and join your relay.</small>
      <p className="muted small" role="status">{status}</p>
    </div>
  </Drawer>
}

export function PasteLink({ onApply, onClose }: { onApply: (packet: Packet) => void; onClose: () => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)
  function submit(event: FormEvent) {
    event.preventDefault()
    const start = value.trim().split('#share=')
    const packet = start.length === 2 ? decodePacket(start[1]) : null
    if (packet) onApply(packet)
    else setError(true)
  }
  return <Drawer title="Open a buddy link" onClose={onClose}>
    <form className="stack" onSubmit={submit}>
      <label className="field">Buddy link<input required value={value} placeholder="Paste your buddy’s link" onChange={event => { setValue(event.target.value); setError(false) }} /></label>
      {error && <p role="alert" className="notice">This link doesn’t look like a Set Relay link. Ask for a fresh copy.</p>}
      <Primary type="submit">Open link</Primary>
    </form>
  </Drawer>
}

export function PickTip({ exercise, onShare, onClose }: { exercise: string; onShare: (tip: number) => void; onClose: () => void }) {
  const [tip, setTip] = useState(0)
  return <Drawer title={'Recommend ' + findExercise(exercise).name.toLowerCase()} onClose={onClose}>
    <form className="stack" onSubmit={event => { event.preventDefault(); onShare(tip) }}>
      <label className="field">Tip to send<select value={tip} onChange={event => setTip(Number(event.target.value))}>{tips.map((text, index) => <option key={text} value={index}>{text}</option>)}</select></label>
      <Primary type="submit">Create share link</Primary>
    </form>
  </Drawer>
}
