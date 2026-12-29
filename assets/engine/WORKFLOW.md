# 三维发布工程 · 使用与接口

本工程可独立移动。默认是无品牌测试台。引擎目录没有页面结构、CSS、素材、主题、镜头数或必选交互。按需引入模块即可。现有工程也可以只取部分文件。

## 从一张白纸开始

在新建工程根目录执行。建议 Node.js 22.12 以上、Python 3.10 以上和 pnpm。首次安装需要可用的软件源或相符的本机缓存。版本锁包含 Three.js、esbuild、Playwright Core、sharp 和 glTF Validator。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run dev
```

预览默认选择空闲端口，终端打印本机链接。修改后刷新浏览器即可。用 `node tools/run.mjs dev --port 5050` 固定端口，`preview` 固定当前构建。服务器只监听本机。停止进程即可结束预览。

- 新品重写 `piece/`。页面、字体、镜头、材质、交互和结果都在这一层。同步替换 `project.json` 的标题和可选检查设置。无需沿用测试件的界面、铰链或镜头。自由采用外部渲染、编舞、物理与音频系统。
- 使用内置打包器时，入口为 `piece/index.html`、`piece/main.js` 和 `piece/style.css`。HTML 在样式加载处保留一次 `<!--p3d:styles-->`，在应用挂载点之后保留一次 `<!--p3d:app-->`。可用 `{{title}}` 插入自动转义的标题，用 `{{asset:图像.webp}}` 引用 piece 内相对路径，或在 JS 用 `import url from './图像.webp'`，在 CSS 使用相对 `url()`。GLB 用自包含资源，WebGL 贴图按需内嵌或独立加载。不要把需保密的文件放在可打包目录。
- `verify/` 是本地验收，不进入成品网站。用本期的目标、实际选择器、测量来源和预期结果替换测试件。请把原始参照、测量用照片、私有文件及未授权素材放在工程之外或顶层 `private/`。
- 仅构建不需要浏览器。验收与拍摄默认使用本机 Google Chrome。可传 `--browser chromium`、`--browser webkit` 或 `--browser firefox`，需另有与 Playwright 匹配的程序。缺少时只安装所需内核，例如 `pnpm exec playwright-core install webkit`。可设置 `PLAYWRIGHT_BROWSERS_PATH` 指向已有缓存，或 `P3D_BROWSER_PATH` 指向对应的单个可执行文件。WebKit 浏览器仿真不能替代真机 Safari。

## 自选运行时模块

| 模块 | 能力与边界 |
|---|---|
| `engine/surface.js` | `surface({canvas,draw,resize,status,restore})` 管尺寸、像素预算、后台停绘及 WebGL 上下文恢复。状态变化后调用 `request()`，仅当 `draw(view)` 返回 true 才持续绘制。同步 `paint()` 用于定帧。组件退出调用 `destroy()`。 |
| `engine/score.js` | 纯函数 `score(总秒数, [{at,id,frame}])` 的 `.at(t,view)` 可随机访问。每段收到时间 t、局部秒数 local、线性 u、平滑 e 和传入的视图。边界归下一段，末帧取末段。可用任意数据结构返回姿态。也可直接自编函数。 |
| `engine/handoff.js` | 视频解码完成后 `handoff(video).take()` 暂停并保存时间、速率和意图。保留同一实例，按时间求姿态。退出时 await 其 `release()`，若 requiresPlay 为真提供手动播放。换片先 cancel。实时片段用 score.js 中的 transport。 |
| `engine/pointer.js` | `gesture(node,{start,move,end,cancel})` 使用局部 CSS 坐标、归一化射线坐标和捕获。start 返回 false 放弃手势。保存起始快照，在 cancel 还原。返回函数用于卸载。页面自行设 touch-action 和键盘路径。 |
| `engine/form.js` | Three 适配。assembly 提供部件表、joint 转轴、bind 和 hit。turned 按半径与 z 车削，box 受圆角半径约束。fit 根据视角和刚性包围盒初步构图，变形与极限姿态另外复核。 |
| `engine/light.js` | 可选 rendererFor、resizeRenderer 与 cards 反射板。使用方设计灯光。无 WebGL2 时返回 null。重建后重算环境、缓存和渲染目标，避免在新上下文删除旧 GPU 对象。disposeTree 只清理独占资源。 |
| `engine/batch.js` | `batchRigid(group)` 为静态、不透明、单材质的常规 Mesh 生成合批副本，保留最近部件 ID 边界。正尺度无骨骼。只处理可见几何，内部层级和局部活动轴会被展平。分别烘焙各个可动子树。与原件共用材质，销毁结果时用其 dispose。 |
| `engine/measure.js` | compare 对照参考值和容差。无三维依赖。示例见下。 |

`view` 中的 width 和 height 为 CSS 尺寸，dpr 为实际采样倍率，aspect 为宽高比，tall 随画布变化，reduced 提示减少动态效果。实时 dt 为秒，恢复时不追赶长时间后台间隔。定帧拍摄按绝对 t 求值，避免积分漂移。持续动画自行处理 reduced。实现细节可核对 [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)、[WebGL 恢复事件](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextrestored_event) 和 [GLTFExporter](https://threejs.org/docs/pages/GLTFExporter.html)。只取核心时，form、light、batch 需要 `three@0.180.0` 及其内置 addons。

## 把本期接给拍摄和校准

只在需要此功能时接入。CLI 会在独立浏览器环境开启 isStudio()。正常访客没有全局导出控制器。运行时可以完全采用自己的渲染器。比如在 piece/main.js 中把 `take`、`drawPose`、`canvas` 和 `makeNeutral` 换成创作代码。

```js
import { connectStudio } from '../engine/surface.js'
connectStudio({
  seconds: take.seconds,
  cuts: take.cuts,
  ready: resourcesLoaded,
  frame(t, view) {
    drawPose(take.at(t, view))
    return canvas
  },
  poster(view) {
    drawCover(view)
    return canvas
  },
  model() {
    return { object: makeNeutral(), toMetres: 0.001 }
  }
})
```

- 只实现需要的方法。`ready` 是可选资源 Promise。`frame` 允许 async，收到输出像素 width、height、tall、aspect、fps 和帧号 i。直接返回足尺寸 canvas 或 PNG data URL，WebGL 需同步读回，背景透明时自行指定合成底色。要捕获整个网页则返回 undefined，等 DOM、字体和资源准备好。此模式禁用自动 RAF，自行调用 stage.paint()。每一帧从绝对时间还原，随机数用稳定种子。横竖版可各自创作。
- `poster` 使用相同模型输出完整透明画布。确认输出后把所需文件复制到 piece 并在网页引用，重新构建检查。已有作品不会被自动覆盖。
- `model` 返回独立、可导出的 Three Object3D，单位乘 toMetres 后为米，动画按需传 animations。按装配中性姿势返回，去掉展示旋转与场景道具。自定义着色器、骨骼、运行时模拟和特殊材质需自行烘焙或提供专用导出器，独立检查与实时版差异。
- `node tools/run.mjs model --size 900` 输出 GLB、再导入后的六视图、验证报告和毫米尺寸。正面为 +Z，顶部为 +Y。加 `--references /本地比图目录` 自动并排放置同名 front、back、left、right、top、angle 的 png、jpg、jpeg 或 webp。校准对照留在 out 中。
- `verify/measurements.json` 是可选数组。规则示例 `{"label":"亮屏占外框宽度","part":["lit","x"],"over":["trim","x"],"expected":0.86,"tolerance":0.01,"source":"示例，须替换"}`。删掉 over 即检查毫米。轴可为 x、y、z，$all 代表整体。对象需有 userData.partId。检查中性姿态下轴对齐包围盒，容差为绝对值。不要拿透视照片测出的像素冒充物理尺寸。无依据时删掉样例规则。

## 本期验收和交付

运行 `node tools/run.mjs help` 查看入口。用 `VERBOSE=1` 查看异常堆栈。下面是可选任务，分辨率与时长替换为本期要求。

```sh
pnpm run build
node tools/run.mjs check --browser chrome,webkit
node tools/run.mjs poster --width 1200 --height 1200
node tools/run.mjs stills --width 1920 --height 1080 --fps 30
node tools/run.mjs movie --width 1920 --height 1080 --fps 30
node tools/run.mjs record --width 390 --height 844 --dpr 2 --fps 30 --pointers
node tools/run.mjs pack --source
```

- `check` 验证桌面、触摸、窄屏减少动态、横屏、单文件、无 WebGL 和关闭脚本，另查刷新、旋转和资源失败。project.json 的 check.contextSelector 应指向使用 WebGL 的 canvas，支持的浏览器会做两次丢失与恢复。非 WebGL 页面删掉它。特意横向滚动可设置 check.horizontalScroll。脚本会拦截站外请求，支持自包含网页。需要联网服务时另行做获准的集成验证。
- 在 `verify/route.mjs` 导出 `async function verify(ctx)`。ctx 含 Playwright page、assert、snap、mobile、offline、view 等。使用实际输入，断言变化和恢复，按需 await snap('step')。ready、fallback、restored、rotated 为可选回调。不要把缺少专属路径的基础检查称为完整验收。自行检查截图中的材质、首屏、对照图与可操作性。
- `stills` 写分镜样帧和 samples.csv。用 `python3 tools/render_budget.py 样帧文件路径` 估算。`movie` 按绝对帧采集。分批用 `--from 0 --to 48` 左闭右开，最终不指定区间会按摘要跳过已校验帧，补缺帧并编码。重拍用 `--fresh`。画幅、成片、浏览器版本或帧率变动会隔离缓存。
- `record` 需要 route.mjs 导出 recordSeconds 和 `sequence(ctx)`，按时间返回 `[{at:0.5,run:async ({page})=>page.mouse.click(x,y)}]` 等真实动作。建议用控件的 boundingBox 推导坐标。虚拟时钟逐帧推进，避免依赖自动等待动画稳定的操作。可在 recorded(ctx) 中核对结果与 inputs。计时和音频时钟不同，实录不自动录系统声音，也不代表真机帧率。
- 视频编码需要 FFmpeg、FFprobe 和 libx264，可设环境变量 FFMPEG 与 FFPROBE。默认无声，`--audio 本地音轨.wav` 加入授权音轨，过短补静音。仅帧序列加 `--frames-only`。编码后解码核对尺寸、帧数、时长、H.264、BT.709 及可选 AAC。另抽看起止、中间、切点和音画同步。
- `dist/<网页摘要>/web/` 为网站，`offline.html` 可直接打开。大视频、流式或不宜内嵌的内容使用 `build/check/pack --web-only`。保留引擎及第三方许可声明。保持项目内相对资源链接，不要在传输后丢失媒体。打包器没有远程发布能力。
- `out/<网页摘要>/` 下分别保存 qa、model、posters、takes 与 packs。pack 重跑浏览器检查并校验 web.zip、单文件和 SHA256SUMS。只有显式加 --source 才另打源码，范围是工程清单、engine、piece、verify、test、tools 下支持的文件。核对 source-files.txt 并在干净目录复建。自定义目录、外部 DCC 源、音轨与模型、非标准扩展、图片授权和证明材料要另行整理。归档源码、上线网站和公开发布分开处理。
