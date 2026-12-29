# 第三方依赖 · Third-party software

本仓库的 [MIT 许可](LICENSE) 覆盖原创工具、文档、图像和示例。生成的工程通过 [package.json](assets/engine/package.json) 和 [pnpm-lock.yaml](assets/engine/pnpm-lock.yaml) 引入以下直接依赖。版本与许可标记来自各包的元数据。

The repository license covers the original toolkit, documentation and demos. Dependencies retain their own licenses. These are the direct dependencies of a generated project.

| Package | Version | License | Role |
| --- | --- | --- | --- |
| [three](https://www.npmjs.com/package/three) | 0.180.0 | MIT | 3D rendering and glTF tools |
| [esbuild](https://www.npmjs.com/package/esbuild) | 0.25.12 | MIT | JavaScript and CSS bundling |
| [gltf-validator](https://www.npmjs.com/package/gltf-validator) | 2.0.0-dev.3.10 | Apache-2.0 | GLB validation |
| [playwright-core](https://www.npmjs.com/package/playwright-core) | 1.56.1 | Apache-2.0 | Browser checks and capture |
| [sharp](https://www.npmjs.com/package/sharp) | 0.35.5 | Apache-2.0 | Contact sheets and image analysis |

生成的工程和模块目录含 `PRODUCT-SHOWCASE-LICENSE.txt`。构建时，工具会把引擎许可和检测到的 Three.js 许可放进网站目录，并在单文件网页末尾以 HTML 注释保留。添加新库、字体、图片、声音、模型或商标前，请核实各自的授权和署名要求。

The generator includes the toolkit notice with full projects and core-only exports. Web builds include the toolkit notice and the Three.js notice when bundled. The standalone HTML contains these notices in comments. Review any extra libraries and media you introduce, including fonts, audio, imagery, trademarks and 3D assets.

浏览器和可选的 FFmpeg、FFprobe 由运行环境提供。源码包与演示包均不分发这些程序。

Browsers, FFmpeg and FFprobe are external tools. They are not bundled in the Skill or demo archives.
