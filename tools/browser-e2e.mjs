#!/usr/bin/env node
/**
 * Real-browser end-to-end checks for the Task Complete Reminder client bundle.
 *
 * Starts a static server, launches a temporary headless Edge/Chrome profile,
 * drives tests/browser-harness.html through the Chrome DevTools Protocol and
 * optionally saves README screenshots.
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const wantScreenshots = process.argv.includes('--screenshots')
const includeLocalBgm = existsSync(join(root, 'assets', 'music', 'dengdengdeng.mp3')) && process.env.EXCLUDE_LOCAL_BGM !== '1'
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
}

function edgeCandidates() {
  return [
    process.env.EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean)
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve(server.address().port))
  })
}

const server = createServer((request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
    const relative = normalize(pathname).replace(/^([/\\])+/, '')
    const file = join(root, relative)
    if (!file.startsWith(root) || !existsSync(file)) {
      response.writeHead(404).end('not found')
      return
    }
    response.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    })
    response.end(readFileSync(file))
  } catch (error) {
    response.writeHead(500).end(String(error))
  }
})

const serverPort = await listen(server)
const edgePath = edgeCandidates().find((candidate) => existsSync(candidate))
assert.ok(edgePath, 'No Edge/Chrome executable found. Set EDGE_PATH to run the browser test.')
const profileDir = mkdtempSync(join(tmpdir(), 'dsh-tcr-edge-'))

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port
      probe.close(() => resolve(port))
    })
  })
}

const debugPort = await freePort()
const url = `http://127.0.0.1:${serverPort}/tests/browser-harness.html`
const browser = spawn(edgePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--autoplay-policy=no-user-gesture-required',
  '--window-size=1280,900',
  '--lang=zh-CN',
  '--accept-lang=zh-CN',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profileDir}`,
  url,
], { stdio: 'ignore' })

let browserExited = false
browser.once('exit', () => { browserExited = true })

async function waitForTarget() {
  const deadline = Date.now() + 20000
  while (Date.now() < deadline) {
    if (browserExited) throw new Error('browser exited before exposing DevTools')
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`)
      const targets = await response.json()
      const page = targets.find((target) => target.type === 'page' && target.url.includes('browser-harness.html'))
      if (page && page.webSocketDebuggerUrl) return page
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('timed out waiting for the browser target')
}

const target = await waitForTarget()
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let sequence = 0
const pending = new Map()
const browserErrors = []
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(`${message.error.message}`))
    else resolve(message.result)
  } else if (message.method === 'Runtime.exceptionThrown') {
    browserErrors.push(message.params.exceptionDetails?.text || 'exception')
  }
})

function send(method, params = {}) {
  const id = ++sequence
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

await send('Runtime.enable')
await send('Page.enable')

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  })
  if (result.exceptionDetails) {
    const description = result.exceptionDetails.exception?.description || result.exceptionDetails.text
    throw new Error(`page evaluation failed: ${description}\n${expression}`)
  }
  return result.result?.value
}

for (let attempt = 0; attempt < 100; attempt++) {
  if (await evaluate('document.readyState === "complete" && typeof window.__harness === "object"').catch(() => false)) break
  await new Promise((resolve) => setTimeout(resolve, 100))
}
const language = await evaluate('navigator.language')

const zh = String(language || '').toLowerCase().startsWith('zh')
const ui = (zhText, enText) => (zh ? zhText : enText)
const defaultMusicName = ui('极光晨钟', 'Aurora chime')
const defaultTrackId = 'aurora'
const call = (name, ...args) => evaluate(`window.__harness.${name}(${args.map((arg) => JSON.stringify(arg)).join(',')})`)
const text = (selector) => evaluate(`window.__harness.text(${JSON.stringify(selector)})`)
const exists = (selector) => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)
const rootHidden = () => evaluate('document.getElementById("dsh-tcr-v2-root").hidden')
const noPageErrors = async () => {
  const errors = await evaluate('window.__harnessErrors.slice()')
  assert.deepEqual(errors, [], 'page should have no unhandled errors')
}

async function reset() {
  await call('unmount')
  await evaluate('localStorage.clear(); window.__harnessErrors = []; true')
  await call('clearAsset')
}

async function lastPlay() {
  return await evaluate(`(() => {
    const call = window.__harness.playCalls.at(-1)
    return call ? { len: call.src.length, prefix: call.src.slice(0, 48), volume: call.volume } : null
  })()`)
}

async function screenshot(name) {
  if (!wantScreenshots) return
  const clip = await evaluate(`(() => {
    const card = document.querySelector('.dsh-tcr-card')
    if (card) {
      const rect = card.getBoundingClientRect()
      const pad = 52
      const x = Math.max(0, rect.x - pad)
      const y = Math.max(0, rect.y - pad)
      return {
        x, y,
        width: Math.min(window.innerWidth - x, rect.width + pad * 2),
        height: Math.min(window.innerHeight - y, rect.height + pad * 2),
        scale: 1,
      }
    }
    const stage = document.querySelector('.dsh-tcr-strict-stage')
    if (!stage) return null
    const rect = stage.getBoundingClientRect()
    const left = Math.max(0, rect.x - 190)
    const top = Math.max(0, rect.y - 96)
    return {
      x: left,
      y: top,
      width: Math.min(window.innerWidth - left, rect.right - left + 58),
      height: Math.min(window.innerHeight - top, rect.bottom - top + 52),
      scale: 1,
    }
  })()`)
  if (!clip) return
  const shot = await send('Page.captureScreenshot', { format: 'png', clip })
  const dir = join(root, 'docs', 'screenshots')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, name), Buffer.from(shot.data, 'base64'))
  console.log(`  saved docs/screenshots/${name}`)
}

const results = []
async function scenario(name, body) {
  process.stdout.write(`- ${name} ... `)
  await reset()
  await body()
  await noPageErrors()
  results.push(name)
  console.log('ok')
}

console.log(`browser: ${edgePath}`)
console.log(`navigator.language: ${language}`)

await scenario('popup and default Aurora melody appear after a running task stops', async () => {
  await call('mount', { sessions: [{ id: 'task-1', displayTitle: '重构登录模块', running: false }] })
  assert.equal(await rootHidden(), true, 'no popup before a task completes')
  assert.equal((await evaluate('window.__harness.playCalls.length')), 0)
  await call('complete', 'task-1')
  await call('settle', 120)
  assert.equal(await rootHidden(), false)
  assert.equal(await text('#dsh-tcr-title'), ui('任务已完成', 'Task complete'))
  assert.match(await text('.dsh-tcr-session'), /重构登录模块/)
  assert.equal(await text('[data-role="music-name"]'), defaultMusicName)
  const played = await lastPlay()
  assert.ok(played.prefix.startsWith('data:audio/mpeg;base64,'), 'default melody should be an inline MP3 data URL')
  assert.ok(played.len > 100000, 'default melody should carry real audio bytes')
  assert.equal(played.volume, 0.8)
  assert.deepEqual(await evaluate('window.__harness.audioInstances.length'), 1)
  await screenshot('reminder-popup.png')
  await call('click', '[data-action="dismiss"]')
  assert.equal(await rootHidden(), true, 'dismiss closes the popup')
})

await scenario('built-in music and volume can be changed and persist across reloads', async () => {
  await call('mount', { sessions: [{ id: 'task-1', displayTitle: '重构登录模块', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 80)
  const defaultLen = (await lastPlay()).len
  await call('click', '[data-action="settings"]')
  await call('settle', 80)
  assert.ok(await exists('#dsh-tcr-settings-title'))
  assert.equal(await evaluate('document.querySelectorAll("[data-track]").length'), includeLocalBgm ? 5 : 4)
  assert.equal(await evaluate(`document.querySelector("[data-track=${defaultTrackId}]").getAttribute("aria-checked")`), 'true')
  await call('chooseTrack', 'victory')
  assert.equal(await evaluate('document.querySelector("[data-track=victory]").getAttribute("aria-checked")'), 'true')
  await call('setVolume', 50)
  assert.equal(await text('[data-role="volume-value"]'), '50%')
  await call('settle', 420)
  await screenshot('music-settings.png')
  await call('click', '[data-action="preview"]')
  await call('settle', 60)
  const preview = await lastPlay()
  assert.ok(preview.prefix.startsWith('data:audio/mpeg;base64,'))
  assert.equal(preview.volume, 0.5)
  assert.notEqual(preview.len, defaultLen, 'preview should use the selected melody, not the default')
  const victoryLen = preview.len
  await call('finishAudio')
  await call('click', '.dsh-tcr-card-settings .dsh-tcr-btn-primary')
  await call('settle', 80)
  assert.ok(await exists('[data-action="dismiss"]'), 'saving returns to the reminder popup')
  assert.equal(await text('[data-role="music-name"]'), ui('轻快凯旋', 'Bright fanfare'))
  assert.match(await text('[data-role="notice"]'), zh ? /已保存/ : /Saved/)
  const stored = await evaluate('JSON.parse(localStorage.getItem("dsh-plugin-task-complete-reminder-v2:preferences:v1"))')
  assert.equal(stored.trackId, 'victory')
  assert.equal(stored.volume, 0.5)

  await call('unmount')
  await call('settle', 30)
  await call('mount', { sessions: [{ id: 'task-2', displayTitle: '生成周报', running: false }] })
  await call('complete', 'task-2')
  await call('settle', 100)
  const replay = await lastPlay()
  assert.equal(replay.len, victoryLen, 'saved victory melody should replay after remount')
  assert.equal(replay.volume, 0.5, 'saved volume should replay after remount')
  assert.equal(await text('[data-role="music-name"]'), ui('轻快凯旋', 'Bright fanfare'))
})

await scenario('a local audio file can replace the music and survives a remount', async () => {
  await call('mount', { sessions: [{ id: 'task-1', displayTitle: '整理会议纪要', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 80)
  await call('click', '[data-action="settings"]')
  await call('settle', 80)
  await call('chooseFile', 'my-focus-song.mp3', [73, 68, 51, 4, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4])
  await call('settle', 40)
  assert.equal(await evaluate('document.querySelector("[data-track=custom]").getAttribute("aria-checked")'), 'true')
  assert.match(await text('.dsh-tcr-custom-status'), /my-focus-song\.mp3/)
  await call('click', '[data-action="preview"]')
  await call('settle', 80)
  const preview = await lastPlay()
  assert.ok(preview.prefix.startsWith('blob:'), 'selected local file should preview through an object URL')
  assert.equal(preview.volume, 0.8)
  await call('finishAudio')
  await call('click', '.dsh-tcr-card-settings .dsh-tcr-btn-primary')
  await call('settle', 100)
  assert.equal(await text('[data-role="music-name"]'), 'my-focus-song.mp3')
  const asset = await evaluate('window.__harness.readAsset().then((b) => b ? { size: b.size, type: b.type } : null)')
  assert.deepEqual(asset, { size: 15, type: 'audio/mpeg' })
  assert.equal(await rootHidden(), false)
  await call('settle', 420)
  await screenshot('reminder-custom-file.png')

  await call('unmount')
  await call('settle', 30)
  await call('mount', { sessions: [{ id: 'task-2', displayTitle: '整理会议纪要', running: false }] })
  await call('complete', 'task-2')
  await call('settle', 120)
  const replay = await lastPlay()
  assert.ok(replay.prefix.startsWith('blob:'), 'persisted local audio should replay after remount')
  assert.equal(await text('[data-role="music-name"]'), 'my-focus-song.mp3')
})

await scenario('a direct audio URL can be used as the reminder music', async () => {
  const songUrl = 'https://media.example.com/audio/ding.mp3'
  await call('mount', { sessions: [{ id: 'task-1', displayTitle: '发布新版本', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 80)
  await call('click', '[data-action="settings"]')
  await call('settle', 80)
  await call('useUrl', 'not a url')
  await call('settle', 30)
  assert.ok(await exists('.dsh-tcr-error:not([hidden])'), 'invalid URL should show an error')
  await call('useUrl', songUrl)
  await call('settle', 30)
  assert.equal(await evaluate('document.querySelector("[data-track=custom]").getAttribute("aria-checked")'), 'true')
  await call('click', '[data-action="preview"]')
  await call('settle', 60)
  assert.equal(await evaluate('window.__harness.playCalls.at(-1).src'), songUrl)
  await call('finishAudio')
  await call('click', '.dsh-tcr-card-settings .dsh-tcr-btn-primary')
  await call('settle', 80)
  await call('click', '[data-action="dismiss"]')
  await call('settle', 20)
  await call('complete', 'task-1')
  await call('settle', 100)
  assert.equal(await evaluate('window.__harness.playCalls.at(-1).src'), songUrl)
})

await scenario('Host-synced plugin configuration supplies defaults and can disable reminders', async () => {
  await call('mount', { config: { music: 'starlight', volume: 0.4 }, sessions: [{ id: 'task-1', displayTitle: '分析数据', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 100)
  assert.equal(await text('[data-role="music-name"]'), ui('星河小夜曲', 'Starlight lullaby'))
  const played = await lastPlay()
  assert.ok(played.prefix.startsWith('data:audio/mpeg;base64,'))
  assert.equal(played.volume, 0.4)

  await call('unmount')
  await evaluate('localStorage.clear(); true')
  await call('mount', { config: { enabled: false }, sessions: [{ id: 'task-2', displayTitle: '静默任务', running: false }] })
  await call('complete', 'task-2')
  await call('settle', 100)
  assert.equal(await rootHidden(), true, 'enabled=false suppresses popup and music')
  assert.equal(await evaluate('window.__harness.playCalls.length'), 0)

  await call('unmount')
  await call('mount', { config: { music: 'custom', customMusicUrl: 'https://static.example.org/alert.mp3', volume: 0.7 }, sessions: [{ id: 'task-3', displayTitle: '配置直链', running: false }] })
  await call('complete', 'task-3')
  await call('settle', 100)
  assert.equal(await evaluate('window.__harness.playCalls.at(-1).src'), 'https://static.example.org/alert.mp3')
  assert.equal((await lastPlay()).volume, 0.7)
})

await scenario('autoplay blocking falls back to a visible play button and retries on click', async () => {
  await call('mount', { autoplayBlocked: true, sessions: [{ id: 'task-1', displayTitle: '后台任务', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 120)
  assert.equal(await rootHidden(), false)
  assert.match(await text('[data-role="notice"]'), zh ? /自动播放/ : /Autoplay/)
  assert.equal(await text('[data-role="play-label"]'), ui('播放音乐', 'Play music'))
  assert.equal(await evaluate('window.__harness.playCalls.length'), 1)
  await call('click', '[data-action="play"]')
  await call('settle', 80)
  assert.equal(await evaluate('window.__harness.playCalls.length'), 2)
  assert.equal(await text('[data-role="play-label"]'), ui('播放中…', 'Playing…'))
  assert.equal(await evaluate('document.querySelector("[data-role=equalizer]").hidden'), false)
  await call('finishAudio')
  await call('settle', 30)
  assert.equal(await text('[data-role="play-label"]'), ui('试听', 'Play'))
  assert.equal(await evaluate('document.querySelector("[data-role=equalizer]").hidden'), true)
})

await scenario('initial running state is seeded and subagent completions are ignored', async () => {
  await call('mount', { sessions: [{ id: 'run-1', displayTitle: '长任务', running: true }] })
  assert.equal(await rootHidden(), true, 'an already-running task must not pop up on mount')
  await call('complete', 'run-1')
  await call('settle', 100)
  assert.equal(await rootHidden(), false)
  assert.match(await text('.dsh-tcr-session'), /长任务/)
  await call('click', '[data-action="dismiss"]')
  await call('setRunning', 'sub-1', true, { origin: 'subagent', displayTitle: '子代理' })
  await call('setRunning', 'sub-1', false, { origin: 'subagent', displayTitle: '子代理' })
  await call('settle', 60)
  assert.equal(await rootHidden(), true, 'subagent completions should not trigger the reminder')
  assert.equal(await evaluate('window.__harness.playCalls.length'), 1)
})

await scenario('after the music ends the popup exits, a corner character whips, shouts 赶紧干活 and auto-closes', async () => {
  await call('mount', { nativeShake: false, sessions: [{ id: 'task-1', displayTitle: '拖延的任务', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 100)
  const reminderPlay = await lastPlay()
  assert.ok(await exists('.dsh-tcr-card'))
  await call('finishAudio')
  await call('settle', 340)

  assert.equal(await rootHidden(), false)
  assert.equal(await exists('.dsh-tcr-card'), false, 'reminder card should have disappeared')
  assert.equal(await exists('.dsh-tcr-strict'), true, 'strict overlay should replace the popup')
  assert.equal(await evaluate('document.querySelector(".dsh-tcr-strict").dataset.stage'), 'whip')
  assert.equal(await text('[data-role="strict-text"]'), '赶紧干活')
  assert.ok(await exists('[data-role="strict-character"] svg'), 'original character SVG should be present')
  assert.equal(await evaluate('document.documentElement.classList.contains("dsh-tcr-v2-content-shake")'), true, 'non-native fallback should shake the page content')

  const layout = await evaluate(`(() => {
    const stage = document.querySelector('.dsh-tcr-strict-stage').getBoundingClientRect()
    return { rightGap: innerWidth - stage.right, bottomGap: innerHeight - stage.bottom, width: stage.width, height: stage.height }
  })()`)
  assert.ok(layout.rightGap >= 0 && layout.rightGap <= 90, `character should sit in the right corner, gap=${layout.rightGap}`)
  assert.ok(layout.bottomGap >= 0 && layout.bottomGap <= 90, `character should sit in the bottom corner, gap=${layout.bottomGap}`)
  assert.ok(layout.width >= 230 && layout.height >= 180)

  await call('settle', 340)
  assert.equal(await evaluate('window.__harness.playCalls.length'), 2, 'whip crack sound should play after the reminder music')
  const whip = await lastPlay()
  assert.ok(whip.prefix.startsWith('data:audio/mpeg;base64,'))
  assert.notEqual(whip.len, reminderPlay.len)
  assert.ok(whip.len < 50000, 'whip sound should be a short separate audio clip')
  assert.equal(whip.volume, 0.8)
  await screenshot('v2-whip-corner.png')

  await call('settle', 1750)
  assert.equal(await evaluate('document.querySelector(".dsh-tcr-strict").dataset.stage'), 'shout')
  await call('settle', 420)
  const shout = await evaluate(`(() => {
    const el = document.querySelector('[data-role="strict-text"]')
    const style = getComputedStyle(el)
    const face = getComputedStyle(document.querySelector('.dsh-tcr-face-shout'))
    return { text: el.textContent, visibility: style.visibility, opacity: Number(style.opacity), faceVisibility: face.visibility }
  })()`)
  assert.equal(shout.text, '赶紧干活')
  assert.equal(shout.visibility, 'visible')
  assert.ok(shout.opacity > 0.9, `shout line should be fully visible, opacity=${shout.opacity}`)
  assert.equal(shout.faceVisibility, 'visible')
  await screenshot('v2-shout.png')

  await call('settle', 3000)
  assert.equal(await rootHidden(), true, 'strict overlay should auto-close after the shout duration')
  assert.equal(await exists('.dsh-tcr-strict'), false)
})

await scenario('music-only mode plays music and keeps the popup without any whip sequence', async () => {
  await call('mount', { config: { mode: 'music' }, nativeShake: false, sessions: [{ id: 'task-1', displayTitle: '只听音乐', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 120)
  assert.equal(await rootHidden(), false)
  assert.equal(await exists('.dsh-tcr-card'), true)
  const played = await lastPlay()
  assert.ok(played.len > 100000, 'music-only mode should play the melody')
  await call('finishAudio')
  await call('settle', 900)
  assert.equal(await rootHidden(), false, 'music-only popup should remain open after the music ends')
  assert.equal(await exists('.dsh-tcr-card'), true)
  assert.equal(await exists('.dsh-tcr-strict'), false, 'music-only mode must not trigger the whip')
  assert.equal(await evaluate('window.__harness.rpcCalls.length'), 0, 'music-only mode must not request a window shake')
  assert.equal(await evaluate('window.__harness.playCalls.length'), 1, 'music-only mode should play no whip sound')
  assert.equal(await evaluate('document.documentElement.classList.contains("dsh-tcr-v2-content-shake")'), false)
  await call('click', '[data-action="dismiss"]')
  assert.equal(await rootHidden(), true)
})

await scenario('whip-only mode skips music and popup, whips immediately, and its settings gear can switch modes', async () => {
  await call('mount', { config: { mode: 'whip' }, nativeShake: false, sessions: [{ id: 'task-1', displayTitle: '立刻干活', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 350)
  assert.equal(await rootHidden(), false)
  assert.equal(await exists('.dsh-tcr-card'), false, 'whip-only mode should not show the music popup')
  assert.equal(await exists('.dsh-tcr-strict'), true, 'whip-only mode should go straight to the strict overlay')
  assert.equal(await evaluate('document.querySelector(".dsh-tcr-strict").dataset.stage'), 'whip')
  assert.equal(await text('[data-role="strict-text"]'), '赶紧干活')
  assert.ok(await exists('[data-role="strict-settings"]'), 'whip-only strict overlay should offer a settings control')
  const calls = await evaluate('window.__harness.playCalls')
  assert.equal(calls.length, 1, 'only the first whip sound should have played by 350ms')
  assert.ok(calls[0].src.length < 50000, 'whip-only mode must not play a reminder melody')
  const rpcCalls = await evaluate('window.__harness.rpcCalls')
  assert.ok(rpcCalls.some((entry) => entry.channel === '/task-reminder-v2' && entry.endpoint === 'shake'), 'whip-only mode should request the window shake')

  await call('pointerDownOn', '[data-role="strict-settings"]')
  await call('settle', 40)
  assert.equal(await exists('.dsh-tcr-strict'), true, 'pointerdown on the settings gear must not dismiss the strict stage')
  await call('click', '[data-role="strict-settings"]')
  await call('settle', 220)
  assert.ok(await exists('#dsh-tcr-settings-title'), 'strict settings gear should open the settings panel')
  assert.equal(await evaluate('document.querySelector("[data-mode=whip]").getAttribute("aria-checked")'), 'true')
  await call('chooseMode', 'music')
  await call('click', '.dsh-tcr-card-settings .dsh-tcr-btn-primary')
  await call('settle', 140)
  assert.equal(await rootHidden(), true, 'saving from whip-only settings should close the overlay')
  const stored = await evaluate('JSON.parse(localStorage.getItem("dsh-plugin-task-complete-reminder-v2:preferences:v1"))')
  assert.equal(stored.mode, 'music')

  await call('unmount')
  await call('settle', 30)
  await call('mount', { sessions: [{ id: 'task-2', displayTitle: '继续任务', running: false }] })
  await call('complete', 'task-2')
  await call('settle', 160)
  assert.equal(await exists('.dsh-tcr-card'), true, 'saved music-only mode should persist after remount')
  assert.equal(await text('[data-role="music-name"]'), defaultMusicName)
  await call('click', '[data-action="dismiss"]')
})

await scenario('the reminder mode selector offers three options and saves whip-only from the popup', async () => {
  await call('mount', { config: { mode: 'both' }, sessions: [{ id: 'task-1', displayTitle: '选择模式', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 100)
  await call('click', '[data-action="settings"]')
  await call('settle', 120)
  assert.equal(await evaluate('document.querySelectorAll("[data-mode]").length'), 3, 'settings should expose three reminder modes')
  assert.equal(await evaluate('document.querySelector("[data-mode=both]").getAttribute("aria-checked")'), 'true')
  await call('chooseMode', 'whip')
  assert.equal(await evaluate('document.querySelector("[data-mode=whip]").getAttribute("aria-checked")'), 'true')
  await call('click', '.dsh-tcr-card-settings .dsh-tcr-btn-primary')
  await call('settle', 380)
  assert.equal(await exists('.dsh-tcr-card'), false)
  assert.equal(await exists('.dsh-tcr-strict'), true, 'saving whip-only from a reminder popup should start the whip sequence')
  assert.equal(await evaluate('document.querySelector(".dsh-tcr-strict").dataset.stage'), 'whip')
  assert.ok(await exists('[data-role="strict-settings"]'))
  await call('pointerDown')
  await call('settle', 70)
  assert.equal(await rootHidden(), true)
  const stored = await evaluate('JSON.parse(localStorage.getItem("dsh-plugin-task-complete-reminder-v2:preferences:v1"))')
  assert.equal(stored.mode, 'whip')
})

await scenario('native window-shake RPC is requested when supported, and a click cancels the strict stage', async () => {
  await call('mount', { nativeShake: true, sessions: [{ id: 'task-1', displayTitle: '需要震动的任务', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 100)
  await call('finishAudio')
  await call('settle', 380)
  assert.equal(await exists('.dsh-tcr-strict'), true)
  const rpcCalls = await evaluate('window.__harness.rpcCalls')
  assert.ok(rpcCalls.some((entry) => entry.channel === '/task-reminder-v2' && entry.endpoint === 'shake'), 'host shake RPC should be called')
  assert.equal(await evaluate('document.documentElement.classList.contains("dsh-tcr-v2-content-shake")'), false, 'native shake success should not double-run the CSS fallback')
  await call('pointerDown')
  await call('settle', 70)
  assert.equal(await rootHidden(), true, 'a click during the strict stage should dismiss it immediately')
  assert.equal(await exists('.dsh-tcr-strict'), false)
})

await scenario('closing the popup before the music ends prevents the whip sequence', async () => {
  await call('mount', { nativeShake: false, sessions: [{ id: 'task-1', displayTitle: '及时关闭的任务', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 100)
  await call('click', '[data-action="dismiss"]')
  assert.equal(await rootHidden(), true)
  await call('settle', 900)
  assert.equal(await rootHidden(), true)
  assert.equal(await exists('.dsh-tcr-strict'), false)
  assert.equal(await evaluate('window.__harness.rpcCalls.length'), 0)
  assert.equal(await evaluate('window.__harness.playCalls.length'), 1)
})

await scenario('when music cannot start, the 10 second fallback still triggers the strict sequence', async () => {
  await call('mount', { autoplayBlocked: true, nativeShake: false, sessions: [{ id: 'task-1', displayTitle: '音乐被拦截的任务', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 160)
  assert.equal(await rootHidden(), false)
  assert.match(await text('[data-role="notice"]'), zh ? /自动播放/ : /Autoplay/)
  await call('settle', 9000)
  assert.equal(await exists('.dsh-tcr-strict'), false, 'strict stage should wait for the 10 second fallback')
  assert.equal(await rootHidden(), false)
  await call('settle', 1350)
  assert.equal(await exists('.dsh-tcr-strict'), true, 'fallback should replace the popup with the strict stage')
  assert.equal(await evaluate('document.querySelector(".dsh-tcr-strict").dataset.stage'), 'whip')
  assert.equal(await exists('.dsh-tcr-card'), false)
  await call('pointerDown')
  await call('settle', 60)
  assert.equal(await rootHidden(), true)
})

await scenario('embedded melody and whip sound are valid MP3 that the browser can decode and play', async () => {
  await call('unmount')
  const playback = await evaluate(`(async () => {
    const bundle = await (await fetch('/lib/client.js')).text()
    const matches = [...bundle.matchAll(new RegExp('data:audio/mpeg;base64,[A-Za-z0-9+/=]+', 'g'))].map((match) => match[0])
    const unique = [...new Set(matches)]
    if (unique.length < 2) return { error: 'missing embedded audio' }
    const melodySrc = unique.reduce((a, b) => (a.length >= b.length ? a : b))
    const sfxSrc = unique.reduce((a, b) => (a.length <= b.length ? a : b))
    async function test(src, waitMs) {
      const audio = new window.__harness.NativeAudio()
      audio.volume = 0
      audio.src = src
      await audio.play()
      await new Promise((resolve) => setTimeout(resolve, waitMs))
      const result = { paused: audio.paused, duration: audio.duration, currentTime: audio.currentTime, readyState: audio.readyState }
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      return result
    }
    return { count: unique.length, melody: await test(melodySrc, 500), sfx: await test(sfxSrc, 320) }
  })()`)
  assert.equal(playback.error, undefined)
  assert.ok(playback.count >= 2)
  assert.equal(playback.melody.paused, false, 'native audio element should play the melody')
  assert.ok(playback.melody.duration > 5, 'decoded melody duration should be real audio, got ' + playback.melody.duration)
  assert.ok(playback.melody.currentTime > 0.1, 'melody playback should advance')
  assert.ok(playback.melody.readyState >= 2)
  assert.equal(playback.sfx.paused, false, 'native audio element should play the whip sound')
  assert.ok(playback.sfx.duration > 0.3 && playback.sfx.duration < 3, 'decoded whip duration should be short, got ' + playback.sfx.duration)
  assert.ok(playback.sfx.currentTime > 0.05, 'whip sound playback should advance')
})

await scenario('unmounting the plugin removes the popup, styles and listeners', async () => {
  await call('mount', { sessions: [{ id: 'task-1', displayTitle: '清理测试', running: false }] })
  await call('complete', 'task-1')
  await call('settle', 80)
  assert.equal(await exists('#dsh-tcr-v2-root'), true)
  assert.equal(await exists('#dsh-tcr-v2-style'), true)
  await call('unmount')
  await call('settle', 30)
  assert.equal(await exists('#dsh-tcr-v2-root'), false)
  assert.equal(await exists('#dsh-tcr-v2-style'), false)
})

assert.deepEqual(browserErrors, [], 'no runtime exceptions should be reported by the browser')
console.log(`\n${results.length} browser scenarios passed.`)
socket.close()
browser.kill()
server.close()
try { rmSync(profileDir, { recursive: true, force: true }) } catch {}
