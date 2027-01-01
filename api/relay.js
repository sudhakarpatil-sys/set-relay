// The pair's mailbox. Each friend writes only their own latest check-in and reads the other one.
// It holds what the buddy link already contains: nickname, plan and the fields that person chose to share.
import { isId, readFields, readJson, reply, storeReady, writeField } from './_shared.js'

const sixtyDays = 60 * 24 * 60 * 60

export default async function relay(req, res) {
  const body = await readJson(req, 8000)
  if (!body) return reply(res, 400)
  const { pair, id, key, packet, leave } = body
  if (![pair, id, key].every(isId)) return reply(res, 400)
  if (packet && (packet.pair !== pair || packet.sender?.id !== id)) return reply(res, 400)
  if (!storeReady()) return reply(res, 503)

  try {
    const mailbox = 'pair:' + pair
    const members = await readFields(mailbox)
    const mine = members[id]
    if (leave) {
      if (mine && mine.key !== key) return reply(res, 403)
      // Asking twice is safe: the first answer may have been lost. Someone who never reached the mailbox also gives
      // up their seat, so a check-in still on its way cannot take it. A full relay holds nothing of theirs.
      if (mine || Object.keys(members).length < 2) {
        await writeField('left:' + pair, id, true, sixtyDays)
        await writeField(mailbox, id, { key }, sixtyDays)
      }
      return reply(res, 200, { removed: true })
    }
    // The first write claims a seat with a secret that is never in the invite link.
    if (mine ? mine.key !== key || !mine.packet : !packet) return reply(res, 403)
    const others = Object.entries(members).filter(([member]) => member !== id).map(([, row]) => row)
    const present = others.filter(row => row.packet)
    // A pair has two seats for good, so an old invite cannot be used after someone leaves.
    if (!mine && others.length > 1) return reply(res, 409)

    if (packet) {
      await writeField(mailbox, id, { key, packet }, sixtyDays)
      // If I left while this was being saved, take it out again.
      if ((await readFields('left:' + pair))[id]) {
        await writeField(mailbox, id, { key }, sixtyDays)
        return reply(res, 403)
      }
    }
    return reply(res, 200, { peer: present[0]?.packet ?? null, left: !present.length && others.length > 0 })
  } catch {
    return reply(res, 503)
  }
}
