# Task Complete Reminder v2 (Get Back to Work)

**Publisher: mike wen**

This is the independent **v2 strict edition** of the plugin. After a task finishes you can choose one of three reminder modes: **Music only**, **Whip only**, or **Both**. In Both mode, a completion popup plays changeable reminder music; if you leave the popup open until the music ends, it disappears automatically, an original chibi tiger supervisor appears in the bottom-right corner cracking a whip, the line **赶紧干活** pops up, and the DSH window shakes.

## Two versions

| Version | Package | Behaviour |
|---|---|---|
| Original | `dsh-plugin-task-complete-reminder` | Task complete -> popup + configurable music -> close manually |
| v2 (this package) | `dsh-plugin-task-complete-reminder-v2` | Adds auto-close after music ends, corner whip character, whip sound, the 赶紧干活 shout, native window shake, and a 10-second failure fallback |

The two versions are independent packages that can be published and installed separately. **Do not enable both in the same profile**, or every completed task will produce two reminder flows.

![Task complete popup](docs/screenshots/reminder-popup.png)

![Corner character waving a whip](docs/screenshots/v2-whip-corner.png)

![Get back to work](docs/screenshots/v2-shout.png)

![Reminder settings: three reminder modes](docs/screenshots/music-settings.png)

## Three reminder modes

Click **Reminder settings** in the popup, or set `mode` in the profile configuration:

| Mode | Name | Behaviour |
|---|---|---|
| `music` | Music only | Task complete -> popup + play the selected music -> popup stays open for manual close; no character, no whip sound, no window shake |
| `whip` | Whip only | No music popup and no reminder music; task complete goes straight to the corner character, two whip sounds, 赶紧干活 and window shake |
| `both` | Both (default) | Popup + music first; if still open when music ends, the popup closes and the whip, shout and shake sequence runs; a 10-second fallback triggers when music cannot start |

Whip-only mode has no popup, so while its animation runs a small **⚙ Reminder settings** pill appears at the bottom-left; click it to switch back to the other modes.

## Flow in Both mode

1. In `mode: both`, a top-level DSH session goes from running to stopped -> show a Task complete popup and play the reminder music (subagent completions are ignored).
2. When the music ends:
   - If the popup was already closed: stop here; no strict effects run.
   - If the popup is still open: it fades out in 0.25 seconds.
3. An original chibi tiger supervisor appears in the bottom-right corner and waves a whip for 2 seconds:
   - two original whip whoosh/crack sound effects play;
   - the Host is asked to shake the real DSH window (default about 500 ms, 3 cycles, +/-8 px).
4. After the whipping ends, the character switches to a shouting face and the big line **赶紧干活** appears for 3 seconds.
5. The overlay then fades out and closes automatically.
6. Clicking anywhere in the window or pressing `Esc` during any strict stage stops everything immediately.

If music cannot start (autoplay blocked, load error, or bad URL) and the popup stays open for **10 seconds**, the strict sequence still starts as a fallback.

## Music

- The public package embeds three original melodies: Aurora Chime, Starlight Lullaby and Bright Fanfare, all synthesized from scratch by `tools/generate_music.py`.
- **Reminder settings** supports the three reminder modes, built-in tracks, a local MP3 / WAV / OGG / M4A file, a direct audio URL, preview, and volume. Choices persist.
- Author's note: the author's local checkout also contains `assets/music/dengdengdeng.mp3` from *Pleasant Goat and Big Big Wolf*. Its rights belong to the original rights holders, it is not covered by the MIT License, and it is ignored by `.gitignore`; it is **not part of the public GitHub repository, npm tarball or marketplace package**. It is only embedded when a local checkout has that file and runs a normal local build. The public package defaults to the original Aurora Chime.

## Window shake

### Windows DSH Desktop: real native window shake

On DSH Desktop, the v2 Host face registers an authenticated Connection RPC channel `/task-reminder-v2` with a single `shake` endpoint. When whipping begins, the browser face calls it and the Host uses the bundled `assets/win/shake-window.ps1`:

- starts from the DSH Host process and accepts only a visible main window owned by its **direct parent** (`DeepSeek Harness.exe` Electron main process);
- calls Win32 `SetWindowPos` in a timed horizontal shake sequence and restores the exact original position;
- if the window is maximized, restores it temporarily and maximizes it again after shaking;
- clamps all numeric arguments on the Host and uses a fixed script path with no user-controlled command text.

