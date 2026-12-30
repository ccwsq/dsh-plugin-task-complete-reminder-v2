# 任务完成提醒 v2（赶紧干活）

**发布人 / Publisher: mike wen**

这是独立于原版的 **v2 督促版** 插件。任务完成后可以选择三种提醒方式：**只播放音乐**、**只有挥鞭子**、或 **两者都有**。两者都有时，先弹出提醒并播放可更换的音乐；如果音乐播完时还没关掉弹窗，弹窗自动消失，右下角出现原创 Q 版老虎监工挥舞鞭子，随后弹出「赶紧干活」，同时震动 DSH 窗口。

## 两个版本

| 版本 | 包名 | 特点 |
|---|---|---|
| 原版 | `dsh-plugin-task-complete-reminder` | 任务完成 → 弹窗 + 可更换音乐 → 手动关闭 |
| v2（本包） | `dsh-plugin-task-complete-reminder-v2` | 在原版基础上增加：音乐结束自动关窗、角落角色挥鞭、鞭子音效、「赶紧干活」文字、窗口震动、10 秒播放失败兜底 |

两个版本是两个独立插件包，可以分别发布和安装；**不要在同一 profile 里同时启用两个**，否则每次任务完成会出现两套提醒。

![任务完成提醒](docs/screenshots/reminder-popup.png)

![角落角色挥舞鞭子](docs/screenshots/v2-whip-corner.png)

![赶紧干活](docs/screenshots/v2-shout.png)

![提醒设置：三种提醒方式](docs/screenshots/music-settings.png)

## 三种提醒方式

在提醒弹窗点「提醒设置」，或直接在 profile 配置里设置 `mode`：

| 模式值 | 名称 | 行为 |
|---|---|---|
| `music` | 只播放音乐 | 任务完成 → 弹窗 + 播放当前音乐 → 保持弹窗等待手动关闭；不出现角色、不播放鞭子音效、不震动窗口 |
| `whip` | 只有挥鞭子 | 不显示音乐弹窗、不播放提醒音乐；任务完成直接出现角落角色挥鞭、两次鞭子音效、「赶紧干活」和窗口震动 |
| `both` | 两者都有（默认） | 任务完成先弹窗播放音乐；音乐结束仍未关闭时自动关窗并进入挥鞭、文字和震动流程；音乐无法播放时 10 秒后兜底触发 |

只有挥鞭子模式没有弹窗入口，因此该模式播放动画时左下角会出现一个小的 **⚙ 提醒设置** 按钮，点击即可切换回另外两种模式。

## 两者都有时的流程

1. `mode: both` 下，顶层 DSH 会话从运行中变为结束 → 弹出「任务已完成」提醒并播放音乐（子代理结束不会触发）。
2. 音乐播放结束：
   - 如果弹窗已经被关闭：流程结束，不触发后续任何效果。
   - 如果弹窗仍然开着：弹窗在 0.25 秒内淡出消失。
3. 右下角出现原创 Q 版老虎监工，在 2 秒内挥舞鞭子：
   - 播放两次原创鞭子破空 / 抽击音效；
   - 同时请求宿主震动 DSH 窗口（默认持续 0.5 秒、约 3 次、幅度 ±8px）。
4. 挥舞结束后，角色换成张嘴喊话表情，弹出大字 **「赶紧干活」**，停留 3 秒。
5. 文字停留结束后整体淡出并自动消失。
6. 以上过程中只要点击窗口任意位置或按 `Esc`，所有效果立即停止并关闭。

如果音乐因为自动播放拦截、加载失败或地址错误而没有开始播放：弹窗停留超过 **10 秒** 仍未关闭时，也会自动进入挥鞭督促流程（选项 2 兜底）。

## 音乐

- 公开包内置三首原创旋律：极光晨钟、星河小夜曲、轻快凯旋，均由 `tools/generate_music.py` 从零合成。
- 在提醒设置里可以切换提醒方式、内置曲目、本地 MP3 / WAV / OGG / M4A 文件或音频直链；音量和选择会持久保存。
- 说明：作者本机仓库还放了一个仅本地使用的第四首音频 `assets/music/dengdengdeng.mp3`（来自《喜羊羊与灰太狼》，版权归原权利人，不在 MIT 许可内）。它被 `.gitignore` 排除，**不会进入 GitHub 仓库、公开压缩包或插件市场**；只有本机存在该文件并执行普通本地构建时，才会额外内联为第四首内置曲目。公开包默认曲目为原创的「极光晨钟」。

## 窗口震动说明

### Windows DSH Desktop：真实原生窗口震动

DSH Desktop 运行时，v2 的 Host 半边注册了一个需要登录态鉴权的 Connection RPC 通道 `/task-reminder-v2`，只提供 `shake` 一个端点。浏览器半边在挥鞭开始时调用该端点，Host 半边使用随包附带的 `assets/win/shake-window.ps1`：

