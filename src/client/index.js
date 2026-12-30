'use strict'

/**
 * Task Complete Reminder — browser half.
 *
 * This file is authored as a factory body. `scripts/build.mjs` wraps it in
 * DSH's `window.__ModuleLoader__.load(...)` envelope and inlines the built-in
 * melodies, so the installed client bundle is a single self-contained script.
 */

const PLUGIN_ID = 'dsh-plugin-task-complete-reminder-v2'
const ROOT_ID = 'dsh-tcr-v2-root'
const STYLE_ID = 'dsh-tcr-v2-style'
const STORAGE_KEY = 'dsh-plugin-task-complete-reminder-v2:preferences:v1'
const DB_NAME = 'dsh-plugin-task-complete-reminder-v2'
const DB_STORE = 'assets'
const CUSTOM_AUDIO_KEY = 'custom-audio'
const DEFAULT_TRACK_ID = 'aurora'
const DEFAULT_VOLUME = 0.8
const Z_INDEX = 2147483000
const RPC_CHANNEL = '/task-reminder-v2'
const POPUP_FADE_MS = 250
const WHIP_DURATION_MS = 2000
const SHOUT_DURATION_MS = 3000
const STRICT_FALLBACK_MS = 10000
const REMINDER_MODES = new Set(['music', 'whip', 'both'])
const CONTENT_SHAKE_MS = 520

// Replaced at build time with { dengdengdeng: 'data:audio/mpeg;base64,...', ... }.
const BUILTIN_TRACKS = __BUILTIN_TRACKS__
const WHIP_SOUND = __WHIP_SOUND__
const CHARACTER_SVG = __CHARACTER_SVG__

const TRACKS = [
  {
    id: 'dengdengdeng',
    name: { zh: '噔噔噔（喜羊羊与灰太狼）', en: 'Deng Deng Deng (Pleasant Goat BGM)' },
    hint: { zh: '灰太狼想计谋的经典原声 · 约 19 秒', en: 'Classic Big Big Wolf plot BGM · about 19s' },
    data: BUILTIN_TRACKS.dengdengdeng,
  },
  {
    id: 'aurora',
    name: { zh: '极光晨钟', en: 'Aurora chime' },
    hint: { zh: '清亮钟琴 · 约 8 秒', en: 'Bright chimes · about 8s' },
    data: BUILTIN_TRACKS.aurora,
  },
  {
    id: 'starlight',
    name: { zh: '星河小夜曲', en: 'Starlight lullaby' },
    hint: { zh: '柔和星光 · 约 9 秒', en: 'Soft celesta · about 9s' },
    data: BUILTIN_TRACKS.starlight,
  },
  {
    id: 'victory',
    name: { zh: '轻快凯旋', en: 'Bright fanfare' },
    hint: { zh: '明快号角 · 约 6 秒', en: 'Upbeat brass · about 6s' },
    data: BUILTIN_TRACKS.victory,
  },
]
const AVAILABLE_TRACKS = TRACKS.filter(track => typeof track.data === 'string' && track.data.length > 0)
const BUILTIN_IDS = new Set(AVAILABLE_TRACKS.map(track => track.id))

const LANGUAGE = (typeof navigator !== 'undefined' && /^zh(?:-|_|$)/i.test(navigator.language || '')) ? 'zh' : 'en'

const STRINGS = {
  zh: {
    title: '任务已完成',
    sessionFallback: '当前任务',
    message: '本次任务已经处理完毕，听一段音乐放松一下吧。',
    reminderMusic: '提醒音乐',
    play: '试听',
    playing: '播放中…',
    playMusic: '播放音乐',
    changeMusic: '提醒设置',
    dismiss: '知道了',
    close: '关闭',
    savedNotice: '已保存，下次任务完成时会按新的提醒设置生效。',
    shoutText: '赶紧干活',
    autoplayBlocked: '浏览器阻止了自动播放，请点击「播放音乐」。',
    playError: '无法播放这段音乐，请检查文件或链接后重试。',
    settingsTitle: '提醒设置',
    settingsSubtitle: '选择提醒方式、内置旋律，或换成你自己的音频文件 / 链接。',
    reminderMode: '提醒方式',
    modeMusic: '只播放音乐',
    modeMusicHint: '任务完成后弹窗播放音乐，不触发挥鞭',
    modeWhip: '只有挥鞭子',
    modeWhipHint: '不播放音乐，直接出现角色挥鞭、赶紧干活并震动窗口',
    modeBoth: '两者都有',
    modeBothHint: '先弹窗播放音乐；音乐结束仍未关闭时再挥鞭督促',
    strictSettings: '提醒设置',
    builtinSection: '内置音乐',
    customSection: '自定义音乐',
    customTrackName: '自定义音频',
    customTrackHint: '使用本地文件或音频直链',
    customConfiguredFile: '本地文件：{name}',
    customConfiguredUrl: '当前链接：{url}',
    customNotSet: '尚未选择自定义音频',
    chooseFile: '选择本地音频',
    replaceFile: '更换本地文件',
    urlPlaceholder: '或粘贴音频直链（https://…）',
    useUrl: '使用链接',
    fileHint: '支持 MP3、WAV、OGG、M4A 等常见格式；本地文件只保存在这台电脑上。',
    volume: '音量',
    reset: '恢复默认',
    preview: '试听',
    save: '保存',
    invalidCustom: '请先选择一个本地音频文件，或输入有效的音频链接。',
    invalidFile: '请选择音频文件（MP3、WAV、OGG、M4A 等）。',
    invalidUrl: '请输入以 http:// 或 https:// 开头的有效音频链接。',
    resetNotice: '已恢复插件默认设置。',
    volumeValue: '{value}%',
    customSourceName: '自定义音乐',
    playingLabel: '正在播放提醒音乐',
    stop: '停止',
  },
  en: {
    title: 'Task complete',
    sessionFallback: 'Current task',
    message: 'This task is finished. Take a moment and enjoy a short melody.',
    reminderMusic: 'Reminder music',
    play: 'Play',
    playing: 'Playing…',
    playMusic: 'Play music',
    changeMusic: 'Reminder settings',
    dismiss: 'Got it',
    close: 'Close',
    savedNotice: 'Saved. The new reminder settings will apply next time.',
    shoutText: '赶紧干活',
    autoplayBlocked: 'Autoplay was blocked. Click "Play music" to hear the reminder.',
    playError: 'This audio could not be played. Check the file or link and try again.',
    settingsTitle: 'Reminder settings',
    settingsSubtitle: 'Choose how to remind you, pick a built-in melody, or use your own audio file or link.',
    reminderMode: 'Reminder mode',
    modeMusic: 'Music only',
    modeMusicHint: 'Show the popup and play music; no whip sequence',
    modeWhip: 'Whip only',
    modeWhipHint: 'No music; go straight to the corner whip, shout and window shake',
    modeBoth: 'Both',
    modeBothHint: 'Play music first, then whip if the popup is still open when music ends',
    strictSettings: 'Reminder settings',
    builtinSection: 'Built-in music',
    customSection: 'Custom music',
    customTrackName: 'Custom audio',
    customTrackHint: 'Use a local file or a direct audio URL',
    customConfiguredFile: 'Local file: {name}',
    customConfiguredUrl: 'Current link: {url}',
    customNotSet: 'No custom audio selected yet',
    chooseFile: 'Choose local audio',
    replaceFile: 'Replace local file',
    urlPlaceholder: 'Or paste a direct audio URL (https://…)',
    useUrl: 'Use link',
    fileHint: 'Supports common formats such as MP3, WAV, OGG and M4A. Local files stay on this computer.',
    volume: 'Volume',
    reset: 'Reset to defaults',
    preview: 'Preview',
    save: 'Save',
    invalidCustom: 'Choose a local audio file or enter a valid audio URL first.',
    invalidFile: 'Choose an audio file (MP3, WAV, OGG, M4A, etc.).',
    invalidUrl: 'Enter a valid audio URL starting with http:// or https://.',
    resetNotice: 'Plugin defaults restored.',
    volumeValue: '{value}%',
    customSourceName: 'Custom music',
    playingLabel: 'Playing reminder music',
    stop: 'Stop',
  },
}

function translate(key, vars) {
  const table = STRINGS[LANGUAGE] || STRINGS.zh
  let value = table[key] !== undefined ? table[key] : STRINGS.zh[key]
  if (value === undefined) return key
  if (vars) {
    value = value.replace(/\{(\w+)\}/g, (_, name) => (vars[name] === undefined ? '' : String(vars[name])))
  }
  return value
}

function trackName(track) {
  return (track && track.name && (track.name[LANGUAGE] || track.name.zh)) || ''
}

function trackHint(track) {
  return (track && track.hint && (track.hint[LANGUAGE] || track.hint.zh)) || ''
}

function clamp(value, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return min
  return Math.min(max, Math.max(min, number))
}

function normalizeAudioUrl(raw) {
  const value = String(raw == null ? '' : raw).trim()
  if (!value) return ''
  if (/^data:audio\//i.test(value)) return value
  if (!/^https?:\/\//i.test(value)) return ''
  try {
    const parsed = new URL(value)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href
  } catch {}
  return ''
}

function labelForUrl(url) {
  const normalized = normalizeAudioUrl(url)
  if (!normalized) return translate('customSourceName')
  if (/^data:/i.test(normalized)) return translate('customSourceName')
  try {
    const parsed = new URL(normalized)
    const leaf = parsed.pathname.split('/').filter(Boolean).pop() || parsed.hostname
    return parsed.hostname ? parsed.hostname : leaf
  } catch {
    return translate('customSourceName')
  }
}

function truncate(value, max) {
  const text = String(value == null ? '' : value)
  return text.length > max ? text.slice(0, Math.max(0, max - 1)) + '…' : text
}

function isAudioFile(file) {
  if (!file) return false
  const type = String(file.type || '').toLowerCase()
  if (type.startsWith('audio/')) return true
  return /\.(mp3|wav|wave|ogg|oga|m4a|aac|flac|opus|weba|webm|mp4)$/i.test(String(file.name || ''))
}

function readStoredPreferences() {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const trackId = BUILTIN_IDS.has(parsed.trackId) || parsed.trackId === 'custom' ? parsed.trackId : null
    if (!trackId) return null
    const mode = REMINDER_MODES.has(parsed.mode) ? parsed.mode : undefined
    return {
      trackId,
      ...(mode === undefined ? {} : { mode }),
      volume: clamp(parsed.volume, 0, 1),
      customName: typeof parsed.customName === 'string' ? parsed.customName : '',
      customUrl: normalizeAudioUrl(parsed.customUrl),
    }
  } catch {
    return null
  }
}

function writeStoredPreferences(preferences) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {}
}

function clearStoredPreferences() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY)
  } catch {}
}

