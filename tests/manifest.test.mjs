import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFileSync(join(root, file), 'utf8')
const manifest = JSON.parse(read('package.json'))
const hasLocalBgm = existsSync(join(root, 'assets', 'music', 'dengdengdeng.mp3'))
const includeLocalBgm = hasLocalBgm && process.env.EXCLUDE_LOCAL_BGM !== '1'

test('manifest declares an independent v2 DSH bundle, browser face and publisher metadata', () => {
  assert.equal(manifest.name, 'dsh-plugin-task-complete-reminder-v2')
  assert.equal(manifest.version, '2.1.0')
  assert.equal(manifest.author, 'mike wen')
  assert.equal(manifest.license, 'MIT')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-api-session-controller'))
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-connection'))
  assert.ok(manifest.exports['.'].endsWith('lib/index.js'))
  assert.ok(manifest.exports['./client'].endsWith('lib/client.js'))
  assert.match(manifest.engines.dsh, />=0\.3\.0-rc\.5/)
})

test('bundle patch inserts the v2 row by package name', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /^-\s+insert:/m)
  assert.match(patch, /id:\s*task-complete-reminder-v2/)
  assert.match(patch, /name:\s*dsh-plugin-task-complete-reminder-v2/)
})

test('host face exports the v2 config schema and registers the native shake channel', async () => {
  const source = read('lib/index.js')
  assert.match(source, /\/task-reminder-v2/)
  assert.match(source, /shake-window\.ps1/)
  const mod = await import('../lib/index.js')
  assert.equal(mod.name, 'task-complete-reminder-v2')
  assert.equal(typeof mod.apply, 'function')
  const config = mod.Config({})
  assert.equal(config.music.get(), 'aurora')
  assert.equal(config.mode.get(), 'both')
  assert.ok(config.enabled && typeof config.enabled.get === 'function')
  assert.ok(config.music && typeof config.music.get === 'function')
  assert.ok(config.volume && typeof config.volume.get === 'function')
  assert.ok(config.customMusicUrl && typeof config.customMusicUrl.get === 'function')
})

test('client bundle is a self-contained v2 factory with music, whip sound and character SVG', () => {
  const bundle = read('lib/client.js')
  assert.ok(bundle.startsWith('window.__ModuleLoader__.load('))
  assert.ok(bundle.includes('id:"dsh-plugin-task-complete-reminder-v2"'))
  assert.ok(bundle.includes('module.exports.inject'))
  assert.ok(bundle.includes('module.exports.apply'))
  assert.ok(bundle.includes('task-reminder-v2'))
  assert.ok(bundle.includes('dsh-tcr-whip-group'))
  assert.ok(bundle.includes('dsh-tcr-face-shout'))
  assert.ok(bundle.includes('赶紧干活'))
  const matches = [...bundle.matchAll(/data:audio\/mpeg;base64,([A-Za-z0-9+/=]+)/g)]
  assert.equal(matches.length, includeLocalBgm ? 5 : 4, 'built-in tracks and one whip sound should be inlined')
  let melodies = 0
  let sfx = 0
  for (const match of matches) {
    const bytes = Buffer.from(match[1], 'base64')
    assert.ok(bytes.subarray(0, 3).toString('latin1') === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))
    if (bytes.length > 50000) melodies += 1
    else if (bytes.length > 4000) sfx += 1
  }
  assert.equal(melodies, includeLocalBgm ? 4 : 3, 'the built-in tracks should be embedded melodies')
  assert.equal(sfx, 1, 'the whip crack should be embedded as a short sound effect')
})

test('shipped music, character, native-shake helper and documentation assets exist', () => {
  for (const name of ['aurora', 'starlight', 'victory']) {
    const file = join(root, 'assets', 'music', `${name}.mp3`)
    assert.ok(existsSync(file))
    assert.ok(statSync(file).size > 50000)
  }
  if (hasLocalBgm) {
    const bgm = join(root, 'assets', 'music', 'dengdengdeng.mp3')
    assert.ok(statSync(bgm).size > 50000)
  }
  assert.ok(statSync(join(root, 'assets', 'sfx', 'whip-crack.mp3')).size > 4000)
  assert.ok(read('assets/character.svg').includes('dsh-tcr-whip-group'))
  assert.ok(read('assets/win/shake-window.ps1').includes('SetWindowPos'))
  for (const file of ['icon.svg', 'README.md', 'README.zh.md', 'LICENSE', 'docs/DETAIL.md', 'docs/DETAIL.zh.md']) {
    assert.ok(existsSync(join(root, file)), `${file} should exist`)
  }
})

