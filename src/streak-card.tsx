import { useEffect, useState } from 'react'
import { Check, Flame, ShieldCheck } from 'lucide-react'
import { daysFrom, labelDay, localDay, type State } from './model'
import { trainingStreak } from './streak'
import { Drawer, Primary } from './ui'

export function StreakCard({ state, onRest }: { state: State; onRest: (value: boolean) => void }) {
  const [today, setToday] = useState(localDay)
  const [info, setInfo] = useState(false)
  const status = trainingStreak(state, today)

  useEffect(() => {
    const sync = () => setToday(localDay())
    const timer = window.setInterval(sync, 60000)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return <section className="card streak-card" aria-label="Training streak">
    <div className="row split">
      <div className="row">
        <span className={'streak-fire' + (status.current ? ' lit' : '')}><Flame size={29} strokeWidth={1.8} aria-hidden /></span>
        <div><h2>{status.current} {status.current === 1 ? 'week' : 'weeks'}</h2><p className="muted small">Training streak</p></div>
      </div>
      <div className="streak-best"><small>Personal best</small><strong>{status.best} {status.best === 1 ? 'week' : 'weeks'}</strong></div>
    </div>
    <div className="streak-days" aria-label="This week’s workouts">
      {status.days.map((day, index) => <div key={day.date} className={(day.logged ? ' logged' : '') + (day.today ? ' current' : '')}
        title={labelDay(day.date) + (day.logged ? ' · Workout logged' : '')}>
        <small>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][index]}</small>
        <span role="img" aria-label={labelDay(day.date) + (day.logged ? ', workout logged' : ', no entry')}>{day.logged ? <Check size={14} aria-hidden /> : <b>{Number(day.date.slice(-2))}</b>}</span>
      </div>)}
    </div>
    {status.target ? <>
      <div className="row split streak-label"><span>{status.count} of {status.target} workouts this week</span>{status.met && <span className="subtle-pill">Target met</span>}</div>
      <div className="streak-meter" aria-label="Weekly workout target" role="progressbar" aria-valuemin={0} aria-valuemax={status.target} aria-valuenow={Math.min(status.count, status.target)}>
        <i style={{ transform: 'scaleX('+Math.min(1, status.count / status.target)+')' }} />
      </div>
    </> : <p className="small muted">Your streak starts the week of {labelDay(status.nextGoal?.week ?? daysFrom(status.week, 7))}.</p>}
    {status.target && status.target < (state.profile?.frequency ?? 0) && !status.nextGoal && <p className="muted small">A shorter first week. Your usual target starts Monday.</p>}
    {!!status.nextGoal && !!status.target && <p className="small muted">New target of {status.nextGoal.target} workouts starts {labelDay(status.nextGoal.week)}.</p>}
    {status.resting && <p className="row small protected"><ShieldCheck size={15} aria-hidden />Rest week active. Your streak is protected.</p>}
    <button className="text-button" onClick={() => setInfo(true)}>How streaks work</button>
    {info && <Drawer title="How streaks work" onClose={() => setInfo(false)}>
      <div className="stack">
        <p className="muted">Reach your workout target between Monday and Sunday to earn a week. A shorter comeback visit counts. Take days off whenever you need to.</p>
        <p className="muted">A rest week holds your streak in place without adding a week. Earn another week before using it again. Your visit history and personal best stay visible if a streak ends.</p>
        {status.resting ? <button className="secondary" onClick={() => { onRest(false); setInfo(false) }}>Cancel rest week</button>
          : status.canRest ? <Primary onClick={() => { onRest(true); setInfo(false) }}>Use a rest week</Primary>
          : <button className="secondary" onClick={() => setInfo(false)}>Got it</button>}
      </div>
    </Drawer>}
  </section>
}