let dbPromise = null
function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB unavailable'))
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    let request
    try {
      request = indexedDB.open(DB_NAME, 1)
    } catch (error) {
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'))
    request.onblocked = () => reject(new Error('IndexedDB blocked'))
  })
  return dbPromise
}

async function readAsset(key) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    let tx
    try {
      tx = db.transaction(DB_STORE, 'readonly')
    } catch (error) {
      reject(error)
      return
    }
    const request = tx.objectStore(DB_STORE).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('IndexedDB read failed'))
  })
}

async function writeAsset(key, value) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    let tx
    try {
      tx = db.transaction(DB_STORE, 'readwrite')
    } catch (error) {
      reject(error)
      return
    }
    tx.objectStore(DB_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'))
    tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'))
  })
}

async function deleteAsset(key) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    let tx
    try {
      tx = db.transaction(DB_STORE, 'readwrite')
    } catch (error) {
      reject(error)
      return
    }
    tx.objectStore(DB_STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'))
    tx.onabort = () => reject(tx.error || new Error('IndexedDB delete aborted'))
  })
}

const STYLE_TEXT = `
#${ROOT_ID}, #${ROOT_ID} * { box-sizing: border-box; }
#${ROOT_ID} {
  all: initial;
  display: block;
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX};
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
  color: var(--dsw-alias-label-primary, #1b1d22);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
#${ROOT_ID}[hidden] { display: none !important; }
#${ROOT_ID} button, #${ROOT_ID} input { font: inherit; color: inherit; }
#${ROOT_ID} .dsh-tcr-backdrop {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--dsw-alias-bg-mask-1, rgba(9, 12, 20, 0.52));
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  animation: dsh-tcr-fade-in 180ms ease-out both;
}
#${ROOT_ID} .dsh-tcr-card {
  position: relative;
  width: min(430px, 100%);
  max-height: calc(100vh - 48px);
  overflow: auto;
  padding: 28px 28px 24px;
  border-radius: var(--dsw-radius-xl, 22px);
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 138, 158, 0.24));
  background: var(--dsw-alias-bg-layer-2, #ffffff);
  color: var(--dsw-alias-label-primary, #1b1d22);
  box-shadow: var(--dsw-elevation-prominent, 0 24px 80px rgba(8, 14, 30, 0.32));
  animation: dsh-tcr-pop-in 240ms cubic-bezier(0.2, 0.85, 0.25, 1.05) both;
}
#${ROOT_ID} .dsh-tcr-card-settings { width: min(540px, 100%); padding: 24px 24px 20px; }
#${ROOT_ID} .dsh-tcr-hero { display: flex; flex-direction: column; align-items: center; text-align: center; }
#${ROOT_ID} .dsh-tcr-icon {
  position: relative;
  width: 68px;
  height: 68px;
  display: grid;
  place-items: center;
  margin-bottom: 16px;
  border-radius: 50%;
  color: #fff;
  background: linear-gradient(140deg, #4f7cff 0%, #6b5cff 48%, #b05cff 100%);
  box-shadow: 0 14px 32px rgba(86, 91, 255, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.38);
}
#${ROOT_ID} .dsh-tcr-icon::after {
  content: "";
  position: absolute;
  inset: -7px;
  border-radius: 50%;
  border: 1px solid rgba(107, 92, 255, 0.32);
  animation: dsh-tcr-pulse 2.2s ease-out infinite;
}
#${ROOT_ID} .dsh-tcr-icon svg { width: 34px; height: 34px; display: block; }
#${ROOT_ID} .dsh-tcr-title {
  margin: 0;
  font-size: 22px;
  line-height: 1.3;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--dsw-alias-label-primary, #1b1d22);
}
#${ROOT_ID} .dsh-tcr-session {
  margin: 8px 0 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--dsw-alias-state-business-primary, #4f6bff);
  font-weight: 550;
}
#${ROOT_ID} .dsh-tcr-message {
  margin: 10px 0 0;
  max-width: 330px;
  color: var(--dsw-alias-label-secondary, #5c6472);
  font-size: 14px;
  line-height: 1.6;
}
#${ROOT_ID} .dsh-tcr-music-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 22px;
  padding: 12px 14px;
  border-radius: var(--dsw-radius-lg, 14px);
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 138, 158, 0.18));
  background: var(--dsw-alias-bg-layer-1, rgba(128, 138, 158, 0.08));
}
#${ROOT_ID} .dsh-tcr-disc {
  flex: none;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: var(--dsw-alias-brand-primary, #586cff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #586cff) 13%, transparent);
}
#${ROOT_ID} .dsh-tcr-disc svg { width: 19px; height: 19px; display: block; }
#${ROOT_ID} .dsh-tcr-disc.is-playing svg { animation: dsh-tcr-spin 2.6s linear infinite; }
#${ROOT_ID} .dsh-tcr-music-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
#${ROOT_ID} .dsh-tcr-music-label { font-size: 11px; letter-spacing: 0.03em; color: var(--dsw-alias-label-tertiary, #858d9b); }
#${ROOT_ID} .dsh-tcr-music-name { font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary, #1b1d22); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${ROOT_ID} .dsh-tcr-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 15px; margin-right: 2px; }
#${ROOT_ID} .dsh-tcr-eq[hidden] { display: none; }
#${ROOT_ID} .dsh-tcr-eq i { display: block; width: 2.5px; border-radius: 2px; background: currentColor; height: 5px; animation: dsh-tcr-eq 720ms ease-in-out infinite alternate; }
#${ROOT_ID} .dsh-tcr-eq i:nth-child(2) { animation-delay: -220ms; height: 11px; }
#${ROOT_ID} .dsh-tcr-eq i:nth-child(3) { animation-delay: -440ms; height: 7px; }
#${ROOT_ID} .dsh-tcr-link-btn {
  appearance: none;
  flex: none;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  padding: 6px 10px;
  background: transparent;
  color: var(--dsw-alias-link, #4f6bff);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
#${ROOT_ID} .dsh-tcr-link-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128, 138, 158, 0.14)); }
#${ROOT_ID} .dsh-tcr-link-btn:focus-visible,
#${ROOT_ID} .dsh-tcr-btn:focus-visible,
#${ROOT_ID} .dsh-tcr-track:focus-visible,
#${ROOT_ID} .dsh-tcr-icon-btn:focus-visible,
#${ROOT_ID} .dsh-tcr-url-input:focus-visible,
#${ROOT_ID} .dsh-tcr-range:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, #6078ff);
  outline-offset: 2px;
}
#${ROOT_ID} .dsh-tcr-notice {
  margin: 12px 0 0;
  padding: 9px 12px;
  border-radius: var(--dsw-radius-md, 10px);
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary, #5c6472);
  background: var(--dsw-alias-bg-layer-1, rgba(128, 138, 158, 0.08));
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 138, 158, 0.16));
}
#${ROOT_ID} .dsh-tcr-notice[hidden] { display: none; }
#${ROOT_ID} .dsh-tcr-notice[data-tone="success"] { color: var(--dsw-alias-state-success-primary, #18865b); background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #18865b) 10%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #18865b) 24%, transparent); }
#${ROOT_ID} .dsh-tcr-notice[data-tone="warning"] { color: var(--dsw-alias-state-warn-label, #a26400); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e09600) 12%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e09600) 26%, transparent); }
#${ROOT_ID} .dsh-tcr-notice[data-tone="error"] { color: var(--dsw-alias-state-error-primary, #d64040); background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d64040) 10%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d64040) 26%, transparent); }
#${ROOT_ID} .dsh-tcr-actions { display: flex; align-items: center; gap: 10px; margin-top: 22px; }
#${ROOT_ID} .dsh-tcr-spacer { flex: 1; }
#${ROOT_ID} .dsh-tcr-btn {
  appearance: none;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-lg, 12px);
  min-height: 38px;
  padding: 0 16px;
  font-size: 14px;
  font-weight: 550;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, transform 80ms ease, opacity 120ms ease;
  white-space: nowrap;
}
#${ROOT_ID} .dsh-tcr-btn:active { transform: scale(0.975); }
#${ROOT_ID} .dsh-tcr-btn:disabled { opacity: 0.5; cursor: default; }
#${ROOT_ID} .dsh-tcr-btn-primary {
  color: var(--dsw-alias-label-primary-inverted, #ffffff);
  background: var(--dsw-alias-button-primary-fill, #4e6bff);
  border-color: transparent;
  box-shadow: 0 3px 10px color-mix(in srgb, var(--dsw-alias-button-primary-fill, #4e6bff) 26%, transparent);
}
#${ROOT_ID} .dsh-tcr-btn-primary:hover { background: var(--dsw-alias-button-primary-hover, #405ce8); }
#${ROOT_ID} .dsh-tcr-btn-secondary {
  color: var(--dsw-alias-label-primary, #1b1d22);
  background: var(--dsw-alias-bg-layer-3, rgba(128, 138, 158, 0.10));
  border-color: var(--dsw-alias-border-l2, rgba(128, 138, 158, 0.22));
}
#${ROOT_ID} .dsh-tcr-btn-secondary:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128, 138, 158, 0.18)); }
#${ROOT_ID} .dsh-tcr-btn-ghost {
  color: var(--dsw-alias-label-secondary, #5c6472);
  background: transparent;
}
#${ROOT_ID} .dsh-tcr-btn-ghost:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128, 138, 158, 0.14)); }
#${ROOT_ID} .dsh-tcr-icon-btn {
  appearance: none;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: var(--dsw-radius-md, 10px);
  display: grid;
  place-items: center;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #7b8493);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
#${ROOT_ID} .dsh-tcr-icon-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128, 138, 158, 0.14)); color: var(--dsw-alias-label-primary, #1b1d22); }
#${ROOT_ID} .dsh-tcr-settings-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 18px; }
#${ROOT_ID} .dsh-tcr-settings-heading { min-width: 0; flex: 1; }
#${ROOT_ID} .dsh-tcr-eyebrow { display: block; margin-bottom: 3px; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dsw-alias-state-business-primary, #4f6bff); }
#${ROOT_ID} .dsh-tcr-settings-title { margin: 0; font-size: 20px; line-height: 1.35; font-weight: 650; color: var(--dsw-alias-label-primary, #1b1d22); }
#${ROOT_ID} .dsh-tcr-settings-subtitle { margin: 5px 0 0; font-size: 13px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #5c6472); }
#${ROOT_ID} .dsh-tcr-section { margin-top: 18px; }
#${ROOT_ID} .dsh-tcr-section-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 9px; font-size: 12px; font-weight: 650; letter-spacing: 0.01em; color: var(--dsw-alias-label-secondary, #5c6472); }
#${ROOT_ID} .dsh-tcr-track-list { display: flex; flex-direction: column; gap: 8px; }
#${ROOT_ID} .dsh-tcr-track {
  appearance: none;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  text-align: left;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 138, 158, 0.20));
  border-radius: var(--dsw-radius-lg, 13px);
  background: var(--dsw-alias-bg-layer-1, rgba(128, 138, 158, 0.06));
  color: var(--dsw-alias-label-primary, #1b1d22);
  cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease, box-shadow 120ms ease;
}
#${ROOT_ID} .dsh-tcr-track:hover { background: var(--dsw-alias-card-fill-hover, rgba(128, 138, 158, 0.13)); }
#${ROOT_ID} .dsh-tcr-track[aria-checked="true"] {
  border-color: var(--dsw-alias-brand-primary, #4e6bff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4e6bff) 8%, var(--dsw-alias-bg-layer-1, transparent));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary, #4e6bff) 34%, transparent);
}
#${ROOT_ID} .dsh-tcr-track-check {
  flex: none;
  width: 21px;
  height: 21px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3, rgba(128, 138, 158, 0.4));
  color: transparent;
  background: transparent;
}
#${ROOT_ID} .dsh-tcr-track[aria-checked="true"] .dsh-tcr-track-check {
  border-color: var(--dsw-alias-brand-primary, #4e6bff);
  background: var(--dsw-alias-brand-primary, #4e6bff);
  color: #fff;
}
#${ROOT_ID} .dsh-tcr-track-check svg { width: 12px; height: 12px; display: block; }
#${ROOT_ID} .dsh-tcr-track-glyph {
  flex: none;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: var(--dsw-alias-brand-primary, #4e6bff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4e6bff) 11%, transparent);
}
#${ROOT_ID} .dsh-tcr-track-glyph svg { width: 17px; height: 17px; display: block; }
#${ROOT_ID} .dsh-tcr-track-text { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
#${ROOT_ID} .dsh-tcr-track-name { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${ROOT_ID} .dsh-tcr-track-hint { font-size: 12px; color: var(--dsw-alias-label-tertiary, #858d9b); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${ROOT_ID} .dsh-tcr-custom-panel {
  margin-top: 9px;
  padding: 12px;
  border: 1px dashed var(--dsw-alias-border-l2, rgba(128, 138, 158, 0.26));
  border-radius: var(--dsw-radius-lg, 13px);
  background: var(--dsw-alias-bg-layer-1, rgba(128, 138, 158, 0.04));
}
#${ROOT_ID} .dsh-tcr-custom-status { display: flex; align-items: center; gap: 8px; margin-bottom: 9px; font-size: 12px; line-height: 1.45; color: var(--dsw-alias-label-secondary, #5c6472); overflow-wrap: anywhere; }
#${ROOT_ID} .dsh-tcr-custom-status strong { color: var(--dsw-alias-label-primary, #1b1d22); font-weight: 600; }
#${ROOT_ID} .dsh-tcr-custom-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
#${ROOT_ID} .dsh-tcr-url-input {
  flex: 1 1 210px;
  min-width: 0;
  height: 36px;
  padding: 0 11px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 138, 158, 0.28));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #1b1d22);
  font-size: 13px;
  outline: none;
}
#${ROOT_ID} .dsh-tcr-url-input::placeholder { color: var(--dsw-alias-label-tertiary, #98a0ad); }
#${ROOT_ID} .dsh-tcr-hint { margin: 8px 0 0; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-tertiary, #858d9b); }
#${ROOT_ID} .dsh-tcr-volume-row { display: flex; align-items: center; gap: 13px; }
#${ROOT_ID} .dsh-tcr-range { flex: 1; min-width: 0; height: 4px; accent-color: var(--dsw-alias-brand-primary, #4e6bff); cursor: pointer; }
#${ROOT_ID} .dsh-tcr-volume-value { flex: none; min-width: 42px; text-align: right; font-size: 12.5px; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary, #5c6472); }
#${ROOT_ID} .dsh-tcr-error { margin: 12px 0 0; padding: 9px 12px; border-radius: var(--dsw-radius-md, 10px); font-size: 12.5px; color: var(--dsw-alias-state-error-primary, #d64040); background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d64040) 10%, transparent); border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #d64040) 24%, transparent); }
#${ROOT_ID} .dsh-tcr-error[hidden] { display: none; }
#${ROOT_ID}.dsh-tcr-root-strict { pointer-events: none; }
#${ROOT_ID} .dsh-tcr-backdrop.dsh-tcr-leaving { animation: dsh-tcr-fade-out 250ms ease-in both; }
#${ROOT_ID} .dsh-tcr-card.dsh-tcr-leaving { animation: dsh-tcr-pop-out 250ms cubic-bezier(0.4, 0, 1, 1) both; }
#${ROOT_ID} .dsh-tcr-strict {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
#${ROOT_ID} .dsh-tcr-strict.is-leaving { animation: dsh-tcr-fade-out 220ms ease-in both; }
#${ROOT_ID} .dsh-tcr-strict-stage {
  position: absolute;
  right: clamp(10px, 3.2vw, 44px);
  bottom: clamp(6px, 2.4vh, 28px);
  width: clamp(238px, 31vw, 400px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: flex-end;
  pointer-events: none;
  animation: dsh-tcr-scene-in 320ms cubic-bezier(0.2, 0.9, 0.25, 1.08) both;
}
#${ROOT_ID} .dsh-tcr-character {
  position: relative;
  z-index: 1;
  width: 100%;
  height: auto;
  line-height: 0;
  filter: drop-shadow(0 16px 24px rgba(10, 14, 28, 0.28));
  will-change: transform;
}
#${ROOT_ID} .dsh-tcr-character svg { display: block; width: 100%; height: auto; overflow: visible; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="whip"] .dsh-tcr-character { animation: dsh-tcr-char-bob 1s ease-in-out 0.1s 2 both; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-character { animation: dsh-tcr-char-shout 380ms cubic-bezier(0.2, 1.45, 0.35, 1) both; }
#${ROOT_ID} .dsh-tcr-face-shout { opacity: 0; visibility: hidden; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-face-whip { opacity: 0; visibility: hidden; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-face-shout { opacity: 1; visibility: visible; }
#${ROOT_ID} .dsh-tcr-arm-swing { transform-box: view-box; transform-origin: 214px 232px; }
#${ROOT_ID} .dsh-tcr-whip-group { transform-box: view-box; transform-origin: 270px 192px; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="whip"] .dsh-tcr-arm-swing { animation: dsh-tcr-arm-whip 2s cubic-bezier(0.2, 0.7, 0.3, 1) both; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="whip"] .dsh-tcr-whip-group { animation: dsh-tcr-whip-lash 2s cubic-bezier(0.25, 0.6, 0.3, 1) both; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-arm-swing { animation: dsh-tcr-arm-rest 260ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
#${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-whip-group { animation: dsh-tcr-whip-rest 260ms ease-out both; }
#${ROOT_ID} .dsh-tcr-shout {
  position: relative;
  z-index: 2;
  align-self: center;
  margin: 0 16px -12px 0;
  padding: 0 10px;
  font-family: "Arial Black", "Microsoft YaHei", "PingFang SC", var(--dsw-font-family, sans-serif);
  font-size: clamp(34px, 5.2vw, 60px);
  font-weight: 900;
  line-height: 1.12;
  letter-spacing: 0.025em;
  white-space: nowrap;
  color: #ffd43b;
  -webkit-text-stroke: 3.5px #3a1505;
  paint-order: stroke fill;
  text-shadow: -2px -2px 0 #3a1505, 2px -2px 0 #3a1505, -2px 2px 0 #3a1505, 2px 2px 0 #3a1505, 0 6px 0 #3a1505, 0 12px 24px rgba(0, 0, 0, 0.34);
  transform: rotate(-5deg);
  opacity: 0;
  visibility: hidden;
  will-change: transform, opacity;
}
#${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-shout {
  visibility: visible;
  animation: dsh-tcr-shout-in 360ms cubic-bezier(0.18, 1.45, 0.38, 1) both;
}
#${ROOT_ID} .dsh-tcr-strict-settings {
  position: fixed;
  left: clamp(10px, 2.4vw, 28px);
  bottom: clamp(10px, 2.4vh, 26px);
  z-index: 5;
  pointer-events: auto;
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 138, 158, 0.28));
  background: var(--dsw-alias-bg-layer-2, #ffffff);
  color: var(--dsw-alias-label-secondary, #5c6472);
  font-size: 12.5px;
  font-weight: 600;
  box-shadow: var(--dsw-elevation-panel, 0 8px 24px rgba(8, 14, 30, 0.22));
  cursor: pointer;
  opacity: 0.9;
}
#${ROOT_ID} .dsh-tcr-strict-settings:hover { opacity: 1; background: var(--dsw-alias-bg-layer-3, rgba(128, 138, 158, 0.14)); }
#${ROOT_ID} .dsh-tcr-strict-settings:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, #6078ff); outline-offset: 2px; }
html.dsh-tcr-v2-content-shake { animation: dsh-tcr-window-shake 500ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both; will-change: transform; }
@keyframes dsh-tcr-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes dsh-tcr-pop-out {
  0% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(10px) scale(0.955); }
}
@keyframes dsh-tcr-scene-in {
  0% { opacity: 0; transform: translate3d(38px, 26px, 0) scale(0.84); }
  65% { opacity: 1; transform: translate3d(-4px, -3px, 0) scale(1.025); }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes dsh-tcr-char-bob {
  0%, 100% { transform: translateY(0) rotate(-1deg); }
  22% { transform: translateY(-9px) rotate(2deg); }
  44% { transform: translateY(2px) rotate(-1.5deg); }
  66% { transform: translateY(-7px) rotate(1.6deg); }
  86% { transform: translateY(1px) rotate(-0.8deg); }
}
@keyframes dsh-tcr-char-shout {
  0% { transform: translateY(0) scale(1); }
  45% { transform: translateY(-12px) scale(1.055); }
  72% { transform: translateY(2px) scale(0.985); }
  100% { transform: translateY(0) scale(1.015); }
}
@keyframes dsh-tcr-arm-whip {
  0% { transform: rotate(10deg); }
  8% { transform: rotate(-17deg); }
  17% { transform: rotate(20deg); }
  26% { transform: rotate(9deg); }
  42% { transform: rotate(11deg); }
  50% { transform: rotate(-17deg); }
  59% { transform: rotate(20deg); }
  70% { transform: rotate(9deg); }
  100% { transform: rotate(7deg); }
}
@keyframes dsh-tcr-whip-lash {
  0% { transform: rotate(16deg) scaleX(0.94); }
  8% { transform: rotate(-37deg) scaleX(0.86); }
  17% { transform: rotate(41deg) scaleX(1.06); }
  25% { transform: rotate(7deg) scaleX(0.95); }
  42% { transform: rotate(16deg) scaleX(0.94); }
  50% { transform: rotate(-37deg) scaleX(0.86); }
  59% { transform: rotate(41deg) scaleX(1.06); }
  70% { transform: rotate(7deg) scaleX(0.95); }
  100% { transform: rotate(4deg) scaleX(1); }
}
@keyframes dsh-tcr-arm-rest { from { transform: rotate(7deg); } to { transform: rotate(2deg); } }
@keyframes dsh-tcr-whip-rest { from { transform: rotate(4deg); } to { transform: rotate(-6deg); } }
@keyframes dsh-tcr-shout-in {
  0% { opacity: 0; transform: rotate(-11deg) translateY(18px) scale(0.55); }
  62% { opacity: 1; transform: rotate(-3.5deg) translateY(-6px) scale(1.12); }
  100% { opacity: 1; transform: rotate(-5deg) translateY(0) scale(1); }
}
@keyframes dsh-tcr-window-shake {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  10% { transform: translate3d(-8px, 2px, 0) rotate(-0.18deg); }
  20% { transform: translate3d(8px, -2px, 0) rotate(0.18deg); }
  30% { transform: translate3d(-7px, 2px, 0) rotate(-0.14deg); }
  40% { transform: translate3d(7px, -1px, 0) rotate(0.14deg); }
  50% { transform: translate3d(-6px, 1px, 0) rotate(-0.11deg); }
  60% { transform: translate3d(6px, -1px, 0) rotate(0.11deg); }
  70% { transform: translate3d(-4px, 1px, 0) rotate(-0.07deg); }
  80% { transform: translate3d(4px, 0, 0) rotate(0.07deg); }
  90% { transform: translate3d(-2px, 0, 0) rotate(-0.03deg); }
}
@keyframes dsh-tcr-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes dsh-tcr-pop-in {
  0% { opacity: 0; transform: translateY(14px) scale(0.955); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes dsh-tcr-pulse {
  0% { transform: scale(0.93); opacity: 0.75; }
  70%, 100% { transform: scale(1.22); opacity: 0; }
}
@keyframes dsh-tcr-spin { to { transform: rotate(360deg); } }
@keyframes dsh-tcr-eq {
  0% { transform: scaleY(0.35); opacity: 0.65; }
  100% { transform: scaleY(1); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  #${ROOT_ID} .dsh-tcr-backdrop, #${ROOT_ID} .dsh-tcr-card, #${ROOT_ID} .dsh-tcr-icon::after, #${ROOT_ID} .dsh-tcr-disc.is-playing svg, #${ROOT_ID} .dsh-tcr-eq i,
  #${ROOT_ID} .dsh-tcr-strict-stage, #${ROOT_ID} .dsh-tcr-character, #${ROOT_ID} .dsh-tcr-arm-swing, #${ROOT_ID} .dsh-tcr-whip-group,
  html.dsh-tcr-v2-content-shake { animation: none !important; }
  #${ROOT_ID} .dsh-tcr-strict[data-stage="shout"] .dsh-tcr-shout { animation: none !important; opacity: 1 !important; visibility: visible !important; transform: rotate(-5deg); }
  #${ROOT_ID} .dsh-tcr-btn { transition: none; }
}
@media (max-width: 520px) {
  #${ROOT_ID} .dsh-tcr-backdrop { padding: 12px; align-items: flex-end; }
  #${ROOT_ID} .dsh-tcr-card { width: 100%; max-height: calc(100vh - 24px); padding: 24px 18px 18px; border-radius: 20px; }
  #${ROOT_ID} .dsh-tcr-actions { flex-wrap: wrap; }
  #${ROOT_ID} .dsh-tcr-btn { flex: 1 1 auto; }
}
`

const ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.8 12.4l3.35 3.35L17.4 8.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const NOTE_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 18V6.6l9-2v10.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.7" cy="18.1" r="2.6" stroke="currentColor" stroke-width="1.8"/><circle cx="15.7" cy="15.5" r="2.6" stroke="currentColor" stroke-width="1.8"/><path d="M9 10.1l9-2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
const CHECK_SVG = '<svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.2 6.2l2.4 2.4 5.2-5.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const WAVE_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
const WHIP_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 19c5-1 9-4 11-8 1.5-3-1-6-4-5.5-2 .4-3 2-2.2 3.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 19l3-2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
const BOTH_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" fill="currentColor"/></svg>'
const FILE_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15.5V5m0 0L8.4 8.6M12 5l3.6 3.6M5 15v2.2A2.8 2.8 0 0 0 7.8 20h8.4a2.8 2.8 0 0 0 2.8-2.8V15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'

function element(tag, options, children) {
  const node = document.createElement(tag)
  if (options) {
    for (const [key, value] of Object.entries(options)) {
      if (value === undefined || value === null || value === false) continue
      if (key === 'className') node.className = value
      else if (key === 'text') node.textContent = value
      else if (key === 'html') node.innerHTML = value
      else if (key === 'dataset') Object.assign(node.dataset, value)
      else if (key === 'attrs') {
        for (const [name, attrValue] of Object.entries(value)) {
          if (attrValue === undefined || attrValue === null || attrValue === false) continue
          if (attrValue === true) node.setAttribute(name, '')
          else node.setAttribute(name, String(attrValue))
        }
      } else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value)
      } else if (key in node) {
        try { node[key] = value } catch { node.setAttribute(key, String(value)) }
      } else {
        node.setAttribute(key, String(value))
      }
    }
  }
  if (children) {
    const list = Array.isArray(children) ? children : [children]
    for (const child of list) {
      if (child === undefined || child === null || child === false) continue
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child)
    }
  }
  return node
}

