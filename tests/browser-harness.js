/* Browser-side test harness for lib/client.js. Driven over CDP by tools/browser-e2e.mjs. */
(function () {
  'use strict'

  const registration = window.__ModuleLoader__.pendingQueue.find((item) => item.id === 'dsh-plugin-task-complete-reminder-v2')
  if (!registration) throw new Error('plugin registration was not queued')
  const plugin = registration.factory(() => { throw new Error('the plugin bundle must not require external modules') })

  class FakeAudio {
    constructor() {
      this.src = ''
      this.volume = 1
      this.preload = ''
      this.onended = null
      this.onerror = null
      this.paused = true
      window.__harness.audioInstances.push(this)
    }
    play() {
      window.__harness.playCalls.push({ src: this.src, volume: this.volume })
      if (window.__harness.rejectNextPlay) {
        window.__harness.rejectNextPlay = false
        const error = new Error('autoplay blocked by test')
        error.name = 'NotAllowedError'
        return Promise.reject(error)
      }
      this.paused = false
      return Promise.resolve()
    }
    pause() { this.paused = true }
    removeAttribute(name) { if (name === 'src') this.src = '' }
    load() {}
    finish() {
      this.paused = true
      if (typeof this.onended === 'function') this.onended()
    }
  }

  function createStore(initial) {
    let snapshot = initial
    const listeners = new Set()
    return {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      replace(next) {
        snapshot = next
        for (const listener of [...listeners]) listener()
      },
    }
  }

  function configProxy(values) {
    return new Proxy({}, {
      get(_target, property) {
        if (typeof property !== 'string') return undefined
        return {
          get: () => values[property],
          subscribe: () => () => {},
        }
      },
    })
  }

  function baseSnapshot(sessions) {
    const byId = {}
    const ids = []
    for (const row of sessions) {
      ids.push(row.id)
      byId[row.id] = {
        id: row.id,
        displayTitle: row.displayTitle || row.id,
        title: row.displayTitle || row.id,
        running: Boolean(row.running),
        blank: false,
        origin: row.origin || 'main',
        updatedAt: Date.now(),
        retainedBy: {},
      }
    }
    return { ids, byId, phase: 'ready', projectionsBySession: {} }
  }

  window.__harness = {
    plugin,
    NativeAudio: window.Audio,
    audioInstances: [],
    playCalls: [],
    rpcCalls: [],
    nativeShake: false,
    rejectNextPlay: false,
    mounted: false,
    cleanup: null,
    store: null,
    config: {},

    async mount(options) {
      const opts = options || {}
      if (this.mounted) await this.unmount()
      this.audioInstances = []
      this.playCalls = []
      this.rpcCalls = []
      this.nativeShake = Boolean(opts.nativeShake)
      this.rejectNextPlay = Boolean(opts.autoplayBlocked)
      this.config = Object.assign({ enabled: true, mode: 'both', music: 'aurora', customMusicUrl: '', volume: 0.8 }, opts.config || {})
      this.store = createStore(baseSnapshot(opts.sessions || [{ id: 'task-1', displayTitle: '重构登录模块', running: false }]))
      const store = this.store
      const ctx = {
        sessions: { list: store },
        connection: {
          rpc: {
            call: async (channel, endpoint, payload) => {
              window.__harness.rpcCalls.push({ channel, endpoint, payload })
              return { ok: true, value: { native: Boolean(window.__harness.nativeShake) } }
            },
          },
        },
        effect(callback) {
          window.__harness.cleanup = callback()
          return window.__harness.cleanup
        },
      }
      window.Audio = FakeAudio
      plugin.apply(ctx, configProxy(this.config))
      await new Promise((resolve) => setTimeout(resolve, 40))
      this.mounted = true
      return true
    },

    async unmount() {
      if (typeof this.cleanup === 'function') this.cleanup()
      this.cleanup = null
      this.mounted = false
      await new Promise((resolve) => setTimeout(resolve, 10))
      return true
    },

    setRunning(id, running, extra) {
      const snapshot = this.store.getSnapshot()
      const byId = Object.assign({}, snapshot.byId)
      const existing = byId[id] || { id, displayTitle: id, title: id, blank: false, origin: 'main', updatedAt: Date.now(), retainedBy: {} }
      byId[id] = Object.assign({}, existing, { running: Boolean(running) }, extra || {})
      const ids = snapshot.ids.includes(id) ? snapshot.ids.slice() : snapshot.ids.concat(id)
      this.store.replace(Object.assign({}, snapshot, { ids, byId }))
    },

    setSessionStatus(id, running, extra) {
      this.setRunning(id, running, extra)
    },

    complete(id, title) {
      if (title) this.setRunning(id, true, { displayTitle: title, title })
      else this.setRunning(id, true)
      this.setRunning(id, false)
    },

    finishAudio() {
      const audio = this.audioInstances.filter((item) => item.src).pop()
      if (audio) {
        audio.finish()
        return true
      }
      return false
    },

    pointerDown() {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
      return true
    },

    text(selector) {
      const node = document.querySelector(selector)
      return node ? node.textContent : null
    },

    click(selector) {
      const node = document.querySelector(selector)
      if (!node) throw new Error('missing click target: ' + selector)
      node.click()
      return true
    },

    async clickAndWait(selector) {
      this.click(selector)
      await new Promise((resolve) => setTimeout(resolve, 40))
      return true
    },

    async chooseTrack(id) {
      this.click('[data-track="' + id + '"]')
      await new Promise((resolve) => setTimeout(resolve, 20))
      return true
    },

    async chooseMode(id) {
      this.click('[data-mode="' + id + '"]')
      await new Promise((resolve) => setTimeout(resolve, 20))
      return true
    },

    async pointerDownOn(selector) {
      const node = document.querySelector(selector)
      if (!node) throw new Error('missing pointerdown target: ' + selector)
      node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
      return true
    },

    async setVolume(percent) {
      const input = document.querySelector('.dsh-tcr-range')
      if (!input) throw new Error('missing volume slider')
      input.value = String(percent)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    },

    async chooseFile(name, bytes) {
      const input = document.querySelector('input[type="file"]')
      if (!input) throw new Error('missing file input')
      const data = new Uint8Array(bytes || [73, 68, 51, 4, 0, 0, 0, 0])
      const file = new File([data], name || 'my-song.mp3', { type: 'audio/mpeg' })
      const transfer = new DataTransfer()
      transfer.items.add(file)
      input.files = transfer.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 30))
      return true
    },

    async useUrl(url) {
      const input = document.querySelector('.dsh-tcr-url-input')
      if (!input) throw new Error('missing URL input')
      input.value = url
      input.dispatchEvent(new Event('input', { bubbles: true }))
      const buttons = Array.from(document.querySelectorAll('.dsh-tcr-custom-row button'))
      const useButton = buttons.find((button) => button.textContent.trim() === '使用链接' || button.textContent.trim() === 'Use link')
      if (!useButton) throw new Error('missing use URL button')
      useButton.click()
      await new Promise((resolve) => setTimeout(resolve, 20))
      return true
    },

    async readAsset(key) {
      return await new Promise((resolve, reject) => {
        const request = indexedDB.open('dsh-plugin-task-complete-reminder-v2', 1)
        request.onupgradeneeded = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets')
        }
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('assets')) { resolve(null); return }
          const tx = db.transaction('assets', 'readonly')
          const get = tx.objectStore('assets').get(key || 'custom-audio')
          get.onsuccess = () => resolve(get.result || null)
          get.onerror = () => reject(get.error)
        }
      })
    },

    async clearAsset() {
      return await new Promise((resolve, reject) => {
        const request = indexedDB.open('dsh-plugin-task-complete-reminder-v2', 1)
        request.onupgradeneeded = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets')
        }
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('assets')) { resolve(); return }
          const tx = db.transaction('assets', 'readwrite')
          tx.objectStore('assets').delete('custom-audio')
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      })
    },

    async settle(ms) {
      await new Promise((resolve) => setTimeout(resolve, ms || 60))
      return true
    },
  }
})()