- 从 DSH Host 进程的**直接父进程**定位 Electron 主窗口，只接受 `DeepSeek Harness.exe` 的可见主窗口；
- 通过 Win32 `SetWindowPos` 按时间序列横向移动真实窗口位置，最后精确还原；
- 若窗口处于最大化状态，会先恢复、震动、再最大化；
- 所有参数在 Host 端被限制在安全范围内，脚本路径固定，不拼接用户输入的命令。

因此 Windows DSH Desktop 上是**真正的操作系统窗口抖动**，不只是页面内容动画。

### 其他环境自动兜底

在 DSH Web、非 Windows 系统、或 Host 找不到原生窗口时，客户端会自动退化为整页内容的 CSS 震动（同样约 0.5 秒），确保提醒仍然有效。

## 安装

需要 DSH `>= 0.3.0-rc.5 < 0.4.0`。

### DSH Desktop

在侧栏打开 **插件 → 添加插件**，填写 `ccwsq/dsh-plugin-task-complete-reminder-v2` 或 `https://github.com/ccwsq/dsh-plugin-task-complete-reminder-v2`，确认安装并启用。建议先停用原版插件。

### 命令行

```sh
dsh plugin --profile web add github:ccwsq/dsh-plugin-task-complete-reminder-v2
```

本地开发目录：

```sh
dsh plugin --profile web add /absolute/path/to/dsh-plugin-task-complete-reminder-v2
```

## 可选配置

在 profile 的 `cordis.patch.yml` 中可以修改默认值：

```yaml
- id: task-complete-reminder-v2
  name: dsh-plugin-task-complete-reminder-v2
  config:
    enabled: true
    mode: both              # music（只播放音乐）| whip（只有挥鞭子）| both（两者都有）
    music: aurora            # aurora | starlight | victory | custom
    customMusicUrl: ''       # music: custom 时使用的 http(s) 或 data 音频地址
    volume: 0.8              # 0 到 1
```

| 字段 | 默认值 | 说明 |
|---|---|---|
| `enabled` | `true` | 是否启用任务完成提醒。设为 `false` 时整个插件静默。 |
| `mode` | `both` | 提醒方式：`music`（只播放音乐）、`whip`（只有挥鞭子）、`both`（两者都有）。 |
| `music` | `aurora` | 默认曲目：`aurora`、`starlight`、`victory` 或 `custom`；也可直接填写音频直链。若本地构建包含可选的 `dengdengdeng` 曲目，也可以填它。 |
| `customMusicUrl` | `''` | `music` 为 `custom` 时使用的音频直链。 |
| `volume` | `0.8` | 默认音量，范围 `0–1`；挥鞭音效也使用该音量。 |

弹窗设置里保存的个人选择优先于配置默认值；点「恢复默认」会清除个人选择并重新跟随插件配置。

## 开发与验证

```sh
npm install
npm run build                  # 普通构建：存在本地可选曲目时会一并内联
EXCLUDE_LOCAL_BGM=1 npm run build   # 公开发行构建：只内联三首原创曲目
npm test                       # 清单、Host schema、资源内联与安全辅助文件检查
node tools/browser-e2e.mjs --screenshots   # 16 个真实浏览器场景 + 刷新截图
```

重新生成内置资源（需要 Python + numpy 和 ffmpeg）：

```sh
python tools/generate_music.py .cache/music-wav
python tools/generate_whip_sfx.py .cache/sfx-wav
ffmpeg -i .cache/music-wav/aurora.wav -codec:a libmp3lame -b:a 96k assets/music/aurora.mp3
ffmpeg -i .cache/sfx-wav/whip-crack.wav -codec:a libmp3lame -b:a 128k assets/sfx/whip-crack.mp3
```

原版角色素材为 `assets/character.svg`，由本项目原创绘制；鞭子音效由 `tools/generate_whip_sfx.py` 原创合成。

## 数据与隐私

- 个人偏好保存在 `localStorage`：`dsh-plugin-task-complete-reminder-v2:preferences:v1`。
- 本地音频保存在 IndexedDB：`dsh-plugin-task-complete-reminder-v2`（对象仓库 `assets`，键 `custom-audio`）。
- 窗口震动通过本机回环连接上的已鉴权 RPC 通道完成，不经过外网，也不发送任何数据到远程服务器。
- 插件自身不埋点、不联网；只有用户主动填写的音频直链会由浏览器请求。

## 已知限制

- 真正移动原生窗口只在 Windows DSH Desktop 上可用；DSH Web、macOS/Linux 等环境会自动退化为页面内容震动。
- 如果 DSH 桌面窗口处于最大化，原生震动时会短暂恢复窗口大小并在震动后重新最大化。
- 提醒只在 DSH 页面 / 桌面窗口运行期间有效；DSH 完全退出后无法触发。
- 任务被取消或失败时也会从运行中变为结束，目前同样会显示提醒并进入督促流程。
- 已验证环境：DSH Desktop / DSH Web `0.3.0-rc.5`（Windows，Chromium/Electron）。

## 许可

代码、原创角色 SVG、鞭子音效及三首原创旋律（极光晨钟、星河小夜曲、轻快凯旋）均为原创，采用 MIT License 发布。可选的本地 `dengdengdeng.mp3` 不在仓库与许可范围内。发布人：**mike wen**。