let currentContext = null
let currentConfig = null
let styleElement = null
let rootElement = null
let view = 'closed'
let localPreferences = null
let customBlob = null
let customBlobUrl = null
let customBlobPromise = null
let activeAudio = null
let activeEphemeralUrl = null
let audioState = 'idle' // idle | playing | blocked
let playbackSequence = 0
let pendingPlayback = false
let lastPlayback = null
let notice = null // { text, tone }
let settingsDraft = null
let settingsOrigin = null
let currentCompletion = null
let previousFocus = null
let seenRunning = new Map()
let sessionsReady = false
let strictStage = 'idle'
let strictToken = 0
let strictTimers = new Set()
let strictFallbackTimer = null
let whipAudios = new Set()
let contentShakeTimer = null

function readSyncedField(name, fallback) {
  const config = currentConfig
  if (!config || typeof config !== 'object') return fallback
  try {
    const reference = config[name]
    if (reference && typeof reference.get === 'function') {
      const value = reference.get()
      return value === undefined ? fallback : value
    }
  } catch {}
  return fallback
}

function defaultTrackId() {
  if (BUILTIN_IDS.has(DEFAULT_TRACK_ID)) return DEFAULT_TRACK_ID
  return (AVAILABLE_TRACKS[0] && AVAILABLE_TRACKS[0].id) || 'aurora'
}

function normalizeMode(value, fallback) {
  return REMINDER_MODES.has(value) ? value : fallback
}

function readConfigValues() {
  const enabled = readSyncedField('enabled', true) !== false
  const volume = clamp(readSyncedField('volume', DEFAULT_VOLUME), 0, 1)
  const mode = normalizeMode(String(readSyncedField('mode', 'both') || 'both').trim(), 'both')
  const fallbackTrackId = defaultTrackId()
  const rawMusic = String(readSyncedField('music', fallbackTrackId) || fallbackTrackId).trim()
  const rawCustomUrl = String(readSyncedField('customMusicUrl', '') || '').trim()
  const configUrl = normalizeAudioUrl(rawCustomUrl)
  const base = { enabled, volume, mode }
  if (BUILTIN_IDS.has(rawMusic)) {
    return { ...base, trackId: rawMusic, customUrl: configUrl }
  }
  const directUrl = normalizeAudioUrl(rawMusic)
  if (directUrl) return { ...base, trackId: 'custom', customUrl: directUrl }
  if (rawMusic === 'custom') return { ...base, trackId: 'custom', customUrl: configUrl }
  return { ...base, trackId: fallbackTrackId, customUrl: configUrl }
}

function effectivePreferences() {
  const config = readConfigValues()
  const saved = localPreferences
  if (!saved) {
    return { enabled: config.enabled, mode: config.mode, trackId: config.trackId, volume: config.volume, customName: '', customUrl: config.customUrl }
  }
  const savedTrackId = saved.trackId === 'custom' || BUILTIN_IDS.has(saved.trackId) ? saved.trackId : config.trackId
  return {
    enabled: config.enabled,
    mode: normalizeMode(saved.mode, config.mode),
    trackId: savedTrackId,
    volume: clamp(saved.volume, 0, 1),
    customName: saved.customName || '',
    customUrl: saved.customUrl || config.customUrl || '',
  }
}

function effectiveMode() {
  return effectivePreferences().mode
}

function effectiveBuiltinFallback() {
  return TRACKS.find(track => track.id === DEFAULT_TRACK_ID && typeof track.data === 'string' && track.data.length > 0) || AVAILABLE_TRACKS[0] || TRACKS[0]
}

function revokeCustomBlobUrl() {
  if (customBlobUrl) {
    try { URL.revokeObjectURL(customBlobUrl) } catch {}
    customBlobUrl = null
  }
}

function ensureCustomBlobUrl() {
  if (!customBlob) return null
  if (!customBlobUrl) {
    try { customBlobUrl = URL.createObjectURL(customBlob) } catch { return null }
  }
  return customBlobUrl
}

function loadCustomBlob() {
  if (customBlobPromise) return customBlobPromise
  customBlobPromise = (async () => {
    try {
      const value = await readAsset(CUSTOM_AUDIO_KEY)
      if (value && typeof Blob !== 'undefined' && value instanceof Blob) {
        customBlob = value
        revokeCustomBlobUrl()
      }
    } catch {}
    return customBlob
  })()
  return customBlobPromise
}

function sourceForBuiltin(track) {
  if (track && typeof track.data === 'string' && track.data.length > 0) {
    return { src: track.data, label: trackName(track), fallbackUsed: false }
  }
  return null
}

