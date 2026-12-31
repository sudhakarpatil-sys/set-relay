import { useState } from 'react'
import { scaleNutrition, totalNutrition, type CatalogFood } from './nutrition'

// Amounts are editable example servings. Water adds weight but no nutrients.
type Recipe = [string, string, number, [number, number][]]
const recipes: Recipe[] = [
  ['Roti · chapati (atta and water)', '1 roti', 40, [[1020080,30]]],
  ['Dal · lentils', '1 katori', 150, [[2707427,150]]],
  ['Dal rice · lentils with rice', '1 bowl', 220, [[2707432,220]]],
  ['Rajma · kidney beans and tomato', '1 katori', 150, [[1016033,100],[1011529,35],[1004582,4]]],
  ['Chole · chickpeas and tomato', '1 katori', 150, [[1016057,100],[1011529,35],[1004582,4]]],
  ['Poha · rice and peanut estimate', '1 bowl', 150, [[1020444,40],[1016390,8],[1011365,30],[1004582,4]]],
  ['Palak paneer', '1 katori', 150, [[2709631,150]]],
  ['Idli', '1 idli', 38, [[2708346,38]]],
  ['Dosa · plain', '1 small dosa', 35, [[2708347,35]]],
  ['Rice · cooked', '1 katori', 150, [[168878,150]]],
]
export function household(catalog: CatalogFood[]) {
  const byId = new Map(catalog.map(f=>[f.id,f]))
  const extras = recipes.flatMap(([name,label,grams,items],i): CatalogFood[] => {
    if (items.some(([id])=>!byId.has(id))) return []
    const ingredients = items.map(([id,portion]) => {
      const item = byId.get(id)!
      return { ...scaleNutrition(item,portion/100), name:item.name, id:String(id), day:'' }
    })
    const nutrients = totalNutrition(ingredients)
    return [{ id:-1-i, name, source:'sr', portions:[[label,grams]], ...scaleNutrition(nutrients.values,100/grams) }]
  })
  return [...extras,...catalog]
}

export function MealIdeas({catalog,onPick}:{catalog:CatalogFood[];onPick:(food:CatalogFood)=>void}) {
  const [focus,setFocus] = useState<'protein'|'fiber'|'carbs'>('protein')
  const options = catalog.filter(f=>f.id<0).map(f=>({f,amount:(f[focus] ?? 0)*f.portions![0][1]/100}))
  return <details className="card"><summary>What could I eat? · Indian portions</summary>
    <p className="muted small">Compare example servings by the nutrient you want to include. Tap one to adjust amounts before logging.</p>
    <div className="option-wrap">{(['protein','fiber','carbs'] as const).map(key=><button className="secondary compact" key={key} aria-pressed={focus===key} onClick={()=>setFocus(key)}>{key}</button>)}</div>
    <div className="food-ideas">{options.sort((a,b)=>b.amount-a.amount).map(({f,amount})=><button key={f.id} className="row" onClick={()=>onPick(f)}>
      <span>{f.name}<br/><small>{f.portions![0].join(' · ')} g</small></span><strong>{amount.toFixed(1)} g</strong></button>)}</div>
    <small className="muted">USDA estimates. Bowls, oil and recipes vary. Poha uses dry rice as a proxy for flattened rice and includes peanuts. Adjust grams or save your own recipe.</small>
  </details>
}