So on Windows DSH Desktop this is a real operating-system window movement, not just an in-page animation.

### Automatic fallback elsewhere

On DSH Web, non-Windows systems, or when the Host cannot find the native window, the client falls back to a CSS shake of the whole page for about 0.5 seconds.

## Install

Requires DSH `>= 0.3.0-rc.5 < 0.4.0`.

### DSH Desktop

Open **Plugins -> Add plugin**, enter `ccwsq/dsh-plugin-task-complete-reminder-v2` or `https://github.com/ccwsq/dsh-plugin-task-complete-reminder-v2`, confirm, and enable it. Disable the original version first.

### Command line

```sh
dsh plugin --profile web add github:ccwsq/dsh-plugin-task-complete-reminder-v2
```

Local checkout:

```sh
dsh plugin --profile web add /absolute/path/to/dsh-plugin-task-complete-reminder-v2
```

## Optional configuration

Set defaults in the profile `cordis.patch.yml`:

```yaml
- id: task-complete-reminder-v2
  name: dsh-plugin-task-complete-reminder-v2
  config:
    enabled: true
    mode: both              # music | whip | both
    music: aurora            # aurora | starlight | victory | custom
    customMusicUrl: ''       # http(s) or data URL when music is custom
    volume: 0.8              # 0 to 1
```

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Enable the completion reminder. `false` silences the whole plugin. |
| `mode` | `both` | Reminder mode: `music` (music only), `whip` (whip only), or `both`. |
| `music` | `aurora` | Built-in track: `aurora`, `starlight`, `victory`, or `custom`; a direct audio URL is also accepted. A local build may optionally include `dengdengdeng`. |
| `customMusicUrl` | `''` | Direct audio URL used when `music` is `custom`. |
| `volume` | `0.8` | Default volume in `0`-`1`; the whip sound uses the same volume. |

Choices saved in the popup override the configured defaults. **Reset to defaults** clears the local choice and follows plugin configuration again.

## Development and verification

```sh
npm install
npm run build                        # normal local build; embeds optional local track when present
EXCLUDE_LOCAL_BGM=1 npm run build    # public release build: only the three original melodies
npm test                             # manifest, Host schema, inline assets and helper files
node tools/browser-e2e.mjs --screenshots   # 16 real-browser scenarios + refresh screenshots
```

Regenerate original assets (requires Python + numpy and ffmpeg):

```sh
python tools/generate_music.py .cache/music-wav
python tools/generate_whip_sfx.py .cache/sfx-wav
ffmpeg -i .cache/music-wav/aurora.wav -codec:a libmp3lame -b:a 96k assets/music/aurora.mp3
ffmpeg -i .cache/sfx-wav/whip-crack.wav -codec:a libmp3lame -b:a 128k assets/sfx/whip-crack.mp3
```

The original character is `assets/character.svg`, drawn for this project; the whip sound is synthesized by `tools/generate_whip_sfx.py`.

## Data and privacy

- Preferences live in `localStorage` under `dsh-plugin-task-complete-reminder-v2:preferences:v1`.
- Local audio files live in IndexedDB database `dsh-plugin-task-complete-reminder-v2` (object store `assets`, key `custom-audio`).
- Window shaking uses an authenticated loopback RPC channel to the DSH Host; no data is sent off the machine.
- The plugin collects no telemetry and makes no network requests of its own. Only an audio URL you explicitly enter is requested by the browser.

## Known limitations

- Real native window movement is supported on Windows DSH Desktop only; DSH Web and other systems automatically fall back to shaking the page content.
- If the DSH desktop window is maximized, the native shake briefly restores it and maximizes it again afterwards.
- Reminders only run while the DSH page / desktop window is running; a fully exited DSH cannot trigger anything.
- Cancelled or failed turns also transition from running to stopped and currently enter the same reminder flow.
- Verified with DSH Desktop / DSH Web `0.3.0-rc.5` on Windows (Chromium/Electron).

## License

The code, original character SVG, whip sound effect and three original melodies (Aurora Chime, Starlight Lullaby, Bright Fanfare) are original work released under the MIT License. The optional local `dengdengdeng.mp3` is outside the repository and outside this license. Publisher: **mike wen**.
