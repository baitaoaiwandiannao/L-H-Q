# 生日祝福页面 · 说明

## 时间线（点击「▶ 点击开始」之后）

| 时间 | 发生什么 |
|---|---|
| 0s | 播放 `music/happy.mp3`，音量 1.0 |
| 18s | `happy.mp3` 淡出 0.8s 后停止（该曲实际 32.6s，按需求只取前 18s）<br>→ 三张图片开始像雪花飘落<br>→ `music/silly-funk.mp3` 循环播放（音量 0.85） |
| 48s | 三个火柴小人登场开打，之后一直循环，不结束 |

## 为什么要「点击开始」

浏览器禁止在没有用户交互的情况下自动播放有声媒体。页面加载后会显示
「▶ 点击开始」按钮，点一下才会走完整条时间线。右下角有静音开关。

## 文件结构

```
lhq/
├─ 生日祝福.html      页面结构 + 舞台缩放脚本
├─ first.png / second.png / third.png   雪花和火柴人的头
├─ css/
│  ├─ snow.css        雪花图片层样式
│  └─ scene.css       开始按钮 / 静音按钮 / 战斗画布样式
├─ js/
│  ├─ snow.js         雪花飘落（不再自己抢跑，由 audio.js 调用 start）
│  ├─ audio.js        音频时间线：happy → 飘落 + funk 循环 → 30s 后开打
│  └─ fight.js        火柴人战斗：状态机 + 火花 + 冲击波 + 震屏
└─ music/
   ├─ happy.mp3       开场音乐（18s）
   └─ silly-funk.mp3  背景循环音乐（约 40 分钟，loop 播放）
```

## 可调参数

### `js/audio.js` 顶部 CONFIG
- `happySeconds: 18` —— happy.mp3 播放时长，改这个就能调整飘落开始时间
- `fadeOut: 0.8` —— 停止前的淡出秒数
- `funkVolume: 0.85` —— 循环音乐音量
- `fightDelay: 30` —— 雪花开始后多少秒火柴人登场

### `js/snow.js` 顶部 CONFIG
- `maxFlakes` —— 同屏雪花片数（默认 18）
- `minSize` / `maxSize` —— 图片尺寸（34–110px）
- `minSpeed` / `maxSpeed` —— 下落速度（42–135 px/s）
- `spawnBase` —— 生成间隔（430ms ±45%）

### `js/fight.js`
- `layout()` —— 地面位置、三人间距、整体缩放（已区分横屏 / 竖屏）
- `Fighter.prototype.pickAction()` —— 出拳 / 踢腿 / 跳跃 / 挑衅的概率分配
- `spawnImpact()` —— 打击火花和冲击波的数量与力度

## 实现要点

**舞台缩放**：页面内容按固定逻辑尺寸排版，再由 `fitStage()` 用 `offsetWidth`
等不受 transform 影响的值量出蛋糕 + 祝福字 + 副标题的并集，整体等比缩放并
居中。所以任何浏览器长宽下黄色文字都完整可见。

**竖排文字**：`.blessing span` 必须是 `inline`。设成 `block` 会让 `vertical-rl`
容器变成「从右往左横排」，既读反顺序又容易超出宽度被裁。

**战斗回位力**：出拳和起跳会让火柴人往前挪，`update()` 里有向 `baseX` 的
回位拉力，否则三个人会越挤越近最后叠在一起。

**逼近状态**：三人初始间距大于攻击判定距离，所以 `pickAction()` 会先进入
`approach` 状态冲过去，够得着才出拳，避免空挥。

## 已知限制

- 战斗画面的 60fps 动画在后台标签页会被浏览器节流，切回来会追帧但不跳变。
- `silly-funk.mp3` 约 96MB，首次加载需要一点时间；文件是本地路径，不涉及网络。
- 已适配 280–1920px 宽度和横竖屏；真机 Safari 的地址栏收放由 `visualViewport`
  监听处理，未在真机实测。