async function resolveTrackSource(preferences, options) {
  const opts = options || {}
  const trackId = preferences && preferences.trackId ? preferences.trackId : DEFAULT_TRACK_ID
  if (BUILTIN_IDS.has(trackId)) {
    const builtin = sourceForBuiltin(TRACKS.find(track => track.id === trackId && track.data))
    if (builtin) return builtin
  }
  if (trackId === 'custom') {
    if (opts.file) {
      try {
        return { src: URL.createObjectURL(opts.file), label: opts.file.name || translate('customSourceName'), fallbackUsed: false, ephemeral: true }
      } catch {}
    }
    if (!customBlob && !customBlobPromise) loadCustomBlob()
    if (!customBlob && customBlobPromise) {
      try { await customBlobPromise } catch {}
    }
    const blobUrl = ensureCustomBlobUrl()
    if (blobUrl) {
      return {
        src: blobUrl,
        label: (preferences && preferences.customName) || (customBlob && customBlob.name) || translate('customSourceName'),
        fallbackUsed: false,
      }
    }
    const url = normalizeAudioUrl(preferences && preferences.customUrl)
    if (url) {
      return { src: url, label: (preferences && preferences.customName) || labelForUrl(url), fallbackUsed: false }
    }
    if (!opts.forPreview) {
      const fallback = sourceForBuiltin(effectiveBuiltinFallback())
      if (fallback) return { src: fallback.src, label: fallback.label, fallbackUsed: true }
    }
    return null
  }
  const fallback = sourceForBuiltin(effectiveBuiltinFallback())
  return fallback ? { src: fallback.src, label: fallback.label, fallbackUsed: true } : null
}

function effectiveTrackLabel() {
  const preferences = effectivePreferences()
  if (preferences.trackId === 'custom') {
    if (customBlob) return preferences.customName || customBlob.name || translate('customSourceName')
    if (normalizeAudioUrl(preferences.customUrl)) return preferences.customName || labelForUrl(preferences.customUrl)
    return trackName(effectiveBuiltinFallback())
  }
  const track = AVAILABLE_TRACKS.find(item => item.id === preferences.trackId) || effectiveBuiltinFallback()
  return trackName(track)
}

function updatePlaybackUi() {
  if (!rootElement) return
  const playButton = rootElement.querySelector('[data-role="play-button"]')
  if (playButton) {
    const label = playButton.querySelector('[data-role="play-label"]')
    if (label) {
      label.textContent = audioState === 'playing'
        ? translate('playing')
        : (audioState === 'blocked' ? translate('playMusic') : (view === 'settings' ? translate('preview') : translate('play')))
    }
    playButton.setAttribute('aria-busy', audioState === 'playing' ? 'true' : 'false')
  }
  const disc = rootElement.querySelector('[data-role="disc"]')
  if (disc) disc.classList.toggle('is-playing', audioState === 'playing')
  const equalizer = rootElement.querySelector('[data-role="equalizer"]')
  if (equalizer) equalizer.hidden = audioState !== 'playing'
  const noticeEl = rootElement.querySelector('[data-role="notice"]')
  if (noticeEl) {
    if (notice && notice.text) {
      noticeEl.hidden = false
      noticeEl.dataset.tone = notice.tone || 'neutral'
      noticeEl.textContent = notice.text
    } else {
      noticeEl.hidden = true
      noticeEl.textContent = ''
      delete noticeEl.dataset.tone
    }
  }
  const errorEl = rootElement.querySelector('[data-role="error"]')
  if (errorEl && view === 'settings' && settingsDraft) {
    if (settingsDraft.error) {
      errorEl.hidden = false
      errorEl.textContent = settingsDraft.error
    } else {
      errorEl.hidden = true
      errorEl.textContent = ''
    }
  }
}

function stopAudio() {
  playbackSequence += 1
  pendingPlayback = false
  if (activeAudio) {
    const audio = activeAudio
    activeAudio = null
    try {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    } catch {}
  }
  if (activeEphemeralUrl) {
    const url = activeEphemeralUrl
    activeEphemeralUrl = null
    try { URL.revokeObjectURL(url) } catch {}
  }
  if (audioState !== 'idle') {
    audioState = 'idle'
    updatePlaybackUi()
  }
}

async function playSource(source, volume, options) {
  const opts = options || {}
  if (!source || !source.src) return false
  playbackSequence += 1
  const sequence = playbackSequence
  pendingPlayback = false
  if (activeAudio) {
    const previous = activeAudio
    activeAudio = null
    try { previous.onended = null; previous.onerror = null; previous.pause(); previous.removeAttribute('src'); previous.load() } catch {}
  }
  if (activeEphemeralUrl) {
    const oldUrl = activeEphemeralUrl
    activeEphemeralUrl = null
    try { URL.revokeObjectURL(oldUrl) } catch {}
  }
  let audio
  try {
    audio = new Audio()
    audio.preload = 'auto'
    audio.volume = clamp(volume, 0, 1)
    audio.src = source.src
  } catch {
    audioState = 'idle'
    notice = { text: translate('playError'), tone: 'error' }
    updatePlaybackUi()
    return false
  }
  activeAudio = audio
  if (source.ephemeral) activeEphemeralUrl = source.src
  lastPlayback = { src: source.src, volume: clamp(volume, 0, 1), ephemeral: Boolean(source.ephemeral), remind: Boolean(opts.remind) }
  audio.onended = () => {
    if (activeAudio !== audio) return
    activeAudio = null
    if (activeEphemeralUrl && activeEphemeralUrl === source.src) {
      try { URL.revokeObjectURL(activeEphemeralUrl) } catch {}
      activeEphemeralUrl = null
    }
    audioState = 'idle'
    updatePlaybackUi()
    if (opts.remind && view === 'reminder' && currentCompletion && effectiveMode() === 'both') {
      beginStrictSequence('music-ended')
    }
  }
  audio.onerror = () => {
    if (activeAudio !== audio) return
    activeAudio = null
    if (activeEphemeralUrl && activeEphemeralUrl === source.src) {
      try { URL.revokeObjectURL(activeEphemeralUrl) } catch {}
      activeEphemeralUrl = null
    }
    audioState = 'idle'
    if (view === 'settings' && settingsDraft) settingsDraft.error = translate('playError')
    notice = { text: translate('playError'), tone: 'error' }
    updatePlaybackUi()
  }
  audioState = 'playing'
  if (!(notice && notice.tone === 'success')) notice = null
  updatePlaybackUi()
  try {
    await audio.play()
    if (sequence !== playbackSequence) return false
    pendingPlayback = false
    return true
  } catch (error) {
    if (sequence !== playbackSequence) return false
    if (activeAudio === audio) activeAudio = null
    audioState = 'idle'
    const blocked = error && (error.name === 'NotAllowedError' || error.name === 'SecurityError')
    if (blocked) {
      pendingPlayback = true
      audioState = 'blocked'
      if (!(view === 'settings' && settingsDraft)) notice = { text: translate('autoplayBlocked'), tone: 'warning' }
      else settingsDraft.error = translate('autoplayBlocked')
      updatePlaybackUi()
    } else {
      if (view === 'settings' && settingsDraft) settingsDraft.error = translate('playError')
      notice = { text: translate('playError'), tone: 'error' }
      updatePlaybackUi()
    }
    return false
  }
}

async function playReminderMusic() {
  const preferences = effectivePreferences()
  if (!preferences.enabled) return false
  const token = playbackSequence
  const source = await resolveTrackSource(preferences)
  if (token !== playbackSequence) return false
  if (!source) return false
  return await playSource(source, preferences.volume, { remind: true })
}

function clearStrictTimers() {
  for (const timer of strictTimers) clearTimeout(timer)
  strictTimers.clear()
}

function clearStrictFallback() {
  if (strictFallbackTimer !== null) {
    clearTimeout(strictFallbackTimer)
    strictFallbackTimer = null
  }
}

function stopWhipAudio() {
  for (const audio of Array.from(whipAudios)) {
    whipAudios.delete(audio)
    try {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    } catch {}
  }
}

function stopContentShake() {
  if (contentShakeTimer !== null) {
    clearTimeout(contentShakeTimer)
    contentShakeTimer = null
  }
  try { document.documentElement.classList.remove('dsh-tcr-v2-content-shake') } catch {}
}

function cancelStrictSequence() {
  strictToken += 1
  strictStage = 'idle'
  clearStrictTimers()
  clearStrictFallback()
  stopWhipAudio()
  stopContentShake()
}

function strictLater(token, delay, action) {
  const timer = setTimeout(() => {
    strictTimers.delete(timer)
    if (token === strictToken) action()
  }, delay)
  strictTimers.add(timer)
}

function armStrictFallback() {
  clearStrictFallback()
  if (effectiveMode() !== 'both') return
  strictFallbackTimer = setTimeout(() => {
    strictFallbackTimer = null
    if (strictStage !== 'idle') return
    if (view !== 'reminder' || !currentCompletion) return
    if (effectiveMode() !== 'both') return
    if (audioState === 'playing') return
    beginStrictSequence('music-unavailable')
  }, STRICT_FALLBACK_MS)
}

function playWhipCrack(volume) {
  if (!WHIP_SOUND) return
  try {
    const audio = new Audio()
    audio.preload = 'auto'
    audio.volume = clamp(volume, 0.25, 1)
    audio.src = WHIP_SOUND
    whipAudios.add(audio)
    const cleanup = () => {
      whipAudios.delete(audio)
      try {
        audio.onended = null
        audio.onerror = null
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      } catch {}
    }
    audio.onended = cleanup
    audio.onerror = cleanup
    const promise = audio.play()
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => { whipAudios.delete(audio) })
    }
  } catch {}
}

async function performNativeShake() {
  const ctx = currentContext
  if (!ctx || !ctx.connection || !ctx.connection.rpc || typeof ctx.connection.rpc.call !== 'function') return false
  try {
    const result = await ctx.connection.rpc.call(RPC_CHANNEL, 'shake', {
      durationMs: 500,
      amplitude: 8,
      cycles: 3,
    })
    return Boolean(result && result.ok && result.value && result.value.native === true)
  } catch {
    return false
  }
}

function triggerContentShake() {
  try {
    const target = document.documentElement
    target.classList.remove('dsh-tcr-v2-content-shake')
    void target.offsetWidth
    target.classList.add('dsh-tcr-v2-content-shake')
    if (contentShakeTimer !== null) clearTimeout(contentShakeTimer)
    contentShakeTimer = setTimeout(() => {
      contentShakeTimer = null
      try { target.classList.remove('dsh-tcr-v2-content-shake') } catch {}
    }, CONTENT_SHAKE_MS)
  } catch {}
}

async function requestNativeShakeAndFallback(token) {
  const native = await performNativeShake()
  if (token !== strictToken) return
  if (!native) triggerContentShake()
}

