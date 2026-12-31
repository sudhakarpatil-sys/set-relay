// Shared by the API routes. Vercel does not publish files that start with an underscore.
// Uses Redis over HTTPS when it is configured, or this process's memory for local preview.
const memory = new Map()
const memoryLimit = 2000

function credentials() {
  const { env } = process
  return {
    url: env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL,
    token: env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN,
  }
}

const hasRedis = () => Object.values(credentials()).every(Boolean)

// Serverless instances do not share memory, so a hosted copy without Redis reports itself unavailable.
export const storeReady = () => hasRedis() || !process.env.VERCEL

async function redis(...command) {
  const { url, token } = credentials()
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(3500),
  })
  if (!response.ok) throw Error('Storage unavailable')
  return (await response.json()).result
}

function remembered(key) {
  const now = Date.now()
  for (const [name, row] of memory) if (row.until <= now) memory.delete(name)
  return memory.get(key)?.fields ?? {}
}

/** Every field saved under a key, as { field: value }. */
export async function readFields(key) {
  if (!hasRedis()) return { ...remembered(key) }
  const flat = await redis('HGETALL', key) ?? []
  const fields = {}
  for (let i = 0; i < flat.length; i += 2) fields[flat[i]] = JSON.parse(flat[i + 1])
  return fields
}

/** Save one field and restart the key's expiry. The other person's field is never rewritten. */
export async function writeField(key, field, value, seconds) {
  if (hasRedis()) {
    await redis('HSET', key, field, JSON.stringify(value))
    await redis('EXPIRE', key, seconds)
    return
  }
  const fields = { ...remembered(key), [field]: value }
  memory.delete(key)
  if (memory.size >= memoryLimit) memory.delete(memory.keys().next().value)
  memory.set(key, { fields, until: Date.now() + seconds * 1000 })
}

export function reply(res, status, body = {}) {
  res.statusCode = status
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

/** Reads a small JSON body. Vercel parses it first, the local server does not. */
export async function readJson(req, limit) {
  if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return null
  if (req.body) return JSON.stringify(req.body).length <= limit ? req.body : null
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > limit) return null
  }
  try { return JSON.parse(raw) } catch { return null }
}

export const isId = value => typeof value === 'string' && /^[a-f0-9-]{32,36}$/i.test(value)
