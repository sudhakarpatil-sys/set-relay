import { jointWeeks } from './achievements'
import { StrictMode, useEffect, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, SlidersHorizontal, House, ChartNoAxesColumn, UsersRound } from 'lucide-react'
import '@fontsource-variable/manrope'
import './style.css'
import { Progress } from './progress'
import { useRoom } from './duo'
import { findExercise, type Exercise } from './content'
import { swapInSession, workoutFor } from './planner'
import { FoodDiary } from './food'
import {
  acceptProposal, atLocation, canComeBack, localDay, closeVisit, createMeet, decodePacket, encodePacket, leavePair, loadState, makePacket, receivePacket, saveState,
  type Draft, type Packet, type Sharing, type State,
} from './model'
import { useLeaving, useRelaySync } from './relay-sync'
import { Today } from './today'
import { Workout } from './workout'
import { EditTrainingProfile, Onboarding } from './onboarding'
import { migrateProgress, saveTrainingProfile, setRestWeek } from './streak'
import { PasteLink, PickTip, ReceiveLink, ShareLink, Together } from './together'
import { Crest, FormGuide } from './ui'

type Tab = 'progress' | 'today' | 'together' | 'food'
type Message = { link: string; kind: Packet['kind'] }

function packetInLocation() {
  return window.location.hash.startsWith('#share=') ? decodePacket(window.location.hash.slice(7)) : null
}