function mountStrictOverlay(stage) {
  if (!rootElement) return
  const stageEl = element('div', { className: 'dsh-tcr-strict-stage' }, [
    element('div', {
      className: 'dsh-tcr-shout',
      text: translate('shoutText'),
      attrs: { 'data-role': 'strict-text', role: 'status', 'aria-live': 'assertive' },
    }),
    element('div', {
      className: 'dsh-tcr-character',
      html: CHARACTER_SVG,
      attrs: { 'data-role': 'strict-character', 'aria-hidden': 'true' },
    }),
  ])
  const overlay = element('div', {
    className: 'dsh-tcr-strict',
    attrs: { 'data-stage': stage, 'data-dsh-task-complete-reminder-v2': '' },
  }, [stageEl])
  if (effectiveMode() === 'whip') {
    overlay.appendChild(element('button', {
      type: 'button',
      className: 'dsh-tcr-strict-settings',
      text: '\u2699 ' + translate('strictSettings'),
      attrs: { 'data-role': 'strict-settings', 'aria-label': translate('strictSettings') },
      onClick: (event) => {
        event.preventDefault()
        event.stopPropagation()
        void openStrictSettings()
      },
    }))
  }
  rootElement.replaceChildren(overlay)
}

function updateStrictOverlayStage(stage) {
  if (!rootElement) return
  const overlay = rootElement.querySelector('.dsh-tcr-strict')
  if (overlay) overlay.dataset.stage = stage
}

function startWhipStage(token) {
  const preferences = effectivePreferences()
  const volume = clamp(preferences.volume, 0.25, 1)
  void requestNativeShakeAndFallback(token)
  strictLater(token, 250, () => { playWhipCrack(volume) })
  strictLater(token, 1050, () => { playWhipCrack(volume) })
  strictLater(token, WHIP_DURATION_MS, () => {
    strictStage = 'shout'
    updateStrictOverlayStage('shout')
  })
  strictLater(token, WHIP_DURATION_MS + SHOUT_DURATION_MS, () => {
    strictStage = 'leaving'
    const overlay = rootElement && rootElement.querySelector('.dsh-tcr-strict')
    if (overlay) overlay.classList.add('is-leaving')
    strictLater(token, 220, () => { dismissStrict() })
  })
}

function beginStrictSequence(reason) {
  if (effectiveMode() !== 'both') return
  if (strictStage !== 'idle') return
  if (view !== 'reminder' || !currentCompletion) return
  clearStrictFallback()
  strictStage = 'exiting'
  const token = ++strictToken
  stopAudio()
  pendingPlayback = false
  notice = null
  const card = rootElement && rootElement.querySelector('.dsh-tcr-card')
  const backdrop = rootElement && rootElement.querySelector('.dsh-tcr-backdrop')
  if (card) card.classList.add('dsh-tcr-leaving')
  if (backdrop) backdrop.classList.add('dsh-tcr-leaving')
  strictLater(token, POPUP_FADE_MS, () => {
    view = 'strict'
    strictStage = 'whip'
    if (rootElement) {
      rootElement.hidden = false
      rootElement.classList.add('dsh-tcr-root-strict')
      mountStrictOverlay('whip')
    }
    startWhipStage(token)
  })
}

function startStrictImmediate() {
  cancelStrictSequence()
  stopAudio()
  pendingPlayback = false
  notice = null
  const token = strictToken
  strictStage = 'whip'
  view = 'strict'
  if (rootElement) {
    rootElement.hidden = false
    rootElement.classList.add('dsh-tcr-root-strict')
    mountStrictOverlay('whip')
  }
  startWhipStage(token)
}

function dismissStrict() {
  if (view !== 'strict' && strictStage === 'idle') return
  cancelStrictSequence()
  view = 'closed'
  currentCompletion = null
  notice = null
  settingsDraft = null
  settingsOrigin = null
  if (rootElement) rootElement.classList.remove('dsh-tcr-root-strict')
  render()
  restorePreviousFocus()
}

function buildSettingsDraft() {
  const preferences = effectivePreferences()
  const hasBlob = Boolean(customBlob)
  const hasUrl = Boolean(preferences.customUrl)
  const kind = hasBlob ? 'file' : (hasUrl ? 'url' : 'none')
  let customName = preferences.customName || ''
  if (!customName) {
    if (hasBlob) customName = (customBlob && customBlob.name) || translate('customSourceName')
    else if (hasUrl) customName = labelForUrl(preferences.customUrl)
  }
  return {
    mode: preferences.mode,
    trackId: preferences.trackId,
    volume: preferences.volume,
    customKind: kind,
    customName,
    customUrl: preferences.customUrl || '',
    file: null,
    error: '',
    localNotice: '',
  }
}

function currentVolumeLabel(value) {
  return translate('volumeValue', { value: Math.round(clamp(value, 0, 1) * 100) })
}

function renderTrackCard(track, selected, glyphSvg) {
  return element('button', {
    type: 'button',
    className: 'dsh-tcr-track',
    attrs: { role: 'radio', 'aria-checked': selected ? 'true' : 'false', 'data-track': track.id },
    onClick: () => selectDraftTrack(track.id),
  }, [
    element('span', { className: 'dsh-tcr-track-check', html: CHECK_SVG }),
    element('span', { className: 'dsh-tcr-track-glyph', html: glyphSvg }),
    element('span', { className: 'dsh-tcr-track-text' }, [
      element('span', { className: 'dsh-tcr-track-name', text: track.name }),
      element('span', { className: 'dsh-tcr-track-hint', text: track.hint }),
    ]),
  ])
}

function renderModeCard(id, title, hint, glyphSvg, selected) {
  return element('button', {
    type: 'button',
    className: 'dsh-tcr-track dsh-tcr-mode-card',
    attrs: { role: 'radio', 'aria-checked': selected ? 'true' : 'false', 'data-mode': id },
    onClick: () => selectDraftMode(id),
  }, [
    element('span', { className: 'dsh-tcr-track-check', html: CHECK_SVG }),
    element('span', { className: 'dsh-tcr-track-glyph', html: glyphSvg }),
    element('span', { className: 'dsh-tcr-track-text' }, [
      element('span', { className: 'dsh-tcr-track-name', text: title }),
      element('span', { className: 'dsh-tcr-track-hint', text: hint }),
    ]),
  ])
}

function selectDraftMode(modeId) {
  if (!settingsDraft) return
  settingsDraft.mode = normalizeMode(modeId, 'both')
  settingsDraft.error = ''
  settingsDraft.localNotice = ''
  stopAudio()
  audioState = 'idle'
  render()
  const target = rootElement && rootElement.querySelector('[data-mode="' + settingsDraft.mode + '"]')
  if (target && typeof target.focus === 'function') target.focus({ preventScroll: true })
}

function customStatusText(draft) {
  if (draft.file) return translate('customConfiguredFile', { name: draft.file.name })
  if (draft.customKind === 'file' && customBlob) return translate('customConfiguredFile', { name: draft.customName || customBlob.name || translate('customSourceName') })
  const url = normalizeAudioUrl(draft.customUrl)
  if (url) return translate('customConfiguredUrl', { url: truncate(labelForUrl(url), 42) })
  return translate('customNotSet')
}

function selectDraftTrack(trackId) {
  if (!settingsDraft) return
  settingsDraft.trackId = trackId
  settingsDraft.error = ''
  settingsDraft.localNotice = ''
  stopAudio()
  audioState = 'idle'
  if (trackId === 'custom' && !settingsDraft.customName) {
    if (settingsDraft.file) settingsDraft.customName = settingsDraft.file.name
    else if (customBlob) settingsDraft.customName = customBlob.name || translate('customSourceName')
    else if (normalizeAudioUrl(settingsDraft.customUrl)) settingsDraft.customName = labelForUrl(settingsDraft.customUrl)
  }
  render()
  const target = rootElement && rootElement.querySelector('[data-track="' + trackId + '"]')
  if (target && typeof target.focus === 'function') target.focus({ preventScroll: true })
}

