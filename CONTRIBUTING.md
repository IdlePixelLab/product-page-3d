# 贡献指南 · Contributing

改进底层工具时，请描述遇到的问题、最小复现步骤和改动后可观察到的结果。与单件产品有关的材质、交互和声音放在对应示例中。修改通用模块时，检查两种示例的实现是否仍能独立演进。

For toolkit changes, include reproduction steps and an observable result. Keep product-specific interactions, art direction and sound inside each example. Exercise both examples when changing shared runtime behavior.

## 快速检查 · Smoke test

在仓库根目录运行。只需 Python 3.10+，会在临时目录中检验生成器、授权声明、文档链接和示例输入。

Run from the repository root with Python 3.10+. The smoke test works offline without third-party Python packages.

```sh
python3 scripts/check_skill.py
```

## 工程测试 · Project tests

下面的命令在仓库外创建一个新示例。另用新目录测试 `--example pulse`，省略 `--example` 可检验空白工程。运行时要求见 [README](README.md)。

Generate a fresh project outside this repository. Repeat in new directories with `--example pulse` and without an example for the starter. See the [English README](README.en.md) for prerequisites.

```sh
python3 scripts/new_project.py ../check-orbe --example orbe
cd ../check-orbe
pnpm install --frozen-lockfile
pnpm test
node tools/run.mjs pack --source
pnpm run model
```

在 `out/` 检查截图、模型尺寸和归档清单。涉及视觉与动作时，说明实际测试的浏览器、输入方式与视口。请区分设备仿真和真机结果，注明尚未覆盖的情形。

Review screenshot sheets, model measurements and package inventories under `out/`. For visual or interaction changes, record the browsers, input methods and viewport sizes tested. Identify emulation and note any gaps.

## 提交前 · Before sharing

只提交需要的源文件和有权分发的素材，保留第三方声明。检查差异中是否有个人目录、令牌、本地配置和受限参考资料。请勿加入账号信息或浏览器配置。

Include only required source files and assets you have permission to distribute. Preserve third-party notices and check the diff for local paths, credentials, private references and machine-specific configuration.
