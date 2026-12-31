const fields = 'product_name,product_name_en,brands,nutriments'
const allowed = /^\d{8}$|^\d{12,14}$/
const numbers = { protein: 'proteins_100g', carbs: 'carbohydrates_100g', fat: 'fat_100g', fiber: 'fiber_100g', sugar: 'sugars_100g' }

function amount(value, limit) {
  if (value === null || value === undefined || value === '') return undefined
  const result = Number(value)
  return Number.isFinite(result) && result >= 0 && result <= limit ? result : undefined
}

export function parseProduct(payload, barcode) {
  if (payload?.status !== 1) return null
  const product = payload.product
  const nutrients = product?.nutriments ?? {}
  const name = String(product?.product_name_en || product?.product_name || '').trim().slice(0, 120)
  const energy = amount(nutrients['energy-kcal_100g'], 1000)
  const kilojoules = amount(nutrients['energy-kj_100g'], 4200)
  const kcal = energy ?? (kilojoules !== undefined ? Math.round(kilojoules / 4.184 * 10) / 10 : undefined)
  if (!name || kcal === undefined) return null
  const value = { name, barcode, kcal, brand: String(product.brands || '').trim().slice(0, 90) }
  for (const [field, key] of Object.entries(numbers)) {
    const nutrient = amount(nutrients[key], 100)
    if (nutrient !== undefined) value[field] = nutrient
  }
  const sodium = amount(nutrients.sodium_100g, 100)
  if (sodium !== undefined) value.sodium = sodium * 1000
  return value
}

export async function barcodeHandler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const send = (status, body) => {
    res.statusCode = status
    res.end(JSON.stringify(body))
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return send(405, { error: 'Use GET for barcode lookups.' })
  }
  const code = new URL(req.url || '/', 'http://localhost').searchParams.get('code') ?? ''
  if (!allowed.test(code)) return send(400, { error: 'Enter an 8-, 12-, 13-, or 14-digit barcode.' })

  try {
    const endpoint = new URL('https://world.openfoodfacts.org/api/v2/product/' + code + '.json')
    endpoint.searchParams.set('fields', fields)
    const response = await fetch(endpoint, {
      headers: { 'User-Agent': 'SetRelay/3.0 (nutrition barcode lookup)', Accept: 'application/json' },
      signal: AbortSignal.timeout(6500),
    })
    if (response.status === 404) return send(404, { error: 'This barcode has no complete entry. Use the package label.' })
    if (!response.ok) return send(502, { error: 'Barcode lookup is unavailable. Use the package label.' })
    const product = parseProduct(await response.json(), code)
    if (!product) return send(404, { error: 'This barcode has no complete entry. Use the package label.' })
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800')
    return send(200, product)
  } catch {
    return send(502, { error: 'Barcode lookup is unavailable. Use the package label.' })
  }
}

export default barcodeHandler

