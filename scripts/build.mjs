#!/usr/bin/env node
/**
 * Build the browser bundle for DSH's client module loader.
 *
 * The source is deliberately dependency-free browser JavaScript, so this
 * script inlines the built-in music, whip sound effect and original character SVG,
 * then wraps the factory in the registration envelope DSH serves under /plugins.
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const trackFiles = {
  dengdengdeng: 'dengdengdeng.mp3',
  aurora: 'aurora.mp3',
  starlight: 'starlight.mp3',
  victory: 'victory.mp3',
}

const skipLocalBgm = process.env.EXCLUDE_LOCAL_BGM === '1'
const tracks = {}
for (const [id, file] of Object.entries(trackFiles)) {
  const fullPath = join(root, 'assets', 'music', file)
  // The Pleasant Goat BGM is an optional local-only track. Public builds set
  // EXCLUDE_LOCAL_BGM=1 and a clean checkout simply does not contain the file.
  if (id === 'dengdengdeng' && (skipLocalBgm || !existsSync(fullPath))) continue
  const bytes = await readFile(fullPath)
  tracks[id] = `data:audio/mpeg;base64,${bytes.toString('base64')}`
}

const whipBytes = await readFile(join(root, 'assets', 'sfx', 'whip-crack.mp3'))
const whipSound = `data:audio/mpeg;base64,${whipBytes.toString('base64')}`
const character = await readFile(join(root, 'assets', 'character.svg'), 'utf8')

let source = await readFile(join(root, 'src', 'client', 'index.js'), 'utf8')
source = source.replace(/^\uFEFF/, '')
for (const slot of ['__BUILTIN_TRACKS__', '__WHIP_SOUND__', '__CHARACTER_SVG__']) {
  if (!source.includes(slot)) throw new Error(`client source is missing the ${slot} slot`)
}
source = source.replace('__BUILTIN_TRACKS__', () => JSON.stringify(tracks))
source = source.replace('__WHIP_SOUND__', () => JSON.stringify(whipSound))
source = source.replace('__CHARACTER_SVG__', () => JSON.stringify(character))

const bundle = [
  `window.__ModuleLoader__.load({id:${JSON.stringify(packageJson.name)},factory:require=>{`,
  'var module={exports:{}};var exports=module.exports;Object.defineProperty(exports,Symbol.toStringTag,{value:"Module"});',
  source,
  'return module.exports}});',
  '',
].join('\n')

const outDir = join(root, 'lib')
await mkdir(outDir, { recursive: true })
await writeFile(join(outDir, 'client.js'), bundle, 'utf8')
console.log(`built lib/client.js (${Buffer.byteLength(bundle)} bytes)`)
