// Live turn-taking for two friends at one station. Each side publishes only its own small status.
import { isId, readFields, readJson, reply, storeReady, writeField } from './_shared.js'

const seconds = 45
const statuses = ['ready', 'active', 'done', 'away']
const between = (value, low, high) => Number.isInteger(value) && value >= low && value <= high

function validStatus({ room, side, count, total, rest, status, cheer, turn }) {
  return isId(room) && [0, 1].includes(side) && between(total, 0, 60) && between(count, 0, total) &&
    between(rest, 0, 180) && between(cheer, -1, 3) && between(turn, 0, 999) && statuses.includes(status)
}

export default async function duo(req, res) {
  const body = await readJson(req, 800)
  if (!body || !validStatus(body)) return reply(res, 400)
  if (!storeReady()) return reply(res, 503)
  const { room, side, count, total, rest, status, cheer, turn } = body
  try {
    const now = Date.now()
    const key = 'live:' + room
    const peer = (await readFields(key))[1 - side]
    await writeField(key, side, { count, total, rest, status, cheer, turn, at: now }, seconds)
    const fresh = peer && peer.status !== 'away' && now - peer.at <= seconds * 1000
    return reply(res, 200, { peer: fresh ? peer : null, now })
  } catch {
    return reply(res, 503)
  }
}
