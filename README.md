# ProductPage3D · 三维产品发布引擎

[English](README.en.md) · [下载离线示例](https://raw.githubusercontent.com/IdlePixelLab/product-page-3d/main/docs/product-page-3d-demos.zip) · [安装包](https://github.com/IdlePixelLab/product-page-3d/archive/refs/heads/main.zip) · [工程手册](assets/engine/WORKFLOW.md) · [MIT](LICENSE)

**让每一款产品，都拥有电影级的三维交互网页。**

在 Codex 里输入 `$product-page-3d` 和产品名，或在命令行直接使用随附的 Three.js 工具。模型、网页交互、镜头动画和 GLB 导出可以共用同一份几何与动作。

![两件原创样例的浏览器截图，左为 ORBE 50 可调光圈镜头，右为 PULSE 08 鼓机](docs/preview.jpg)

## 先动手玩

[下载两份离线网页](https://raw.githubusercontent.com/IdlePixelLab/product-page-3d/main/docs/product-page-3d-demos.zip)，完整解压后用 Chrome 或 Safari 打开 HTML。无需安装开发工具。实时三维需要 WebGL 2。

| 示例 | 第一个动作 | 观察结果 |
| --- | --- | --- |
| [ORBE 50 镜头](assets/examples/orbe/piece/main.js) | 拖动镜身改变光圈，进入「取景」点按花朵 | 十一枚叶片开合，焦点和虚化随设置变化 |
| [PULSE 08 鼓机](assets/examples/pulse/piece/main.js) | 调低音量，点亮节拍格，按播放键 | 24 枚键帽组成三轨节奏，可把一小节导出为 WAV |

## 在 Codex 里用

**安装一次。** 在要做产品页的项目根目录打开终端，运行下面的命令。也可以[下载 Skill](https://github.com/IdlePixelLab/product-page-3d/archive/refs/heads/main.zip)，把解压后的 `product-page-3d-main` 改名为 `product-page-3d`，将整个文件夹放入项目的 `.agents/skills/`。

```sh
git clone --depth 1 https://github.com/IdlePixelLab/product-page-3d.git .agents/skills/product-page-3d
```

**确认安装。** 应该能看到 `.agents/skills/product-page-3d/SKILL.md`。在这个项目里打开 Codex，输入 `$product-page-3d`。若没有出现，重启 Codex 并检查解压时是否多套了一层目录。可参考 [Codex 技能说明](https://developers.openai.com/codex/skills/)。

**从旧版升级。** 如果项目里已安装 Show3D，先将旧技能目录移到 `.agents/skills/` 之外备份，再按上面的步骤安装新版。已有的独立产品工程无需迁移。

**复制这句话开始。**

```text
$product-page-3d 为一盏折叠阅读灯做交互产品页。让我拖动灯臂，看光斑落到书页上。
在桌面和手机上验证拖动、松手和复位，交付离线网页与可编辑工程。
```

有现成网页时，可以指定要保留的内容和最希望改好的动作。

```text
$product-page-3d 继续完善当前相机页。保留首页构图，让机顶快门拨盘真的能转。
在试拍画面里用同一辆移动的车，对比 1/30 秒与 1/500 秒的效果。
```

只给型号也能开始。想提高模型精度，可以加上尺寸图、正侧背照片、已授权的 CAD 或 GLB。没有可靠尺寸时请标注估算范围。展示模型不代表装配精度。更多输入见[创作单](assets/brief.md)。

## 不用 Codex 也能运行

完整工程需要 Python 3.10+、Node.js 22.12+ 和 pnpm。安装 Skill 本身无需预装这些工具。浏览器验收默认使用本机 Chrome。离线示例无需构建。

在含有 `SKILL.md` 的目录打开终端，使用新的输出目录。以下相对路径适合单独克隆的仓库。如果通过 Codex 安装，请把输出路径换成工作区内、`.agents` 目录以外的新目录。

```sh
python3 scripts/new_project.py ../orbe-demo --example orbe
cd ../orbe-demo
pnpm install --frozen-lockfile
pnpm run dev
```

打开终端打印的地址，修改后刷新即可。按 Ctrl+C 停止服务。把第一行的 `orbe` 换成 `pulse` 并更换输出目录即可运行鼓机。创建器会拒绝覆盖已有目录。

### 做自己的产品

回到含有 `SKILL.md` 的目录，按需要选择一条命令。

```sh
python3 scripts/new_project.py ../my-lamp --title "阅读灯"
python3 scripts/new_project.py ../runtime --core-only
```

第一条生成能独立运行的工程。进入 `../my-lamp` 后执行上面的安装和预览命令。初始铰链用于检查环境，改标题不会自动建模。用 `piece/` 编写本期模型、页面和动作，用 `verify/` 记录尺寸依据与交互断言，同步更新 `project.json`。第二条只导出通用模块，适合已有项目。

### 验收和交付

在生成的工程目录运行。每个作品可以自己决定布局、材料、声音与交互。

| 需要什么 | 运行什么 |
| --- | --- |
| 运行时单元测试 | `pnpm test` |
| 可部署网站和单文件网页 | `pnpm run build` |
| 桌面、触摸、离线及降级检查 | `pnpm run check` |
| GLB、六视图和尺寸复核 | `pnpm run model` |
| 代表帧和耗时样本 | `pnpm run stills` |
| 逐帧影片或网页操作实录 | `pnpm run movie` 或 `pnpm run record` |
| 验收并分别打包网站与源码 | `node tools/run.mjs pack --source` |

构建结果位于 `dist/<构建编号>/web/` 和同级的 `offline.html`。测试、模型和归档保存在 `out/`。拍摄、操作实录和模型导出需要实现对应接口。编码视频另需 FFmpeg（含 libx264）和 FFprobe。浏览器仿真只能覆盖部分真机行为。

## 进一步阅读

[交互设计](references/interaction.md) · [比例与材质](references/practice.md) · [拍摄与实录](references/production.md) · [命令与接口](assets/engine/WORKFLOW.md) · [贡献指南](CONTRIBUTING.md)

原创代码、文档与两个示例按 [MIT](LICENSE) 发布。第三方依赖各自保留许可，详见[第三方声明](THIRD_PARTY.md)。请确认另行加入的产品素材与商标的使用权限。
