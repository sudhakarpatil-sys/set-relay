import { useEffect, useState } from 'react'
import { cheers, localDay, type State } from './model'

type Live = { count: number; total: number; rest: number; status: 'ready'|'active'|'done'; cheer: number; turn: number; at: number }
export type Room = ReturnType<typeof useRoom>

export function useRoom(state: State) {
  const pair = state.pair
  const today = localDay()
  const available = pair?.phase === 'confirmed' && pair.sharing === 'Duo' && pair.meet.day === today &&
    pair.mode === 'together' && pair.peerMode === 'together'
  const [peer,setPeer] = useState<Live>()
  const [offline,setOffline] = useState(false)
  const [round,setRound] = useState({ id:'', turn:0, until:0 })
  const draft = state.draft
  const count = Object.values(draft?.log ?? {}).flat().filter(s => s.done).length
  const total = Math.max(count, draft?.session.items.reduce((sum,item) => sum+item.sets,0) ?? 0)
  const done = state.visits.some(v => v.day === today)
  const side = pair?.meet.by === state.id ? 0 : 1
  const id = pair?.meet.id ?? ''
  const turn = round.id === id ? round.turn : 0
  const until = round.id === id ? round.until : 0
  const cheer = cheers.findIndex(c => c === pair?.reaction)
  const status = done ? 'done' : draft ? 'active' : 'ready'
  useEffect(() => {
    if (!available) { setPeer(undefined); setOffline(false); return }
    let ended = false
    let timer = 0
    async function ping() {
      if (!document.hidden) {
        try {
          const rest = Math.max(0, Math.ceil((until-Date.now())/1000))
          const result = await fetch('/api/duo',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({room:id,side,count,total,rest,status,cheer,turn}),signal:AbortSignal.timeout(5000)})
          if (!result.ok) throw Error()
          const data = await result.json()
          if (!ended) {
            setPeer(data.peer ? { ...data.peer, at:Date.now() - (data.now-data.peer.at) } : undefined)
            setOffline(false)
          }
        } catch { if (!ended) { setOffline(true); setPeer(undefined) } }
      }
      if (!ended) timer = window.setTimeout(ping,3000)
    }
    void ping()
    return () => { ended = true; window.clearTimeout(timer) }
  },[id,available,side,count,total,until,status,cheer,turn])
  const latest = Math.max(turn,peer?.turn ?? 0)
  const deadline = peer && peer.turn > turn ? peer.at + peer.rest*1000 : until
  return { peer, offline, available, deadline, latest, side, pass: () => setRound({id,turn:latest+1,until:Date.now()+60000}) }
}

function LiveStatus({ room, name }: { room: Room; name: string }) {
  const p = room.peer
  return <p className="small" role="status">{room.offline ? 'Live turns are unavailable. Use one phone for the timer.' :
    !p ? 'Waiting for your friend to start…' :
    name + ' · ' + (p.status === 'done' ? 'Visit complete' : p.status === 'ready' ? 'Ready' : p.count + ' of ' + p.total + ' sets') +
    (cheers[p.cheer] ? ' · “' + cheers[p.cheer] + '”' : '')}</p>
}

export function SessionRelay({ state, room }: { state: State; room: Room }) {
  const name = state.pair?.peer?.name ?? 'Buddy'
  const [now,setNow] = useState(Date.now())
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()),1000)
    return () => clearInterval(tick)
  },[])
  const mine = (room.latest%2) === room.side
  const seconds = Math.max(0,Math.ceil((room.deadline-now)/1000))
  return <div className="stack tight">
    {room.available && <LiveStatus room={room} name={name}/>}
    <p className="small muted">Pass the turn after your set. You each log your own. {room.peer ? 'Both screens update.' : 'Use one phone for the timer.'}</p>
    <button className="secondary" onClick={room.pass}>{mine ? 'Your turn' : name + '’s turn'} · Pass turn</button>
    {seconds > 0 && <small className="prior">Rest for the last lifter · {seconds}s</small>}
  </div>
}
