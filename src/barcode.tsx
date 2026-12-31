import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Barcode, Camera, ImageUp } from 'lucide-react'
import type { IScannerControls } from '@zxing/browser'
import { Drawer, Primary } from './ui'
import type { BarcodeFood } from './nutrition'

export function BarcodeLookup({ onClose, onFound, onManual }: {
  onClose: () => void; onFound: (food: BarcodeFood) => void; onManual: () => void
}) {
  const [code, setCode] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [camera, setCamera] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const scanner = useRef<IScannerControls | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => {
    scanner.current?.stop()
    request.current?.abort()
  }, [])

  useEffect(() => {
    if (!camera || !video.current) return
    let listening = true
    const element = video.current
    let controls: IScannerControls | undefined
    void (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        if (!listening) return
        const reader = new BrowserMultiFormatReader()
        controls = await reader.decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' } } }, element, (result, _error, current) => {
          if (!listening || !result) return
          setCode(result.getText())
          setFeedback('Barcode ready. Look up the product to check its nutrition.')
          current.stop()
          setCamera(false)
        })
        if (listening) scanner.current = controls
        else controls.stop()
      } catch {
        if (!listening) return
        setFeedback('Camera access is unavailable. Upload a barcode photo or type the numbers.')
        setCamera(false)
      }
    })()
    return () => {
      listening = false
      controls?.stop()
    }
  }, [camera])

  async function readImage(file?: File) {
    if (!file) return
    if (file.size > 15_000_000) {
      setFeedback('Choose a smaller photo of the barcode.')
      return
    }
    const url = URL.createObjectURL(file)
    setBusy(true)
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      const reader = new BrowserMultiFormatReader()
      const result = await reader.decodeFromImageUrl(url)
      setCode(result.getText())
      setFeedback('Barcode read from the photo. Look up its product details.')
    } catch {
      setFeedback('The barcode could not be read. Try a clear photo or enter the numbers.')
    } finally {
      URL.revokeObjectURL(url)
      setBusy(false)
      if (imageInput.current) imageInput.current.value = ''
    }
  }

  async function lookup(event: FormEvent) {
    event.preventDefault()
    const clean = code.replace(/\s/g, '')
    if (!/^\d{8}$|^\d{12,14}$/.test(clean)) {
      setFeedback('Enter an 8-, 12-, 13-, or 14-digit barcode.')
      return
    }
    setBusy(true)
    setFeedback('Looking up the product…')
    const controller = new AbortController()
    request.current = controller
    try {
      const response = await fetch('/api/barcode?code=' + encodeURIComponent(clean), { signal: controller.signal })
      const data = await response.json()
      if (!response.ok) {
        setFeedback(data.error || 'No product found. Use the package label.')
        return
      }
      onFound(data)
    } catch {
      if (!controller.signal.aborted) setFeedback('Lookup unavailable. You can still log the package label.')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <Drawer title="Scan or look up a barcode" onClose={onClose}>
    <div className="stack">
      <p className="muted">Use a package barcode. The photo stays on your device. Lookup sends only the barcode to Open Food Facts.</p>
      <div className="row wrap">
        <button type="button" className="secondary" disabled={busy} onClick={() => { setFeedback(''); setCamera(value => !value) }}><Camera size={17} />{camera ? 'Stop camera' : 'Use camera'}</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => imageInput.current?.click()}><ImageUp size={17} />Barcode photo</button>
      </div>
      <input ref={imageInput} type="file" accept="image/*" aria-label="Upload barcode photo" hidden onChange={event => {
        setCamera(false)
        void readImage(event.target.files?.[0])
      }} />
      {camera && <video ref={video} autoPlay muted playsInline className="barcode-video" aria-label="Barcode camera preview" />}
      <form className="stack" onSubmit={event => void lookup(event)}>
        <label className="field">Barcode numbers<input value={code} maxLength={22} inputMode="numeric" onChange={event => setCode(event.target.value)} placeholder="Enter the digits on the package" /></label>
        <Primary type="submit" disabled={busy || !code.trim()}>Look up product</Primary>
      </form>
      {feedback && <p className="notice" role="status"><Barcode size={17} />{feedback}</p>}
      <button className="text-button" onClick={onManual}>Enter nutrition from the label</button>
      <a className="text-button" href="https://world.openfoodfacts.org/terms-of-use" target="_blank" rel="noreferrer">Open Food Facts data and terms</a>
    </div>
  </Drawer>
}

