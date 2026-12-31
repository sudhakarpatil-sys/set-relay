// Prints the two one-page notes in docs/ to PDF.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openBrowser } from './browser-runtime.mjs'

const release = process.env.SET_RELAY_RELEASE || 'release/v6'
mkdirSync(release, { recursive: true })
const { browser, close } = await openBrowser()
try {
  const page = await browser.newPage()
  for (const [source, target] of [['product-note', 'Set-Relay-product-note'], ['ai-use', 'Set-Relay-AI-use-notes']]) {
    await page.goto(pathToFileURL(resolve('docs', source + '.html')).href)
    await page.pdf({ path: release + '/' + target + '.pdf', preferCSSPageSize: true, printBackground: true, tagged: true })
  }
} finally {
  await close()
}