function App() {
  const [state, setState] = useState(() => migrateProgress(loadState()))
  const [, setDay] = useState(localDay)
  const [tab, setTab] = useState<Tab>('today')
  const [setup, setSetup] = useState(false)
  const [guide, setGuide] = useState<Exercise>()
  const [training, setTraining] = useState(false)
  const active = training && state.draft
  const room = useRoom(state)
  const sync = useRelaySync(state, setState, training || tab === 'today' || tab === 'together')
  function changeDraft(patch: Partial<Draft>) {
    setState(previous => previous.draft ? { ...previous, draft: { ...previous.draft, ...patch } } : previous)
  }
  const [saveFailed, setSaveFailed] = useState(false)
  const [incoming, setIncoming] = useState<Packet | null>(packetInLocation)
  const [sharing, setSharing] = useState<Message>()
  const [pasting, setPasting] = useState(false)
  const [tipFor, setTipFor] = useState<string>()
  const [celebrate, setCelebrate] = useState(false)
  const [notice, setNotice] = useState('')
  const leaving = useLeaving(state, setState, () => setNotice(state.pair ? 'You left your earlier relay. Your own progress is still here.' : 'You left the relay. Your own progress is still here.'))

  useEffect(() => {
    const wins = jointWeeks(state)
    if (wins.some(w => !state.duoWins?.includes(w))) {
      setState(prev => ({ ...prev, duoWins: [...new Set([...(prev.duoWins ?? []), ...wins])] }))
      setCelebrate(true)
    }
  }, [state])
  useEffect(() => {
    const sync = () => setDay(localDay())
    const timer = window.setInterval(sync, 60_000)
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  useEffect(() => { setSaveFailed(!saveState(state)) }, [state])
  useEffect(() => {
    if (!celebrate) return
    const end = window.setTimeout(() => setCelebrate(false), 750)
    return () => window.clearTimeout(end)
  }, [celebrate])
  useEffect(() => {
    const check = () => {
      if (!window.location.hash.startsWith('#share=')) return
      const packet = packetInLocation()
      setTab('together')
      setTraining(false)
      setIncoming(packet)
      if (!packet) setNotice('This buddy link could not be opened. Ask for a fresh copy.')
    }
    check()
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [])

  function go(destination: Tab) {
    setTraining(false)
    setNotice('')
    setTab(destination)
    window.scrollTo(0, 0)
  }
  function start(short: boolean, home: boolean, easy = false) {
    const snapshot = { ...state, profile: atLocation(state.profile!, home) }
    const session = workoutFor(snapshot, short)
    if (easy) {
      session.items = [{ exercise: findExercise('walk'), minutes: 5, sets: 0, reps: '', rest: 0 }]
    }
    setState(previous => ({ ...previous, draft: previous.draft ?? {
      short, home, session, started: localDay(), comeback: canComeBack(previous), log: {},
    } }))
    setTraining(true)
    window.scrollTo(0, 0)
  }
  function showLink(snapshot: State, kind: Packet['kind']) {
    const packet = makePacket(snapshot, kind)
    if (!packet) return
    const link = new URL(window.location.href)
    link.hash = 'share=' + encodePacket(packet)
    setSharing({ link: link.href, kind })
  }
  function share(kind: Packet['kind']) {
    if (kind === 'accept' && state.pair?.phase === 'send') {
      const next: State = { ...state, pair: { ...state.pair, phase: 'confirmed' } }
      setState(next)
      showLink(next, kind)
      return
    }
    showLink(state, kind)
  }
  function clearIncoming() {
    if (window.location.hash.startsWith('#share=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    setIncoming(null)
  }

  function applyIncoming(packet: Packet, choice?: Sharing) {
    setState(previous => {
      const next = receivePacket(previous, packet)
      return choice && next.pair && next !== previous ? { ...next, pair: { ...next.pair, sharing: choice } } : next
    })
    setTab('together')
    clearIncoming()
    setNotice(packet.kind === 'invite' ? 'You’re in. Your own workout is ready on Today.' : packet.kind === 'accept' ? 'Your buddy is confirmed for this visit.' : 'Buddy update saved.')
  }

  if (!state.profile) return <Onboarding invite={incoming?.kind === 'invite' ? incoming : undefined}
    saveFailed={saveFailed} onDone={profile => {
      setState(previous => saveTrainingProfile(previous, profile))
      window.scrollTo(0, 0)
    }} />

  return <div className="phone">
    <header className="app-header">
      <button className="brand" onClick={() => go('today')} aria-label="Set Relay home"><Crest /><span>set<span>relay</span></span>{state.badge && <small className="badge-pin">{state.badge}</small>}</button>
      <button className="icon-button" onClick={() => setSetup(true)} aria-label="Plan settings"><SlidersHorizontal size={18} /></button>
    </header>
    {celebrate && <div className="celebrate" aria-hidden>{Array.from({ length: 9 }, (_, i) => <span key={i}
      style={{ '--fly-x': ((i - 4) * 25) + 'px', '--fly-y': (-45 - (i % 4) * 23) + 'px', '--tilt': (i * 43) + 'deg' } as CSSProperties} />)}</div>}
    <main id="main" className="page-enter" key={tab + (active ? '-workout' : '')}>
      {saveFailed && <p className="notice" role="status">This browser couldn’t save changes. Keep this tab open to keep your progress for this session.</p>}
      {notice && <p className="notice main-notice" role="status">{notice}</p>}
      {tab === 'today' && (active ? <Workout state={state} short={active.short} session={active.session} room={room} change={changeDraft}
        onGuide={setGuide} onSwap={(index, exercise) => state.profile && changeDraft({ session: swapInSession(active.session, index, exercise, atLocation(state.profile, active.home), active.short) })}
        onFinish={() => {
          const { favourite } = active
          const exercise = (active.session.items.find(item => item.exercise.id === favourite)
            ?? active.session.items.find(item => active.log[item.exercise.id]?.some(set => set.done))
            ?? active.session.items[0])?.exercise
          if (exercise) setState(previous => {
            const completed = closeVisit(previous, exercise, active.short)
            if (completed === previous) return previous
            const pair = previous.pair
            const duo = pair?.phase === 'confirmed' && pair.mode === 'together' && pair.peerMode === 'together' && pair.meet.day === localDay() ? pair.id : undefined
            const log = Object.fromEntries(Object.entries(active.log).filter(([,sets]) => sets.some(set => set.done))
              .map(([id, sets]) => [id, sets.filter(set => set.done)]))
            const discovery = Object.keys(log).some(id => !previous.visits.some(v => v.log?.[id]))
            const visit = { ...completed.visits.at(-1)!, log, discovery, label: active.session.label, home: active.home, comeback: active.comeback, duo }
            return { ...completed, visits: [...previous.visits, visit], ...(favourite && { favourite, nextExercise: favourite }) }
          })
          if (exercise) setCelebrate(true)
          go('today')
        }} onClose={() => go('today')} /> : <Today state={state} onReschedule={day => {
          setState(prev => prev.profile ? { ...prev, profile: { ...prev.profile, day }, skippedDay: null } : prev)
          setNotice(state.pair ? 'Your personal plan moved. Use Together to change the shared visit.' : 'Visit moved. Your workout stays in order.')
        }} onDiscard={() => setState(prev => ({ ...prev, draft: undefined }))} onProgress={() => go('progress')} onSetup={() => setSetup(true)} onStart={start}
          onTogether={() => go('together')} onGuide={setGuide} onRest={active => setState(previous => setRestWeek(previous, active))} />)}
      {tab === 'together' && <Together state={state} sync={sync} leaving={leaving} onTrain={() => state.draft ? (go('today'), setTraining(true)) : go('today')}
        onAccept={() => { setState(acceptProposal); setNotice('New time saved.') }} onPatch={(patch, send) => {
        if (!state.pair) return
        const next = { ...state, pair: { ...state.pair, ...patch } }
        setState(next)
        if (send) showLink(next, 'update')
      }} onPlan={(day, time, choice, name) => {
        const meet = createMeet(state, day, time)
        const next: State = { ...state, profile: state.profile && { ...state.profile, day, name: name || state.profile.name }, pair: { ...meet, sharing: choice ?? meet.sharing }, skippedDay: null }
        setState(next)
        setNotice('')
        // A friend who already joined gets the new time by themselves.
        if (state.pair?.peer && sync === 'live') setNotice('New time sent to ' + state.pair.peer.name + '.')
        else showLink(next, 'invite')
      }} onShare={share}
        onUse={exercise => {
          const next = workoutFor(state)
          if (!next.focus.includes(findExercise(exercise).pattern)) {
            setNotice('This move fits a different session. Your buddy’s suggestion stays in Together.')
            return
          }
          setState(previous => ({ ...previous, nextExercise: exercise }))
          setNotice('Your buddy’s move is ready on Today.')
        }}
        onSuggest={setTipFor} onImport={() => setPasting(true)} onLeave={() => { setState(leavePair); setNotice('') }} />}
      {tab === 'progress' && <Progress state={state} onBadge={badge => setState(prev => ({ ...prev, badge }))} />}
      {tab === 'food' && <FoodDiary meals={state.meals} targets={state.targets} savedMeals={state.savedMeals ?? []} customFoods={state.customFoods ?? []} onSave={meal => setState(previous => ({
        ...previous, meals: previous.meals.some(item => item.id === meal.id)
          ? previous.meals.map(item => item.id === meal.id ? meal : item)
          : [...previous.meals, meal],
      }))} onAdd={meals => setState(previous => ({ ...previous, meals: [...previous.meals, ...meals] }))}
        onRemove={id => setState(previous => ({ ...previous, meals: previous.meals.filter(item => item.id !== id) }))}
        onTargets={targets => setState(previous => ({ ...previous, targets }))}
        onSaveMeal={meal => setState(previous => ({ ...previous, savedMeals: [...(previous.savedMeals ?? []), meal] }))}
        onDeleteSaved={id => setState(previous => ({ ...previous, savedMeals: previous.savedMeals?.filter(item => item.id !== id) }))}
        onSaveCustom={food => setState(previous => ({ ...previous, customFoods: [food, ...(previous.customFoods ?? []).filter(item => item.name.toLowerCase() !== food.name.toLowerCase())] }))} />}
    </main>
    {!active && <nav className="bottom-nav" aria-label="Main navigation" style={{ '--tab-index': ['today', 'together', 'food', 'progress'].indexOf(tab) } as CSSProperties}>
      {([{ id: 'today', label: 'Today', Icon: House }, { id: 'together', label: 'Together', Icon: UsersRound }, { id: 'food', label: 'Food', Icon: BookOpen }, { id: 'progress', label: 'Progress', Icon: ChartNoAxesColumn }] as const)
        .map(({ id, label, Icon }) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon size={20} aria-hidden /><span>{label}</span></button>)}
    </nav>}

    {incoming && !setup && <ReceiveLink state={state} packet={incoming} onApply={choice => applyIncoming(incoming, choice)} onClose={clearIncoming} />}
    {pasting && <PasteLink onApply={packet => { setPasting(false); setIncoming(packet) }} onClose={() => setPasting(false)} />}
    {sharing && state.pair && <ShareLink {...sharing} meet={state.pair.meet} onClose={() => setSharing(undefined)} />}
    {tipFor && <PickTip exercise={tipFor} onClose={() => setTipFor(undefined)} onShare={tip => {
      if (!state.pair) return
      const next: State = { ...state, pair: { ...state.pair, outgoing: { exercise: tipFor, tip } } }
      setState(next)
      setTipFor(undefined)
      if (sync === 'live') setNotice('Your tip is on its way.')
      else showLink(next, 'update')
    }} />}
    {setup && <EditTrainingProfile profile={state.profile} onClose={() => setSetup(false)} onSave={profile => {
      setState(previous => saveTrainingProfile(previous, profile))
      setSetup(false)
    }} />}
    {guide && <FormGuide exercise={guide} onClose={() => setGuide(undefined)} />}
  </div>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
