A reminder to pause after a task, and a corner supervisor who makes sure you get back to work if you leave the popup open.

## Three reminder modes

Choose from **Reminder settings** in the popup:

- **Music only**: popup plays music; no character, no shake, close it manually.
- **Whip only**: no reminder music; task complete goes straight to the corner whip, sound, 赶紧干活 and window shake. A small **⚙ Reminder settings** pill at the bottom-left switches back to another mode.
- **Both** (default): popup + music first; if still open when music ends, the whip, shout and shake sequence follows automatically.

## What it does

1. When a top-level DSH session stops running, a Task complete popup appears and plays the reminder music.
2. If the popup is still open when the music ends, the popup disappears automatically.
3. An original chibi tiger supervisor appears in the bottom-right corner, waving a whip for 2 seconds with two original whip sound effects.
4. The DSH window shakes at the same time: this is a real native window shake on Windows DSH Desktop, with a page-content shake fallback elsewhere.
5. After the whipping ends, the big line 赶紧干活 appears for 3 seconds, then everything fades out automatically.
6. Click anywhere or press Esc during the sequence to stop it immediately.

If music cannot start (autoplay blocked or load failure) and the popup stays open for 10 seconds, the same strict sequence triggers as a fallback.

![Task complete popup](screenshots/reminder-popup.png)

![Whip character](screenshots/v2-whip-corner.png)

![Get back to work](screenshots/v2-shout.png)

## Reminder settings

Click **Reminder settings** in the reminder popup to choose a reminder mode and one of the original built-in melodies (Aurora Chime, Starlight Lullaby, Bright Fanfare), pick a local audio file, or paste a direct `http://` / `https://` audio URL. Volume and preview are available too. Local choices stay on this computer.

![Change reminder music](screenshots/music-settings.png)

## Optional configuration

```yaml
- id: task-complete-reminder-v2
  name: dsh-plugin-task-complete-reminder-v2
  config:
    enabled: true
    music: aurora            # aurora | starlight | victory | custom
    customMusicUrl: ''
    volume: 0.8
```

## Notes

- This is the independent v2 package; do not enable it together with the original `dsh-plugin-task-complete-reminder`.
- Native window shaking is available on Windows DSH Desktop only; other environments use the page-shake fallback.
- Original character, whip sound and three melodies are MIT licensed. Publisher: **mike wen**.
