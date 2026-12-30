/**
 * Task Complete Reminder v2 — Host half.
 *
 * The Host face validates the synced configuration and exposes a small
 * authenticated Connection RPC channel used by the browser face to request a
 * native OS window shake on DSH Desktop (Windows). All user-visible timing,
 * popup and character behavior lives in the browser half (`./client`).
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'

export const name = 'task-complete-reminder-v2'

export const Config = z.object({
  /** Show the completion reminder. */
  enabled: z.boolean().default(true).volatile(),
  /** Reminder mode: `music` only, `whip` only, or `both` (music then whip if left open). */
  mode: z.string().default('both').volatile(),
  /** Built-in track id (`aurora`, `starlight`, `victory`) or `custom`; a local build may also add `dengdengdeng`. */
  music: z.string().default('aurora').volatile(),
  /** Direct http(s) or data URL used when `music` is `custom`. */
  customMusicUrl: z.string().default('').volatile(),
  /** Playback volume between 0 and 1. */
  volume: z.number().min(0).max(1).default(0.8).volatile(),
})

const RPC_CHANNEL = '/task-reminder-v2'
const WIN_SHAKE_SCRIPT = fileURLToPath(new URL('../assets/win/shake-window.ps1', import.meta.url))
const activeShakes = new Set()

function boundedInteger(value, fallback, min, max) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, Math.round(parsed)))
}

function runNativeWindowShake(processId, options) {
  if (process.platform !== 'win32') {
    return Promise.resolve({ native: false, reason: 'unsupported-platform' })
  }
  return new Promise((resolve) => {
    let child
    try {
      child = spawn('powershell.exe', [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy', 'Bypass',
        '-File', WIN_SHAKE_SCRIPT,
        '-ProcessId', String(processId),
        '-DurationMs', String(options.durationMs),
        '-Amplitude', String(options.amplitude),
        '-Cycles', String(options.cycles),
      ], { windowsHide: true, stdio: 'ignore' })
    } catch {
      resolve({ native: false, reason: 'spawn-failed' })
      return
    }
    activeShakes.add(child)
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      activeShakes.delete(child)
      resolve(result)
    }
    child.once('error', () => finish({ native: false, reason: 'spawn-failed' }))
    child.once('exit', (code) => {
      if (code === 0) {
        finish({ native: true, pid: processId, durationMs: options.durationMs, amplitude: options.amplitude, cycles: options.cycles })
      } else if (code === 2) {
        finish({ native: false, reason: 'no-window' })
      } else {
        finish({ native: false, reason: 'shake-failed' })
      }
    })
  })
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  ctx.effect(() => () => {
    for (const child of activeShakes) {
      try { child.kill() } catch {}
    }
    activeShakes.clear()
  }, 'task-reminder-v2: native shake processes')

  ctx.inject(['connection', 'webServer'], (inner) => {
    inner.connection.rpc.handle(RPC_CHANNEL, async (endpoint, payload) => {
      if (endpoint !== 'shake') {
        return {
          ok: false,
          error: {
            code: 'task-reminder-v2/unknown-endpoint',
            message: `Unknown endpoint: ${String(endpoint)}`,
            details: {},
          },
        }
      }
      const input = payload && typeof payload === 'object' ? payload : {}
      const options = {
        durationMs: boundedInteger(input.durationMs, 500, 100, 2000),
        amplitude: boundedInteger(input.amplitude, 8, 1, 32),
        cycles: boundedInteger(input.cycles, 3, 1, 6),
      }
      const result = await runNativeWindowShake(process.pid, options)
      return { ok: true, value: result }
    })
  })
}
