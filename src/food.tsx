import { Dial } from './visuals'
import { household, MealIdeas } from './household'
import { useDeferredValue, useEffect, useState, type FormEvent } from 'react'
import {
  Barcode, BookOpen, Bookmark, CalendarDays, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight,
  CirclePlus, LockKeyhole, Plus, RotateCcw, Search, Target, Trash2,
} from 'lucide-react'
import { BarcodeLookup } from './barcode'
import {
  displayNutrient, macroKeys, mealKinds, nutrientLabels, nutritionKeys, scaleNutrition, searchCatalog,
  targetIsSet, totalNutrition, weeklyNutrition, withMealDefaults,
  type BarcodeFood, type CatalogFood,
} from './nutrition'
import { daysFrom, labelDay, localDay, newId, type FoodTarget, type Meal, type MealKind, type SavedMeal } from './model'
import { Drawer, Primary } from './ui'

const dashboard = [...macroKeys, "fiber"] as const
type Editor = { pick?: CatalogFood; meal?: Meal; kind: MealKind; product?: BarcodeFood; manual?: boolean }
type FoodProps = {
  meals: Meal[]
  targets?: FoodTarget
  savedMeals: SavedMeal[]
  customFoods: Meal[]
  onSave: (meal: Meal) => void
  onAdd: (meals: Meal[]) => void
  onRemove: (id: string) => void
  onTargets: (goal: FoodTarget) => void
  onSaveMeal: (meal: SavedMeal) => void
  onDeleteSaved: (id: string) => void
  onSaveCustom: (food: Meal) => void
}

let catalogPromise: Promise<CatalogFood[]> | undefined

function requestCatalog() {
  catalogPromise ??= fetch('/data/usda-foods.json').then(async response => {
    if (!response.ok) throw new Error('Food catalog unavailable')
    const rows: unknown = await response.json()
    if (!Array.isArray(rows) || !rows.length) throw new Error('Food catalog unavailable')
    return household(rows as CatalogFood[])
  }).catch(error => { catalogPromise = undefined; throw error })
  return catalogPromise
}

const quickStarts = [-1,-3,-2,-4,-5,-6,-7,-8,-9,-10,173944,168878,172421,173424]
const quickDishes = [-3,-1,-6,-8]
const unitLabel = (key: typeof nutritionKeys[number]) => key === 'kcal' ? 'kcal' : key === 'sodium' ? 'mg' : 'g'