function renderSettingsCard() {
  const draft = settingsDraft || buildSettingsDraft()
  settingsDraft = draft
  const modeCards = element('div', { className: 'dsh-tcr-track-list', attrs: { role: 'radiogroup', 'aria-label': translate('reminderMode') } }, [
    renderModeCard('music', translate('modeMusic'), translate('modeMusicHint'), NOTE_SVG, draft.mode === 'music'),
    renderModeCard('whip', translate('modeWhip'), translate('modeWhipHint'), WHIP_SVG, draft.mode === 'whip'),
    renderModeCard('both', translate('modeBoth'), translate('modeBothHint'), BOTH_SVG, draft.mode === 'both'),
  ])
  const cards = element('div', { className: 'dsh-tcr-track-list', attrs: { role: 'radiogroup', 'aria-label': translate('builtinSection') } })
  for (const track of AVAILABLE_TRACKS) {
    cards.appendChild(renderTrackCard({
      id: track.id,
      name: trackName(track),
      hint: trackHint(track),
    }, draft.trackId === track.id, NOTE_SVG))
  }

  const fileButtonLabel = (draft.file || (draft.customKind === 'file' && customBlob)) ? translate('replaceFile') : translate('chooseFile')
  const fileInput = element('input', {
    type: 'file',
    hidden: true,
    accept: 'audio/*,.mp3,.wav,.ogg,.oga,.m4a,.aac,.flac,.opus,.webm',
    onChange: handleFileSelection,
  })

  const urlInput = element('input', {
    type: 'url',
    className: 'dsh-tcr-url-input',
    placeholder: translate('urlPlaceholder'),
    value: draft.customUrl || '',
    attrs: { 'aria-label': translate('urlPlaceholder'), spellcheck: 'false', autocomplete: 'off' },
    onInput: (event) => {
      draft.customUrl = event.target.value
      draft.error = ''
    },
  })

  const customPanel = element('div', { className: 'dsh-tcr-custom-panel' }, [
    element('div', { className: 'dsh-tcr-custom-status' }, [
      element('strong', { text: customStatusText(draft) }),
    ]),
    element('div', { className: 'dsh-tcr-custom-row' }, [
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-secondary',
        text: fileButtonLabel,
        onClick: () => { if (fileInput.click) fileInput.click() },
      }),
      fileInput,
    ]),
    element('div', { className: 'dsh-tcr-custom-row', style: 'margin-top: 9px' }, [
      urlInput,
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-secondary',
        text: translate('useUrl'),
        onClick: () => {
          const normalized = normalizeAudioUrl(urlInput.value)
          if (!normalized) {
            draft.error = translate('invalidUrl')
            render()
            return
          }
          stopAudio()
          audioState = 'idle'
          draft.trackId = 'custom'
          draft.customKind = 'url'
          draft.customUrl = normalized
          draft.customName = labelForUrl(normalized)
          draft.file = null
          draft.error = ''
          draft.localNotice = ''
          render()
        },
      }),
    ]),
    element('p', { className: 'dsh-tcr-hint', text: translate('fileHint') }),
  ])

  const volumeInput = element('input', {
    type: 'range',
    className: 'dsh-tcr-range',
    min: '0',
    max: '100',
    step: '1',
    value: String(Math.round(clamp(draft.volume, 0, 1) * 100)),
    attrs: { 'aria-label': translate('volume') },
    onInput: (event) => {
      draft.volume = clamp(Number(event.target.value) / 100, 0, 1)
      const value = rootElement && rootElement.querySelector('[data-role="volume-value"]')
      if (value) value.textContent = currentVolumeLabel(draft.volume)
    },
  })

  const errorEl = element('p', {
    className: 'dsh-tcr-error',
    attrs: { role: 'alert', 'data-role': 'error' },
    hidden: !draft.error,
    text: draft.error || '',
  })

  return element('div', {
    className: 'dsh-tcr-card dsh-tcr-card-settings',
    attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-tcr-settings-title' },
  }, [
    element('div', { className: 'dsh-tcr-settings-head' }, [
      element('div', { className: 'dsh-tcr-settings-heading' }, [
        element('span', { className: 'dsh-tcr-eyebrow', text: 'DSH · REMINDER' }),
        element('h2', { className: 'dsh-tcr-settings-title', text: translate('settingsTitle'), attrs: { id: 'dsh-tcr-settings-title' } }),
        element('p', { className: 'dsh-tcr-settings-subtitle', text: translate('settingsSubtitle') }),
      ]),
      element('button', {
        type: 'button',
        className: 'dsh-tcr-icon-btn',
        html: '&times;',
        attrs: { 'aria-label': translate('close') },
        onClick: closeSettings,
      }),
    ]),
    element('div', { className: 'dsh-tcr-section' }, [
      element('div', { className: 'dsh-tcr-section-title' }, [element('span', { text: translate('reminderMode') })]),
      modeCards,
    ]),
    element('div', { className: 'dsh-tcr-section' }, [
      element('div', { className: 'dsh-tcr-section-title' }, [element('span', { text: translate('builtinSection') })]),
      cards,
    ]),
    element('div', { className: 'dsh-tcr-section' }, [
      element('div', { className: 'dsh-tcr-section-title' }, [element('span', { text: translate('customSection') })]),
      element('div', { className: 'dsh-tcr-track-list', attrs: { role: 'radiogroup', 'aria-label': translate('customSection') } }, [
        renderTrackCard({
          id: 'custom',
          name: draft.customName || translate('customTrackName'),
          hint: translate('customTrackHint'),
        }, draft.trackId === 'custom', FILE_SVG),
      ]),
      customPanel,
    ]),
    element('div', { className: 'dsh-tcr-section' }, [
      element('div', { className: 'dsh-tcr-section-title' }, [
        element('span', { text: translate('volume') }),
        element('span', { text: currentVolumeLabel(draft.volume), attrs: { 'data-role': 'volume-value' } }),
      ]),
      element('div', { className: 'dsh-tcr-volume-row' }, [volumeInput]),
    ]),
    errorEl,
    draft.localNotice ? element('p', { className: 'dsh-tcr-notice', attrs: { 'data-tone': 'success' }, text: draft.localNotice }) : null,
    element('div', { className: 'dsh-tcr-actions' }, [
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-ghost',
        text: translate('reset'),
        onClick: resetDraftDefaults,
      }),
      element('div', { className: 'dsh-tcr-spacer' }),
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-secondary',
        attrs: { 'data-role': 'play-button', 'data-action': 'preview' },
        onClick: previewDraft,
      }, [
        element('span', { className: 'dsh-tcr-eq', attrs: { 'data-role': 'equalizer', hidden: true } }, [element('i'), element('i'), element('i')]),
        element('span', { text: audioState === 'playing' ? translate('playing') : translate('preview'), attrs: { 'data-role': 'play-label' } }),
      ]),
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-primary',
        text: translate('save'),
        onClick: saveSettings,
      }),
    ]),
  ])
}

function renderReminderCard() {
  const completion = currentCompletion || { title: '', time: Date.now() }
  const titleText = completion.title || translate('sessionFallback')
  const musicName = effectiveTrackLabel()
  const playLabel = audioState === 'playing' ? translate('playing') : (audioState === 'blocked' ? translate('playMusic') : translate('play'))

  return element('div', {
    className: 'dsh-tcr-card',
    attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-tcr-title' },
  }, [
    element('div', { className: 'dsh-tcr-hero' }, [
      element('div', { className: 'dsh-tcr-icon', html: ICON_SVG }),
      element('h2', { className: 'dsh-tcr-title', text: translate('title'), attrs: { id: 'dsh-tcr-title' } }),
      element('p', { className: 'dsh-tcr-session', text: '「' + titleText + '」', attrs: { title: titleText } }),
      element('p', { className: 'dsh-tcr-message', text: translate('message') }),
    ]),
    element('div', { className: 'dsh-tcr-music-row' }, [
      element('span', { className: 'dsh-tcr-disc' + (audioState === 'playing' ? ' is-playing' : ''), html: NOTE_SVG, attrs: { 'data-role': 'disc' } }),
      element('div', { className: 'dsh-tcr-music-meta' }, [
        element('span', { className: 'dsh-tcr-music-label', text: translate('reminderMusic') }),
        element('span', { className: 'dsh-tcr-music-name', text: musicName, attrs: { 'data-role': 'music-name' } }),
      ]),
      element('button', {
        type: 'button',
        className: 'dsh-tcr-link-btn',
        attrs: { 'data-role': 'play-button', 'data-action': 'play', 'aria-label': translate('playingLabel') },
        onClick: handleReminderPlay,
      }, [
        element('span', { className: 'dsh-tcr-eq', attrs: { 'data-role': 'equalizer', hidden: audioState !== 'playing' } }, [element('i'), element('i'), element('i')]),
        element('span', { text: playLabel, attrs: { 'data-role': 'play-label' } }),
      ]),
    ]),
    element('p', { className: 'dsh-tcr-notice', attrs: { 'data-role': 'notice', hidden: !notice }, text: notice ? notice.text : '' }),
    element('div', { className: 'dsh-tcr-actions' }, [
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-secondary',
        text: translate('changeMusic'),
        attrs: { 'data-action': 'settings' },
        onClick: openSettings,
      }),
      element('div', { className: 'dsh-tcr-spacer' }),
      element('button', {
        type: 'button',
        className: 'dsh-tcr-btn dsh-tcr-btn-primary',
        text: translate('dismiss'),
        attrs: { 'data-action': 'dismiss' },
        onClick: dismissReminder,
      }),
    ]),
  ])
}

function render() {
  if (!rootElement) return
  if (view === 'closed') {
    rootElement.classList.remove('dsh-tcr-root-strict')
    rootElement.hidden = true
    rootElement.replaceChildren()
    return
  }
  rootElement.hidden = false
  rootElement.classList.toggle('dsh-tcr-root-strict', view === 'strict')
  if (view === 'strict') {
    if (!rootElement.querySelector('.dsh-tcr-strict')) {
      mountStrictOverlay(strictStage === 'shout' ? 'shout' : 'whip')
    } else {
      updateStrictOverlayStage(strictStage === 'shout' ? 'shout' : 'whip')
    }
    return
  }
  const card = view === 'settings' ? renderSettingsCard() : renderReminderCard()
  if (notice && view === 'reminder') {
    const noticeEl = card.querySelector('[data-role="notice"]')
    if (noticeEl) {
      noticeEl.hidden = false
      noticeEl.dataset.tone = notice.tone || 'neutral'
      noticeEl.textContent = notice.text
    }
  }
  const backdrop = element('div', { className: 'dsh-tcr-backdrop' }, [card])
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target !== backdrop) return
    if (view === 'settings') closeSettings()
    else dismissReminder()
  })
  rootElement.replaceChildren(backdrop)
  updatePlaybackUi()
}

function focusFirst(selector) {
  if (!rootElement) return
  requestAnimationFrame(() => {
    if (!rootElement || (view !== 'reminder' && view !== 'settings')) return
    const target = selector ? rootElement.querySelector(selector) : null
    const fallback = target || rootElement.querySelector('button:not([disabled])')
    if (fallback && typeof fallback.focus === 'function') {
      try { fallback.focus({ preventScroll: true }) } catch { fallback.focus() }
    }
  })
}

function restorePreviousFocus() {
  if (previousFocus && previousFocus !== document.body && typeof previousFocus.focus === 'function') {
    try { previousFocus.focus({ preventScroll: true }) } catch {}
  }
  previousFocus = null
}

function showReminder(completion) {
  const config = readConfigValues()
  if (!config.enabled) return
  const mode = effectivePreferences().mode
  const wasOverlay = view === 'closed' || view === 'strict'
  cancelStrictSequence()
  currentCompletion = completion
  notice = null
  if (mode === 'whip') {
    if (view === 'settings') {
      settingsDraft = null
      settingsOrigin = null
    } else if (wasOverlay) {
      previousFocus = document.activeElement
    }
    startStrictImmediate()
    return
  }
  if (view !== 'settings') {
    if (wasOverlay) previousFocus = document.activeElement
    view = 'reminder'
    render()
    if (wasOverlay) focusFirst('[data-action="dismiss"]')
  }
  void playReminderMusic()
  if (mode === 'both') armStrictFallback()
}

function dismissReminder() {
  if (view !== 'reminder' && view !== 'settings') return
  cancelStrictSequence()
  stopAudio()
  view = 'closed'
  currentCompletion = null
  notice = null
  settingsDraft = null
  settingsOrigin = null
  render()
  restorePreviousFocus()
}

async function showSettingsPanel(origin) {
  clearStrictFallback()
  clearStrictTimers()
  strictStage = 'idle'
  pendingPlayback = false
  stopAudio()
  audioState = 'idle'
  if (!currentCompletion) previousFocus = document.activeElement
  await loadCustomBlob()
  settingsOrigin = origin || null
  settingsDraft = buildSettingsDraft()
  view = 'settings'
  notice = null
  render()
  focusFirst('[data-track="' + settingsDraft.trackId + '"]')
}

function openSettings() {
  if (view === 'settings') return
  void showSettingsPanel(view === 'reminder' ? 'reminder' : null)
}

async function openStrictSettings() {
  if (view !== 'strict') return
  cancelStrictSequence()
  await showSettingsPanel('strict')
}

function closeSettings() {
  if (view !== 'settings') return
  const origin = settingsOrigin
  settingsOrigin = null
  settingsDraft = null
  stopAudio()
  audioState = 'idle'
  const mode = effectiveMode()
  if (origin === 'reminder' && currentCompletion && mode !== 'whip') {
    view = 'reminder'
    render()
    focusFirst('[data-action="dismiss"]')
    void playReminderMusic()
    if (mode === 'both') armStrictFallback()
  } else {
    view = 'closed'
    currentCompletion = null
    notice = null
    render()
    restorePreviousFocus()
  }
}

async function handleReminderPlay() {
  pendingPlayback = false
  const preferences = effectivePreferences()
  if (!preferences.enabled) return
  const source = await resolveTrackSource(preferences)
  if (!source) return
  await playSource(source, preferences.volume, { remind: true })
}

