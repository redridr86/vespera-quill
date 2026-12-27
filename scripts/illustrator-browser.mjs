import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = resolve(new URL('..', import.meta.url).pathname)
const artifacts = '/opt/cursor/artifacts'
mkdirSync(artifacts, { recursive: true })

function wait(ms) {
  return new Promise((resolveWait) => setTimeout(resolveWait, ms))
}

async function waitFor(url, timeout = 30000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 404) return
    } catch {
      // still starting
    }
    await wait(250)
  }
  throw new Error(`Timed out waiting for ${url}`)
}

function start(command, args, extraEnv = {}) {
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', (chunk) => process.stdout.write(chunk))
  child.stderr.on('data', (chunk) => process.stderr.write(chunk))
  return child
}

const mock = start('node', ['scripts/mock-ai-server.mjs'], { MOCK_AI_PORT: '8787' })
const preview = start('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173'])

try {
  await waitFor('http://127.0.0.1:8787/hits')
  await waitFor('http://127.0.0.1:4173/')

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,900'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0' })
  await page.waitForSelector('.brand')

  await page.evaluate(() => {
    const store = window.__VESPERA_STORE__
    const state = store.getState()
    store.setState({
      demoMode: false,
      connectors: state.connectors.map((connector) => {
        if (connector.id === 'text-primary' || connector.id === 'text-agent') {
          return { ...connector, provider: 'xai', baseUrl: 'http://127.0.0.1:8787/v1', apiKey: 'xai-test-key', model: 'grok-4.7', enabled: true }
        }
        if (connector.id === 'image-primary') {
          return { ...connector, provider: 'xai-image', baseUrl: 'http://127.0.0.1:8787/v1', apiKey: 'xai-test-key', model: 'grok-imagine-image', enabled: true }
        }
        return connector
      }),
    })
  })

  await page.click('button[title="Import cards"]')
  const fileInput = await page.waitForSelector('input[type="file"][accept=".json,.png,.marinara"]')
  await fileInput.uploadFile(resolve(root, 'scripts/fixtures/illustrator-mizuki.json'))
  await page.waitForFunction(() => document.body.innerText.includes('Import 1 card'))
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Import 1 card'))
    button?.click()
  })
  await wait(400)

  await page.click('button.gold-btn')
  await page.waitForFunction(() => document.body.innerText.includes('Choose a chat mode'))
  await page.evaluate(() => {
    const roleplay = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Roleplay'))
    roleplay?.click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('Quick start'))
  await page.evaluate(() => {
    const quick = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Quick start'))
    quick?.click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('Start chat'))
  await page.evaluate(() => {
    const labels = [...document.querySelectorAll('label.cast-pick')]
    for (const label of labels) {
      const box = label.querySelector('input')
      const wanted = label.textContent?.includes('Mizuki')
      if (box && box.checked !== wanted) box.click()
    }
    const start = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Start chat'))
    start?.click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('Mizuki kneels in spilled rice'))
  await page.screenshot({ path: `${artifacts}/illustrator-chat-ready.png`, fullPage: true })

  await page.click('[data-testid="composer-illustrate"]')
  await page.waitForSelector('[data-testid="illustrator-review-dialog"]')
  const reviewText = await page.$eval('[data-testid="illustrator-review-dialog"]', (node) => node.textContent || '')
  if (!reviewText.includes('Review Image Prompt') && !reviewText.includes('Generate')) {
    throw new Error('Review dialog did not show Generate controls.')
  }
  await page.screenshot({ path: `${artifacts}/illustrator-review-dialog.png` })
  await page.click('[data-testid="illustrator-review-generate"]')
  await page.waitForSelector('img.chat-image', { timeout: 20000 })
  await page.screenshot({ path: `${artifacts}/illustrator-message-image.png`, fullPage: true })

  await page.click('[data-testid="open-gallery"]')
  await page.waitForSelector('[data-testid="chat-gallery"]')
  await page.waitForFunction(() => document.querySelector('[data-testid="chat-gallery"]')?.textContent?.includes('Images 1') || document.querySelectorAll('[data-testid="chat-gallery"] img').length > 0)
  await page.screenshot({ path: `${artifacts}/illustrator-gallery.png` })

  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const store = window.__VESPERA_STORE__
    const state = store.getState()
    store.setState({
      connectors: state.connectors.map((connector) => connector.id === 'image-primary'
        ? { ...connector, provider: 'novelai-image', baseUrl: 'http://127.0.0.1:8787', apiKey: 'nai-test-key', model: 'nai-diffusion-4.5-full' }
        : connector),
    })
  })
  await page.click('[data-testid="composer-illustrate"]')
  await page.waitForSelector('[data-testid="illustrator-review-dialog"]')
  await page.screenshot({ path: `${artifacts}/illustrator-novelai-review.png` })
  await page.click('[data-testid="illustrator-review-generate"]')
  await page.waitForFunction(() => document.querySelectorAll('img.chat-image').length >= 1, { timeout: 20000 })
  await page.screenshot({ path: `${artifacts}/illustrator-novelai-image.png`, fullPage: true })

  const hits = await (await fetch('http://127.0.0.1:8787/hits')).json()
  const paths = hits.map((hit) => hit.path)
  if (!paths.some((path) => path.endsWith('/chat/completions'))) throw new Error('Writer endpoint was not called.')
  if (!paths.some((path) => path.endsWith('/images/generations'))) throw new Error('xAI image endpoint was not called.')
  if (!paths.some((path) => path.endsWith('/ai/generate-image'))) throw new Error('NovelAI image endpoint was not called.')
  const naiHit = hits.find((hit) => hit.path.endsWith('/ai/generate-image'))
  const naiBody = JSON.parse(naiHit.body)
  if (!naiBody.parameters?.negative_prompt) throw new Error('NovelAI request dropped the negative prompt.')
  if (naiBody.parameters.width !== 1216 && naiBody.parameters.width !== 832) {
    throw new Error(`Unexpected NovelAI size ${naiBody.parameters.width}x${naiBody.parameters.height}`)
  }

  writeFileSync(`${artifacts}/illustrator-browser-result.json`, JSON.stringify({ ok: true, paths }, null, 2))
  await browser.close()
  console.log('Illustrator browser test passed.')
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  mock.kill('SIGTERM')
  preview.kill('SIGTERM')
  process.exit(process.exitCode ?? 0)
}
