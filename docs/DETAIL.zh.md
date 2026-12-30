任务完成后，先提醒你休息一下；如果音乐播完还不关窗，就轮到角落里的老虎监工催你干活。

## 三种提醒方式

在弹窗点「提醒设置」即可选择：

- **只播放音乐**：弹窗播放音乐，不出现角色、不震动窗口，手动关闭弹窗。
- **只有挥鞭子**：不播放提醒音乐，任务完成直接出现角落角色挥鞭、鞭子音效、「赶紧干活」和窗口震动；动画期间左下角的「⚙ 提醒设置」可切回其他模式。
- **两者都有**（默认）：先弹窗播放音乐；音乐结束仍未关闭时，自动进入挥鞭、文字和震动流程。

## 它会做什么

1. 顶层 DSH 会话从运行中变为结束，弹出「任务已完成」提醒并播放提醒音乐。
2. 如果音乐播完时弹窗仍未关闭：弹窗自动消失。
3. 右下角出现原创 Q 版老虎监工，挥舞鞭子 2 秒，并播放两次原创鞭子音效。
4. 同时震动 DSH 窗口：Windows DSH Desktop 上是真实的原生窗口抖动；其他环境自动退化为页面内容震动。
5. 挥鞭结束后弹出大字「赶紧干活」，停留 3 秒后整体自动消失。
6. 中途点击任意位置或按 Esc 可立即关闭全部效果。

如果音乐被浏览器拦截或无法播放，弹窗停留超过 10 秒仍未关闭时，也会触发这套督促流程。

![任务完成提醒](screenshots/reminder-popup.png)

![挥鞭角色](screenshots/v2-whip-corner.png)

![赶紧干活](screenshots/v2-shout.png)

## 提醒设置

在提醒弹窗点「提醒设置」：可以选择提醒方式、内置原创旋律（极光晨钟、星河小夜曲、轻快凯旋），或选择本地音频文件，或粘贴 `http://` / `https://` 音频直链，还能调整音量和试听。选择和本地文件只保存在本机，下次生效。

![更换提醒音乐](screenshots/music-settings.png)

## 可选配置

```yaml
- id: task-complete-reminder-v2
  name: dsh-plugin-task-complete-reminder-v2
  config:
    enabled: true
    music: aurora            # aurora | starlight | victory | custom
    customMusicUrl: ''
    volume: 0.8
```

## 说明

- 本包是独立的 v2 版本，请勿与原版 `dsh-plugin-task-complete-reminder` 同时启用。
- 原生窗口震动只在 Windows DSH Desktop 生效；DSH Web、macOS/Linux 等自动使用页面震动兜底。
- 原创角色、鞭子音效与三首旋律采用 MIT License；发布人：**mike wen**。
