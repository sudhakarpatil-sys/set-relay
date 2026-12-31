import { Dial } from './visuals'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Trophy } from 'lucide-react'
import { findExercise } from './content'
import { labelDay, localDay, weekStart, type State } from './model'
import { duoStreak, jointWeeks, performances, rewards } from './achievements'
import { trainingStreak } from './streak'
import { Drawer, Primary } from './ui'

const plural = (n: number, unit: string) => n+' '+unit+(n===1?'':'s')

function savePoster(title: string, lines: string[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')!
  const shade = ctx.createLinearGradient(0,0,920,1350)
  shade.addColorStop(0,'#253f25')
  shade.addColorStop(.6,'#090f0a')
  shade.addColorStop(1,'#050706')
  ctx.fillStyle = shade
  ctx.fillRect(0,0,1080,1350)
  ctx.lineWidth = 14
  for (let i=1; i<=7; i++) {
    ctx.strokeStyle = i === 3 ? '#b7ff00' : '#ffffff20'
    ctx.beginPath()
    ctx.arc(971,80,i*62,0,2*Math.PI)
    ctx.stroke()
  }
  function line(text: string,y: number,size: number,color='#f4f7f2') {
    ctx.font = 'bold ' + size + 'px "Manrope Variable", sans-serif'
    ctx.fillStyle = color
    ctx.fillText(text,78,y,918)
  }
  line('setrelay',130,60,'#b7ff00')
  line(title,485,96)
  lines.forEach((item,index) => line(item,650+index*108,58,index ? '#f4f7f2' : '#b7ff00'))
  line('Every rep moves you forward.',1250,38,'#a4aea5')
  const anchor = document.createElement('a')
  anchor.download = 'Set-Relay-card.png'
  anchor.href = canvas.toDataURL('image/png')
  anchor.click()
}

/** The closest thing worth doing, so an empty history never reads as failure. */
function nextMilestone(state: State) {
  const streak = trainingStreak(state)
  const { xp, level } = rewards(state)
  const left = (streak.target ?? 0) - streak.count
  const today = localDay()
  if (!state.visits.length) return { title: 'Your first visit', detail: 'Any length counts. It earns 50 XP and the Starter badge.' }
  if (left > 0) return { title: plural(left, 'more visit') + ' this week', detail: 'That earns week ' + (streak.current + 1) + ' of your streak. Short visits count.' }
  if (state.pair?.peer && !jointWeeks(state).includes(weekStart(today))) return { title: 'Finish the relay with ' + state.pair.peer.name, detail: 'Your lane is done. Their visit completes the week for both of you.' }
  return { title: 'Level ' + (level + 1), detail: (300 - xp % 300) + ' XP to go. Your weekly target is already met.' }
}

export function Progress({ state, onBadge }: { state: State; onBadge: (name?: string) => void }) {
  const today = localDay()
  const [offset,setOffset] = useState(0)
  const [metric,setMetric] = useState('')
  const [sharing,setSharing] = useState(false)
  const [kind,setKind] = useState(0)
  const date = new Date(today + 'T12:00:00')
  date.setDate(1)
  date.setMonth(date.getMonth()+offset)
  const month = localDay(date).slice(0,7)
  const title = date.toLocaleDateString('en',{month:'long',year:'numeric'})
  const monthVisits = state.visits.filter(v => v.day.startsWith(month))
  const perf = performances(state.visits)
  const monthLog = perf.filter(p => p.day.startsWith(month))
  const records = monthLog.filter(p => p.record)
  const duo = monthVisits.filter(v => v.duo && v.duo === state.pair?.id && state.pair?.peerVisits.some(p => p.day === v.day && p.duo === v.duo))
  const ids = [...new Set(perf.map(p => p.id))].reverse()
  const move = metric || ids[0]
  const series = perf.filter(p => p.id === move && p.top).slice(-7)
  const maximum = Math.max(1,...series.map(p => p.top))
  const { xp, level, badges, returns } = rewards(state)
  const streak = trainingStreak(state)
  const weekly = perf.filter(p => weekStart(p.day) === streak.week)
  const favourite = [...new Set(monthLog.map(m => m.id))].sort((a,b) =>
    monthLog.filter(e => e.id === b).length - monthLog.filter(e => e.id === a).length)[0]
  const cards = [
    { title, lines: [plural(monthVisits.length,'visit'), plural(records.length,'personal record'), plural(monthVisits.filter(v => v.comeback).length,'comeback'), plural(duo.length,'shared session')] },
    { title: 'Weekly streak', lines: [plural(streak.current,'week'), 'Best · ' + plural(streak.best,'week')] },
    { title: 'Personal records', lines: [records.length + ' in ' + title] },
    { title: 'Duo challenge', lines: [plural(duoStreak(state),'shared week') + ' in a row'] },
    { title: 'Back again', lines: [plural(returns,'comeback')] },
  ]
  const card = cards[kind]
  const next = nextMilestone(state)
  return <div className="screen-stack">
    <div className="page-title"><h1>Progress</h1><p>Your set history and weights stay private.</p></div>
    <section className="card stack tight milestone"><small>Next up</small><h2>{next.title}</h2><p className="muted">{next.detail}</p></section>
    <section className="card reward-panel">
      <div className="level-header">
        <div className="level-number"><Dial fraction={(xp % 300)/300} size={84}/><strong>{level}</strong></div>
        <div><small>Level {level}</small><strong>{xp} XP</strong>
        <small>{300 - xp % 300} XP to level {level+1}</small></div>
      </div>
      <h2>This week</h2><p>{plural(streak.count,'visit')} · {plural(weekly.reduce((sum,p)=>sum+p.sets.length,0),'set')} · {plural(weekly.filter(p=>p.record).length,'record')}</p>
      <details><summary>Badges and XP</summary>
        <p className="muted small">Earn 50 XP per visit day, 50 extra for a comeback and 25 for a record day. Earn 100 per weekly target and 75 per week you both show up. Level up every 300 XP.</p>
        <p className="small">Pick an unlocked badge for your header.</p>
        {badges.map(([label,unlocked,hint]) => <button key={label} className="row split badge-row" disabled={!unlocked} aria-pressed={state.badge===label} onClick={() => onBadge(state.badge===label ? undefined : label)}>
          <strong>{label}</strong><small>{state.badge===label ? 'Pinned' : hint}</small></button>)}
      </details>
    </section>
    {state.visits.length > 0 && <><section className="card recap stack">
      <div className="row split">
        <button className="icon-button" aria-label="Previous month" onClick={() => setOffset(offset-1)}><ChevronLeft size={18}/></button>
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Next month" disabled={!offset} onClick={() => setOffset(offset+1)}><ChevronRight size={18}/></button>
      </div>
      <div className="month-strip" role="img" aria-label={title+' · '+monthVisits.length+' training days'} key={month}>
        {Array.from({length:new Date(date.getFullYear(), date.getMonth()+1,0).getDate()},(_,i)=>{
          const day=month+'-'+String(i+1).padStart(2,'0')
          const trained = monthVisits.some(v=>v.day===day)
          return <i key={day} title={labelDay(day)+(trained?' · Visit':'')} className={trained?'trained':day>today?'future':''}/>
        })}
      </div>
      <div className="recap-metrics">{cards[0].lines.map(line => <div key={line}><strong>{line.split(' ')[0]}</strong><small>{line.slice(line.indexOf(' ')+1)}</small></div>)}</div>
      {favourite && <p className="small">Most logged · {findExercise(favourite).name}</p>}
      <p className="muted small">Shared sessions are days you trained at the same gym.</p>
      <Primary onClick={() => { setKind(0); setSharing(true) }}><Download size={17}/> Create a share card</Primary>
    </section>
    <section className="card stack"><h2>Exercise progress</h2>
      {!move ? <p className="muted">Check off a set in your workout to start a history. Add reps to see your graph.</p> : <>
        <label className="field">Movement<select value={move} onChange={e => setMetric(e.target.value)}>{ids.map(id => <option key={id} value={id}>{findExercise(id).name}</option>)}</select></label>
        <p className="muted small">Best {move==='plank' ? 'seconds' : 'reps'} per visit. A record beats your previous best at the same weight.</p>
        {series.length ? <div className="bars">{series.map(p => <div key={p.day}>
          <strong>{p.top}</strong><i style={{height: 78*p.top/maximum}}/><small>{p.day.slice(5).replace('-','/')}</small></div>)}</div> : <small>No reps logged yet.</small>}
        {perf.filter(p=>p.id===move).reverse().map(p=><div className="row split small" key={p.day}>
          <span>{labelDay(p.day)} {p.record && <Trophy size={14} color="#b7ff00"/>}</span>
          <span>{p.sets.map(s => (s.kg !== undefined ? s.kg+' kg × ' : '')+(s.reps ?? '✓')+(move==='plank'?'s':'')).join(' / ')}</span></div>)}
      </>}
    </section>
    <section className="card stack"><h2>Visit log</h2>{!monthVisits.length && <small>No visits this month yet.</small>}
      {monthVisits.slice().reverse().map(visit=><details key={visit.id}><summary>{labelDay(visit.day)} · {visit.short ? 'Short visit' : visit.label ?? 'Visit'} {visit.home ? '· Home' : ''}</summary>
        {Object.keys(visit.log ?? {}).length ? Object.entries(visit.log!).map(([id,sets])=><p className="small" key={id}>{findExercise(id).name} · {sets.length} sets</p>) : <small>Visit saved without set details.</small>}</details>)}
    </section>
    </>}
    {sharing && <Drawer title="Share a milestone" onClose={() => setSharing(false)}><div className="stack">
      <label className="field">Card<select value={kind} onChange={e => setKind(Number(e.target.value))}>{cards.map((c,i)=><option key={i} value={i}>{c.title}</option>)}</select></label>
      <div className="card reward-panel"><div className="eyebrow">setrelay</div><h2>{card.title}</h2>{card.lines.map(line=><p key={line}>{line}</p>)}</div>
      <small>Only the numbers shown go on the image. You choose where to send it.</small>
      <Primary onClick={() => savePoster(card.title,card.lines)}>Download PNG</Primary>
    </div></Drawer>}
  </div>
}
