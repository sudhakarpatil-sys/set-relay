import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { makePacket, syncPacket, type State } from './model'

export type SyncStatus = 'idle' | 'connecting' | 'live' | 'offline' | 'full'

async function post(body: object, keepalive = false) {
  return fetch('/api/relay', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive,
    signal: AbortSignal.timeout(6000),
  })
}

/**
 * Keeps both phones up to date after one invite. My check-in is sent when it changes, and my friend's is
 * read every few seconds while the app is open. If the service is unavailable the app falls back to links.
 */
export function useRelaySync(state: State, setState: Dispatch<SetStateAction<State>>, lively: boolean): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>('idle')
  const delivered = useRef('')
  const { pair, id, syncKey } = state
  const pairId = state.profile && pair ? pair.id : ''
  const draft = pairId ? makePacket(state, pair!.peer ? 'update' : 'invite', 1) : null
  const signature = draft ? JSON.stringify(draft) : ''

  useEffect(() => {
    if (!pairId) { setStatus('idle'); delivered.current = ''; return }
    let ended = false
    let timer = 0
    setStatus(previous => previous === 'idle' ? 'connecting' : previous)

    async function exchange() {
      window.clearTimeout(timer)
      if (!document.hidden) {
        try {
          const fresh = signature !== delivered.current
          const response = await post({ pair: pairId, id, key: syncKey, ...(fresh && { packet: { ...JSON.parse(signature), sent: Date.now() } }) })
          if (ended) return
          if (response.status === 403) delivered.current = ''
          if (!response.ok) setStatus(response.status === 409 ? 'full' : 'offline')
          else {
            const { peer, left } = await response.json()
            if (ended) return
            delivered.current = signature
            setStatus('live')
            setState(previous => {
              if (previous.pair?.id !== pairId) return previous
              // My yes has reached the mailbox, so there is no reply link left to send.
              const sent = previous.pair.phase === 'send' && JSON.parse(signature).agreed
              const next: State = sent ? { ...previous, pair: { ...previous.pair, phase: 'confirmed' } } : previous
              if (left && !next.pair!.left) return { ...next, pair: { ...next.pair!, left: true } }
              return peer ? syncPacket(next, peer) : next
            })
          }
        } catch { if (!ended) setStatus('offline') }
      }
      if (!ended) timer = window.setTimeout(exchange, lively ? 4000 : 15000)
    }

    timer = window.setTimeout(exchange, 250)
    const wake = () => { if (!document.hidden) void exchange() }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      ended = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [pairId, id, syncKey, signature, lively, setState])

  return status
}

/** Removes my check-ins from the mailbox when I leave. */
export function leaveRelay(state: State) {
  if (state.pair) void post({ pair: state.pair.id, id: state.id, key: state.syncKey, leave: true }, true).catch(() => undefined)
}