async function previewDraft() {
  if (!settingsDraft) return
  const draft = settingsDraft
  draft.error = ''
  draft.localNotice = ''
  const preferences = { trackId: draft.trackId, volume: draft.volume, customName: draft.customName, customUrl: draft.customUrl }
  if (draft.trackId === 'custom') {
    const hasFile = Boolean(draft.file)
    const hasBlob = Boolean(customBlob)
    const hasUrl = Boolean(normalizeAudioUrl(draft.customUrl))
    if (!hasFile && !hasBlob && !hasUrl) {
      draft.error = translate('invalidCustom')
      render()
      return
    }
  }
  const source = await resolveTrackSource(preferences, { file: draft.file || undefined, forPreview: true })
  if (!source) {
    draft.error = translate('invalidCustom')
    render()
    return
  }
  render()
  await playSource(source, draft.volume)
}

function handleFileSelection(event) {
  if (!settingsDraft) return
  const file = event.target && event.target.files && event.target.files[0]
  if (!file) return
  if (!isAudioFile(file)) {
    settingsDraft.error = translate('invalidFile')
    render()
    return
  }
  stopAudio()
  audioState = 'idle'
  settingsDraft.trackId = 'custom'
  settingsDraft.customKind = 'file'
  settingsDraft.file = file
  settingsDraft.customName = file.name || translate('customSourceName')
  settingsDraft.customUrl = ''
  settingsDraft.error = ''
  settingsDraft.localNotice = ''
  render()
}

function resetDraftDefaults() {
  clearStoredPreferences()
  localPreferences = null
  stopAudio()
  audioState = 'idle'
  settingsDraft = buildSettingsDraft()
  settingsDraft.localNotice = translate('resetNotice')
  settingsDraft.error = ''
  render()
}

async function saveSettings() {
  if (!settingsDraft) return
  const draft = settingsDraft
  draft.error = ''
  draft.localNotice = ''
  if (draft.trackId === 'custom') {
    if (draft.file) {
      try {
        await writeAsset(CUSTOM_AUDIO_KEY, draft.file)
      } catch {
        // Persisting failed; the in-memory Blob still works until the page closes.
      }
      customBlob = draft.file
      revokeCustomBlobUrl()
      draft.customKind = 'file'
      draft.customName = draft.file.name || translate('customSourceName')
      draft.customUrl = ''
    } else if (draft.customKind === 'url' || (normalizeAudioUrl(draft.customUrl) && !customBlob)) {
      const normalized = normalizeAudioUrl(draft.customUrl)
      if (!normalized) {
        draft.error = translate('invalidCustom')
        render()
        return
      }
      draft.customKind = 'url'
      draft.customUrl = normalized
      draft.customName = labelForUrl(normalized)
      try { await deleteAsset(CUSTOM_AUDIO_KEY) } catch {}
      customBlob = null
      revokeCustomBlobUrl()
    } else if (customBlob) {
      draft.customKind = 'file'
      draft.customName = draft.customName || customBlob.name || translate('customSourceName')
    } else {
      draft.error = translate('invalidCustom')
      render()
      return
    }
  }
  const preferences = {
    mode: normalizeMode(draft.mode, 'both'),
    trackId: draft.trackId,
    volume: clamp(draft.volume, 0, 1),
    customName: draft.customName || '',
    customUrl: normalizeAudioUrl(draft.customUrl) || '',
  }
  localPreferences = preferences
  writeStoredPreferences(preferences)
  const origin = settingsOrigin
  settingsOrigin = null
  settingsDraft = null
  stopAudio()
  audioState = 'idle'
  const mode = effectiveMode()
  if (origin === 'reminder' && currentCompletion) {
    if (mode === 'whip') {
      notice = null
      startStrictImmediate()
    } else {
      notice = { text: translate('savedNotice'), tone: 'success' }
      view = 'reminder'
      render()
      focusFirst('[data-action="dismiss"]')
      void playReminderMusic()
      if (mode === 'both') armStrictFallback()
    }
  } else {
    view = 'closed'
    currentCompletion = null
    notice = null
    render()
    restorePreviousFocus()
  }
}

function observeSessions(sessions) {
  const check = () => {
    let snapshot
    try { snapshot = sessions.list.getSnapshot() } catch { return }
    if (!snapshot || !snapshot.byId) return
    const rows = snapshot.byId
    if (!sessionsReady) {
      if (snapshot.phase !== 'ready') return
      sessionsReady = true
      seenRunning = new Map()
      for (const id of Array.isArray(snapshot.ids) ? snapshot.ids : Object.keys(rows)) {
        const row = rows[id]
        if (row) seenRunning.set(id, Boolean(row.running))
      }
      return
    }
    const ids = Array.isArray(snapshot.ids) ? snapshot.ids : Object.keys(rows)
    const present = new Set(ids)
    for (const id of ids) {
      const row = rows[id]
      if (!row) continue
      if (row.origin === 'subagent') {
        seenRunning.set(id, Boolean(row.running))
        continue
      }
      const wasRunning = seenRunning.get(id) === true
      const isRunning = Boolean(row.running)
      if (wasRunning && !isRunning) {
        showReminder({
          sessionId: id,
          title: row.displayTitle || row.title || '',
          time: Date.now(),
        })
      }
      seenRunning.set(id, isRunning)
    }
    if (snapshot.phase === 'ready') {
      for (const id of Array.from(seenRunning.keys())) {
        if (!present.has(id)) seenRunning.delete(id)
      }
    }
  }
  let unsubscribe = () => {}
  if (sessions.list && typeof sessions.list.subscribe === 'function') {
    unsubscribe = sessions.list.subscribe(check)
  }
  check()
  return unsubscribe
}

function handleKeydown(event) {
  if (view === 'closed') return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    if (view === 'settings') closeSettings()
    else if (view === 'strict') dismissStrict()
    else dismissReminder()
    return
  }
  if (view === 'strict') return
  if (event.key !== 'Tab' || !rootElement) return
  const focusable = Array.from(rootElement.querySelectorAll(
    'button:not([disabled]), input:not([disabled]):not([type="hidden"]), [href], [tabindex]:not([tabindex="-1"])',
  )).filter((node) => node.getClientRects().length > 0)
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement
  if (event.shiftKey) {
    if (active === first || !rootElement.contains(active)) {
      event.preventDefault()
      last.focus()
    }
  } else if (active === last) {
    event.preventDefault()
    first.focus()
  }
}

function handleGlobalGesture(event) {
  if (view === 'strict') {
    if (event && event.type === 'pointerdown') {
      const target = event.target
      if (target && typeof target.closest === 'function' && target.closest('[data-role="strict-settings"]')) return
      dismissStrict()
    }
    return
  }
  if (view === 'reminder' && strictStage === 'exiting' && event && event.type === 'pointerdown') {
    dismissReminder()
    return
  }
  if (!pendingPlayback || !lastPlayback) return
  if (rootElement && event && event.target && rootElement.contains(event.target)) return
  pendingPlayback = false
  void playSource(
    { src: lastPlayback.src, ephemeral: Boolean(lastPlayback.ephemeral) },
    lastPlayback.volume,
    { remind: Boolean(lastPlayback.remind) },
  )
}

function ensureStyle() {
  if (styleElement && styleElement.isConnected) return
  styleElement = document.getElementById(STYLE_ID) || document.createElement('style')
  styleElement.id = STYLE_ID
  styleElement.textContent = STYLE_TEXT
  if (!styleElement.isConnected) document.head.appendChild(styleElement)
}

function ensureRoot() {
  if (rootElement && rootElement.isConnected) return
  rootElement = document.getElementById(ROOT_ID) || document.createElement('div')
  rootElement.id = ROOT_ID
  rootElement.hidden = true
  rootElement.setAttribute('data-dsh-task-complete-reminder-v2', '')
  if (!rootElement.isConnected) document.body.appendChild(rootElement)
}

async function activate(ctx, config) {
  currentContext = ctx
  currentConfig = config || {}
  if (typeof document === 'undefined' || !document.body) return () => {}
  localPreferences = readStoredPreferences()
  customBlob = null
  revokeCustomBlobUrl()
  customBlobPromise = null
  loadCustomBlob()
  view = 'closed'
  notice = null
  settingsDraft = null
  settingsOrigin = null
  currentCompletion = null
  seenRunning = new Map()
  sessionsReady = false
  audioState = 'idle'
  pendingPlayback = false
  lastPlayback = null
  strictStage = 'idle'
  strictToken = 0
  clearStrictTimers()
  clearStrictFallback()
  stopWhipAudio()
  stopContentShake()
  ensureStyle()
  ensureRoot()

  const keyListener = (event) => handleKeydown(event)
  const gestureListener = (event) => handleGlobalGesture(event)
  document.addEventListener('keydown', keyListener, true)
  window.addEventListener('pointerdown', gestureListener, true)
  window.addEventListener('keydown', gestureListener, true)

  let unsubscribe = () => {}
  if (ctx && ctx.sessions && ctx.sessions.list) {
    unsubscribe = observeSessions(ctx.sessions)
  }

  return () => {
    document.removeEventListener('keydown', keyListener, true)
    window.removeEventListener('pointerdown', gestureListener, true)
    window.removeEventListener('keydown', gestureListener, true)
    try { unsubscribe() } catch {}
    cancelStrictSequence()
    stopAudio()
    if (customBlobUrl) {
      try { URL.revokeObjectURL(customBlobUrl) } catch {}
      customBlobUrl = null
    }
    if (rootElement) {
      rootElement.remove()
      rootElement = null
    }
    if (styleElement) {
      styleElement.remove()
      styleElement = null
    }
    currentContext = null
    currentConfig = null
    localPreferences = null
    customBlob = null
    customBlobPromise = null
    settingsDraft = null
    settingsOrigin = null
    currentCompletion = null
    notice = null
    view = 'closed'
    strictStage = 'idle'
    previousFocus = null
  }
}

function apply(ctx, config) {
  currentConfig = config || {}
  if (ctx && typeof ctx.effect === 'function') {
    ctx.effect(() => {
      let dispose = null
      let cancelled = false
      void activate(ctx, config).then((cleanup) => {
        if (cancelled) { try { cleanup() } catch {} }
        else dispose = cleanup
      }).catch((error) => {
        if (typeof console !== 'undefined' && console.error) console.error('[task-complete-reminder] activation failed:', error)
      })
      return () => {
        cancelled = true
        if (dispose) { try { dispose() } catch {} }
        dispose = null
      }
    }, 'task-complete-reminder: popup and music')
  } else {
    void activate(ctx, config)
  }
}

module.exports.inject = ['sessions', 'connection']
module.exports.apply = apply
