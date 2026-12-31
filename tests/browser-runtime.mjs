import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

export async function openBrowser() {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  const detected = existsSync(chrome) ? chrome : existsSync(edge) ? edge : undefined
  const executablePath = process.env.BROWSER_PATH || detected
  const requested = process.env.FIRST_FOUR_URL
  const entry = requested || 'http://127.0.0.1:4383/'
  const server = requested ? undefined : spawn(process.execPath, [
    resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4383', '--strictPort',
  ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })

  try {
    if (server) {
      await new Promise((accept, reject) => {
        const timeout = setTimeout(() => reject(new Error('The preview server did not start. Run npm run build first.')), 10000)
        server.on('error', reject)
        server.on('exit', code => { clearTimeout(timeout); reject(new Error('Preview exited with ' + code)) })
        server.stderr.on('data', data => process.stderr.write(data))
        server.stdout.on('data', data => {
          if (String(data).includes('127.0.0.1:4383')) { clearTimeout(timeout); accept() }
        })
      })
    }
    const browser = await chromium.launch({ executablePath, headless: true, chromiumSandbox: true })
    return { browser, entry, close: async () => {
      try { await browser.close() } finally { server?.kill() }
    } }
  } catch (error) {
    server?.kill()
    throw error
  }
}