export function FoodDiary({ meals, targets, savedMeals, customFoods, onSave, onAdd, onRemove, onTargets, onSaveMeal, onDeleteSaved, onSaveCustom }: FoodProps) {
  const today = localDay()
  const [day, setDay] = useState(today)
  const [mode, setMode] = useState<'diary' | 'trends'>('diary')
  const [editor, setEditor] = useState<Editor>()
  const [goals, setGoals] = useState(false)
  const [scanner, setScanner] = useState(false)
  const [reuse, setReuse] = useState(false)
  const [saveGroup, setSaveGroup] = useState<MealKind>()
  const [catalog, setCatalog] = useState<CatalogFood[]>([])
  const [catalogState, setCatalogState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [status, setStatus] = useState('')
  const entries = meals.filter(meal => meal.day === day).map(withMealDefaults)
  const nutrition = totalNutrition(entries)
  const recent = [...new Map(meals.map(meal => [meal.name, meal])).values()].slice(-3).reverse()
  const dishes = catalog.filter(food => quickDishes.includes(food.id)).slice(0, 4)
  const week = weeklyNutrition(meals, today)

  function loadCatalog() {
    setCatalogState('loading')
    void requestCatalog().then(rows => { setCatalog(rows); setCatalogState('ready') }, () => setCatalogState('failed'))
  }
  useEffect(() => { loadCatalog() }, [])

  function repeat(items: Meal[], kind?: MealKind) {
    onAdd(items.map(entry => ({ ...entry, id: newId(), day, meal: kind ?? entry.meal ?? 'Snacks' })))
    setReuse(false)
    setStatus(items.length === 1 ? 'Meal entry repeated.' : 'Saved meal added.')
  }

  return <div className="screen-stack">
    <div className="page-title"><h1>Food diary</h1><p>Your meals and targets stay private.</p></div>
    {status && <p className="notice" role="status">{status}</p>}
    <section className="card food-card macro-dashboard" aria-label="Daily nutrition">
      <div className="row split diary-date">
        <button className="icon-button" aria-label="Previous diary day" onClick={() => { setDay(daysFrom(day, -1)); setStatus('') }}><ChevronLeft size={19} /></button>
        <label className="diary-day"><CalendarDays size={15} aria-hidden /><span>{day === today ? 'Today' : labelDay(day)}</span><input type="date" aria-label="Diary date" value={day} max={today} onChange={event => { if (event.target.value && event.target.value <= today) { setDay(event.target.value); setStatus('') } }} /></label>
        <button className="icon-button" aria-label="Next diary day" disabled={day >= today} onClick={() => { setDay(daysFrom(day, 1)); setStatus('') }}><ChevronRight size={19} /></button>
      </div>
      <div className="nutrition summary-grid" aria-label="Daily nutrition totals">
        {dashboard.map(key => {
          const target = targets?.[key]
          const fraction = target ? Math.min(1, Math.max(0, nutrition.values[key] / target)) : 0
          const amount = displayNutrient(key, nutrition.values[key])
          const remaining = target ? target - nutrition.values[key] : undefined
          return <div key={key} className={key === 'kcal' ? 'energy-total' : 'macro-tile'}>
            {key === 'kcal' && !!target && <div className="fuel-ring"><Dial size={76} fraction={fraction} check/><b>{fraction < 1 && Math.round(fraction*100)+'%'}</b></div>}
            <span>{nutrientLabels[key]}</span>
            <strong>{amount}<small> {unitLabel(key)}</small></strong>
            {key === 'kcal' && target && <span>{Math.round(Math.abs(remaining ?? 0))} kcal {(remaining ?? 0) < 0 ? 'over target' : 'remaining'}</span>}
            {target && <div className="macro-meter" role="progressbar" aria-label={nutrientLabels[key] + ' target'} aria-valuenow={Math.round(fraction * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{transform:'scaleX('+fraction+')'}} />
            </div>}
          </div>
        })}
      </div>
      {entries.length > 0 && nutrition.missing.size > 0 && <p className="muted small incomplete-macros">Totals reflect the nutrition available for each entry.</p>}
      <div className="row split action-row">
        <button className="text-button" onClick={() => setGoals(true)}><Target size={16} />{targetIsSet(targets) ? 'Edit targets' : 'Set my targets'}</button>
        <button className="text-button" onClick={() => setScanner(true)}><Barcode size={18} />Barcode</button>
      </div>
      <Primary onClick={() => setEditor({ kind: 'Snacks' })}>Log a meal</Primary>
    </section>

    {(recent.length > 0 || dishes.length > 0) && <section className="card stack tight"><h2>Quick log</h2><div className="option-wrap">
      {recent.map(meal => <button key={meal.id} className="secondary" onClick={() => repeat([meal])}><RotateCcw aria-hidden />{meal.name.split(/[,·]/)[0].trim()}</button>)}
      {dishes.map(food => <button key={food.id} className="secondary compact" onClick={() => setEditor({ kind: 'Lunch', pick: food })}>{food.name.split(' · ')[0]}</button>)}
    </div></section>}
    <MealIdeas catalog={catalog} onPick={pick => setEditor({kind:'Lunch', pick})} />
    <div className="segmented" role="group" aria-label="Food view">
      <button aria-pressed={mode === 'diary'} onClick={() => setMode('diary')}><BookOpen size={16} />Diary</button>
      <button aria-pressed={mode === 'trends'} onClick={() => setMode('trends')}><ChartNoAxesColumnIncreasing size={16} />7-day trend</button>
    </div>

    {mode === 'diary' ? <div className="stack motion-in">
      {mealKinds.map(kind => {
        const group = entries.filter(item => item.meal === kind)
        const totals = totalNutrition(group)
        return <section className="card diary-group" key={kind} aria-label={kind}>
          <div className="row split"><div><h2>{kind}</h2><small>{group.length ? displayNutrient('kcal', totals.values.kcal) + ' kcal logged' : 'No food logged'}</small></div>
            <button className="icon-button" aria-label={'Add to ' + kind} onClick={() => setEditor({ kind })}><Plus size={19} /></button>
          </div>
          {group.map(entry => <button className="list-row" key={entry.id} aria-label={'Edit ' + entry.name} onClick={() => setEditor({ kind, meal: entry })}>
            <span className="grow"><strong>{entry.name}</strong><small>{displayNutrient('kcal', entry.kcal)} kcal{entry.protein !== undefined ? ' · ' + displayNutrient('protein', entry.protein) + ' g protein' : ''}{entry.unit ? ' · ' + entry.unit : entry.portion ? ' · ' + entry.portion + ' g' : ''}</small></span><ChevronRight size={15} />
          </button>)}
          {group.length > 0 && <button className="text-button" onClick={() => setSaveGroup(kind)}><Bookmark size={15} />Save {kind.toLowerCase()} as a meal</button>}
        </section>
      })}
      <button className="secondary" onClick={() => setReuse(true)}><Bookmark size={17} />Saved meals</button>
    </div> : <section className="card trend-card motion-in">
      <h2>Calories logged in the last 7 days</h2>
      <div className="trend-chart" aria-label="Calories logged per day">
        {week.map(point => {
          const max = Math.max(1, ...week.map(item => item.kcal))
          return <div key={point.day} className="trend-day" aria-label={labelDay(point.day) + (point.count ? ': ' + Math.round(point.kcal) + ' calories logged' : ': no entries')}>
            <span>{point.count ? Math.round(point.kcal) : '–'}</span>
            <div className="trend-track"><i style={{ height: point.count ? Math.max(point.kcal / max * 100, 3) + '%' : '2%' }} className={point.count ? 'logged' : ''} /></div>
            <small>{labelDay(point.day).split(',')[0]}</small>
          </div>
        })}
      </div>
      <p className="muted small">Only logged entries are shown.</p>
      <dl className="trend-nutrients">
        {(['fiber', 'sugar', 'sodium'] as const).map(key => <div key={key}><dt>{nutrientLabels[key]} logged {day === today ? 'today' : labelDay(day)}</dt><dd>{displayNutrient(key, nutrition.values[key])} {unitLabel(key)}</dd></div>)}
      </dl>
    </section>}
    <p className="row muted small food-privacy"><LockKeyhole size={15} />Diary, targets, and saved meals stay in this browser.</p>

    {editor && <EditorSheet key={editor.meal?.id ?? editor.product?.barcode ?? editor.kind} editor={editor} day={day} catalog={catalog}
      catalogState={catalogState} retryCatalog={loadCatalog} customFoods={customFoods} onClose={() => setEditor(undefined)}
      onSubmit={(entry, save) => {
        onSave(entry)
        if (save) onSaveCustom({ ...entry, id: newId() })
        setEditor(undefined)
        setStatus('Food diary updated.')
      }}
      onRemove={id => { onRemove(id); setEditor(undefined); setStatus('Food entry removed.') }} />}
    {goals && <TargetsSheet targets={targets} onClose={() => setGoals(false)} onSave={values => { onTargets(values); setGoals(false) }} />}
    {scanner && <BarcodeLookup onClose={() => setScanner(false)} onFound={product => { setScanner(false); setEditor({ kind: 'Snacks', product }) }}
      onManual={() => { setScanner(false); setEditor({ kind: 'Snacks', manual: true }) }} />}
    {reuse && <Drawer title="Saved meals" onClose={() => setReuse(false)}>
      <div className="stack">
        {!savedMeals.length && <p className="muted">Use “Save as a meal” on a meal group to reuse the whole group.</p>}
        {savedMeals.map(saved => <div className="row split" key={saved.id}>
          <button className="list-row" onClick={() => repeat(saved.entries.map(entry => divideServing(entry, saved.servings ?? 1)))}><Bookmark size={17} /><span className="grow"><strong>{saved.name}</strong><small>{saved.entries.length} food entries · {Math.round(totalNutrition(saved.entries).values.kcal / (saved.servings ?? 1))} kcal{(saved.servings ?? 1) > 1 ? ' per serving' : ''}</small></span><ChevronRight size={17} /></button>
          <button className="icon-button" aria-label={'Remove saved meal ' + saved.name} onClick={() => onDeleteSaved(saved.id)}><Trash2 size={16} /></button>
        </div>)}
      </div>
    </Drawer>}
    {saveGroup && <SaveGroup kind={saveGroup} entries={entries.filter(entry => entry.meal === saveGroup)} onClose={() => setSaveGroup(undefined)} onSave={(name, servings) => {
      onSaveMeal({ id: newId(), name, servings, entries: entries.filter(entry => entry.meal === saveGroup) })
      setSaveGroup(undefined)
      setStatus('Saved for future visits to the food diary.')
    }} />}
  </div>
}

function divideServing(entry: Meal, servings: number): Meal {
  if (servings <= 1) return entry
  return {
    ...entry,
    ...scaleNutrition(entry, 1 / servings),
    portion: entry.portion === undefined ? undefined : Math.round(entry.portion / servings * 10) / 10,
    unit: '1 serving of saved meal',
  }
}

function SaveGroup({ kind, entries, onClose, onSave }: { kind: MealKind; entries: Meal[]; onClose: () => void; onSave: (name: string, servings: number) => void }) {
  const [name, setName] = useState(kind as string)
  const [servings, setServings] = useState('1')
  return <Drawer title="Save a meal" onClose={onClose}>
    <form className="stack" onSubmit={event => { event.preventDefault(); if (name.trim() && Number(servings) >= 1) onSave(name.trim(), Number(servings)) }}>
      <p className="muted">{entries.length} entries will be saved together for quick logging.</p>
      <label className="field">Saved meal name<input value={name} maxLength={50} required onChange={event => setName(event.target.value)} /></label>
      <label className="field">Servings this meal makes<input type="number" min="1" max="100" required inputMode="numeric" value={servings} onChange={event => setServings(event.target.value)} /></label>
      <p className="muted small">Log one serving next time. If you made four servings, each log adds one quarter of the nutrition.</p>
      <Primary type="submit" disabled={!name.trim()}>Save meal group</Primary>
    </form>
  </Drawer>
}

function TargetsSheet({ targets, onSave, onClose }: { targets?: FoodTarget; onSave: (values: FoodTarget) => void; onClose: () => void }) {
  const [input, setInput] = useState(Object.fromEntries(dashboard.map(key => [key, targets?.[key] ? String(targets[key]) : ''])))
  function submit(event: FormEvent) {
    event.preventDefault()
    onSave({ fiber: Number(input.fiber) || undefined, kcal: Number(input.kcal) || 0, protein: Number(input.protein) || undefined, carbs: Number(input.carbs) || undefined, fat: Number(input.fat) || undefined })
  }
  return <Drawer title="My daily targets" onClose={onClose}><form className="stack" onSubmit={submit}>
    <p className="muted">Enter targets you already use. Blank fields track totals without a target.</p>
    {dashboard.map(key => <label className="field" key={key}>{nutrientLabels[key]} ({unitLabel(key)}) target
      <input type="number" inputMode="decimal" min="0" max={key === 'kcal' ? 10000 : 1500} step="any" value={input[key]}
        onChange={event => setInput(previous => ({ ...previous, [key]: event.target.value }))} />
    </label>)}
    <Primary type="submit">Save targets</Primary>
  </form></Drawer>
}

const detailKeys = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'] as const
const inputFor = (meal?: Meal) => Object.fromEntries(detailKeys.map(key => [key, meal?.[key] !== undefined ? String(meal[key]) : '']))

function EditorSheet({ editor, day, catalog, catalogState, retryCatalog, customFoods, onClose, onSubmit, onRemove }: {
  editor: Editor; day: string; catalog: CatalogFood[]; catalogState: 'loading' | 'ready' | 'failed'; retryCatalog: () => void;
  customFoods: Meal[]; onClose: () => void; onSubmit: (meal: Meal, remember: boolean) => void; onRemove: (id: string) => void
}) {
  const existing = editor.meal ? withMealDefaults(editor.meal) : undefined
  const [meal, setMeal] = useState(editor.kind)
  const [mode, setMode] = useState<'search' | 'manual'>(editor.manual || existing || editor.product ? 'manual' : 'search')
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [selected, setSelected] = useState<CatalogFood | undefined>(() => editor.pick ?? catalog.find(food => food.id === existing?.sourceId))
  const [product, setProduct] = useState<BarcodeFood | undefined>(() => {
    if (editor.product) return editor.product
    if (existing?.barcode && existing.portion) {
      return { ...scaleNutrition(existing, 100 / existing.portion), barcode: existing.barcode, name: existing.name }
    }
    return undefined
  })
  const [unit, setUnit] = useState(editor.pick ? '0' : 'g')
  const [amount, setAmount] = useState(editor.pick ? '1' : String(existing?.portion ?? 100))
  const [name, setName] = useState(existing?.name ?? '')
  const [fields, setFields] = useState(inputFor(existing))
  const [remember, setRemember] = useState(false)
  const [removing, setRemoving] = useState(false)
  const results = deferred.trim() ? searchCatalog(catalog, deferred, 22) : quickStarts.flatMap(id => catalog.filter(item => item.id === id))
  const matchingCustom = customFoods.filter(item => !deferred || item.name.toLowerCase().includes(deferred.trim().toLowerCase())).slice(0, 5)
  const source = selected ?? product
  const customUnits = selected?.portions ?? []
  const baseGrams = unit === 'oz' ? 28.3495 : unit === 'g' ? 1 : customUnits[Number(unit)]?.[1] ?? 1
  const grams = Number(amount) * baseGrams
  const estimate = source && Number.isFinite(grams) && grams > 0 ? scaleNutrition(source, grams / 100) : null

  function choose(food: CatalogFood) {
    setSelected(food)
    setProduct(undefined)
    setAmount('100')
    setUnit('g')
  }

  function manualFrom(food: Meal) {
    setFields(inputFor(food))
    setName(food.name)
    setMode('manual')
    setSelected(undefined)
    setProduct(undefined)
  }

  function finish(event: FormEvent) {
    event.preventDefault()
    const core = { id: existing?.id ?? newId(), day: existing?.day ?? day, meal }
    if (source && estimate) {
      const portion = unit === 'g' ? grams + ' g' : unit === 'oz' ? amount + ' oz' : amount + ' × ' + customUnits[Number(unit)]?.[0]
      onSubmit({ ...core, ...estimate, name: source.name, portion: Math.round(grams * 10) / 10, unit: portion, approximate: true, sourceId: selected?.id, barcode: product?.barcode }, false)
      return
    }
    if (mode !== 'manual' || !name.trim() || fields.kcal === '') return
    const values: Meal = { ...core, name: name.trim(), kcal: Number(fields.kcal) }
    for (const key of detailKeys) {
      if (key !== 'kcal' && fields[key] !== '') values[key] = Number(fields[key])
    }
    onSubmit(values, remember)
  }

  const title = existing ? 'Edit meal' : selected || product ? 'Review food' : 'Log a meal'
  return <Drawer title={title} onClose={onClose}>
    {removing && existing ? <div className="stack"><p className="muted">Remove {existing.name} from this day?</p>
      <Primary onClick={() => onRemove(existing.id)}>Remove meal</Primary><button className="secondary" onClick={() => setRemoving(false)}>Keep entry</button>
    </div> : <form className="stack" onSubmit={finish}>
      <label className="field">Meal group
        <select value={meal} onChange={event => setMeal(event.target.value as MealKind)}>{mealKinds.map(kind => <option key={kind}>{kind}</option>)}</select>
      </label>
      {!source && <div className="segmented" role="group" aria-label="How to log food">
        <button type="button" aria-pressed={mode === 'search'} onClick={() => setMode('search')}><Search size={16} />Search</button>
        <button type="button" aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}><CirclePlus size={16} />Quick add</button>
      </div>}

      {!source && mode === 'search' && <>
        <label className="field">Search foods<input type="search" placeholder="e.g. dal, roti, banana" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {catalogState === 'loading' && <p className="muted small" role="status">Loading the USDA catalog…</p>}
        {catalogState === 'failed' && <div className="notice" role="status">Catalog unavailable. Try Quick add. <button type="button" className="text-button" onClick={retryCatalog}>Retry</button></div>}
        {!results.length && !matchingCustom.length && catalogState === 'ready' && <p className="muted small">No food found. Try one ingredient, a simpler name, or Quick add.</p>}
        <div className="food-results">
          {matchingCustom.map(food => <button type="button" key={food.id} className="list-row" onClick={() => manualFrom(food)}>
            <Bookmark size={17} /><span className="grow"><strong>{food.name}</strong><small>My Foods · {Math.round(food.kcal)} kcal</small></span><ChevronRight size={16} />
          </button>)}
          {results.map(food => <button type="button" key={food.id} className="list-row" onClick={() => choose(food)}>
            <Search size={16} /><span className="grow"><strong>{food.name}</strong><small>{food.id < 0 ? 'Recipe estimate' : 'USDA'} · {Math.round(food.kcal)} kcal per 100 g</small></span><ChevronRight size={16} />
          </button>)}
        </div>
      </>}

      {source && <>
        <div className="picked-food"><strong>{source.name}</strong><small>{selected ? selected.id < 0 ? 'Estimated recipe using USDA ingredients' : 'USDA reference values' : 'Open Food Facts product entry'} · per 100 g</small></div>
        <div className="nutrition-fields">
          <label className="field">{unit === 'g' ? 'Portion in grams' : 'Amount'}<input type="number" inputMode="decimal" min=".05" max={unit === 'g' ? '10000' : unit === 'oz' ? '350' : '30'} step="any" value={amount} required onChange={event => setAmount(event.target.value)} /></label>
          <label className="field">Serving unit<select value={unit} onChange={event => { setUnit(event.target.value); setAmount(event.target.value === 'g' ? '100' : '1') }}>
            <option value="g">Grams</option><option value="oz">Ounces</option>
            {customUnits.map(([label, weight], index) => <option key={label + index} value={index}>{label} ({weight} g)</option>)}
          </select></label>
        </div>
        {estimate && <div className="preview-macros" aria-label="Portion nutrition">
          {dashboard.map(key => <span key={key}><strong>{estimate[key] !== undefined ? displayNutrient(key, estimate[key]) : '–'}</strong> {unitLabel(key)}<small>{nutrientLabels[key]}</small></span>)}
        </div>}
        <p className="muted small">Estimates depend on the exact product and portion. Compare packaged foods with the label.</p>
        <button type="button" className="text-button" onClick={() => {
          setSelected(undefined)
          setProduct(undefined)
          setMode('search')
        }}>Choose a different food</button>
        <Primary type="submit" disabled={!estimate}>{existing ? 'Save meal changes' : 'Save meal'}</Primary>
      </>}

      {!source && mode === 'manual' && <>
        <label className="field">Meal name<input value={name} maxLength={100} required onChange={event => setName(event.target.value)} /></label>
        <div className="nutrition-fields">
          {macroKeys.map(key => <label className="field" key={key}>{nutrientLabels[key]} ({unitLabel(key)})
            <input type="number" required={key === 'kcal'} inputMode="decimal" min="0" max={key === 'kcal' ? '10000' : '1500'} step="any" value={fields[key]}
              onChange={event => setFields(previous => ({ ...previous, [key]: event.target.value }))} />
          </label>)}
        </div>
        <details className="extra-nutrients"><summary>More nutrients</summary><div className="nutrition-fields">
          {(['fiber', 'sugar', 'sodium'] as const).map(key => <label className="field" key={key}>{nutrientLabels[key]} ({unitLabel(key)})
            <input type="number" inputMode="decimal" min="0" max={key === 'sodium' ? '50000' : '2000'} step="any" value={fields[key]} onChange={event => setFields(previous => ({ ...previous, [key]: event.target.value }))} />
          </label>)}
        </div></details>
        <p className="muted small">Enter values for the portion you ate. Blank nutrients stay unspecified.</p>
        <label className="row small"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />Save this as a custom food</label>
        <Primary type="submit" disabled={!name.trim() || fields.kcal === ''}>{existing ? 'Save meal changes' : 'Save meal'}</Primary>
      </>}
      {existing && <button type="button" className="text-button" onClick={() => setRemoving(true)}><Trash2 size={15} />Delete meal</button>}
    </form>}
  </Drawer>
}
