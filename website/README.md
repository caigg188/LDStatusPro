# LDSP 官网

LDStatusPro 插件与 LD 士多的双产品入口，生产地址 `https://ldspro.qzz.io/`。Cloudflare Pages 项目名 `ldstatus-pro`。

现行品牌、运营表达、视觉、动效与产品截图标准统一见 [design/README.md](../design/README.md)。本文件记录实现与开发流程；设计变更需同步更新规范和资源镜像。

## 页面与内容

| 路径            | 内容                                                             |
| --------------- | ---------------------------------------------------------------- |
| `/`             | 双产品介绍、安装与访问入口、开源维护入口、简短的 Jacky 署名、FAQ |
| `/report/2025*` | 2025 年报，包括 OAuth 回调                                       |

首页顺序：Header → Hero → Features → Installation → Maintenance → FAQ → Footer。网站以 LDSP 及两款产品为中心；维护者介绍仅链接到 Jacky 的 GitHub 主页。

首页文案由组件维护；外部地址集中在 `src/config/links.ts`。顶部 Star 徽标读取 GitHub 的公开仓库 API，缓存十分钟；网络失败时仍保留可点击的 Star 入口。不调用生产业务 API。

插件版本由 `vite.config.ts` 读取仓库根目录 `LDStatusPro.user.js` 的 `@version`，构建时注入。发布新脚本后需要重新采集对应版本的插件图片，再构建官网；构建会校验源码、演示数据与图片来源哈希，防止旧截图标注为新版本。

## 真实产品展示

- 插件：`scripts/build-plugin-preview.mjs` 从当前用户脚本抽取原生面板模板、尺寸设置、样式和 Renderer，在无网络的 JSDOM / VM 中生成浅深主题的升级要求与阅读趋势 HTML。仅执行明确选取的展示方法，不启动 Panel、OAuth、阅读追踪或存储服务。
- 演示数据：`brand/plugin-demo.json` 提供模拟昵称、阅读时长、关注数量及升级进度。网站标注“演示数据”，这些数字不对应真实账号。头像也使用插件原有的字母头像生成方法。
- 官网只加载预先渲染的高清 WebP 面板图，不嵌入插件 iframe，不运行插件动画、滤镜或业务逻辑。保留浅深主题和升级要求 / 阅读趋势切换。面板采用插件支持的 380px 宽度、660px 高度上限和“仅未完成要求”设置；按网站展示要求移除完成度下方的等级徽标。
- 士多：`public/screenshots/store-{home,shops}.{jpg,webp}` 来自 2026-10-11 的匿名公开物品广场与小店集市 DOM，使用原始样式与资源、移除脚本后在固定 1280 × 800 桌面视口中以 CSS 2 倍缩放重新渲染，采集为 2560 × 1600 像素。页面内容没有改动；保留 JPEG 和质量 96 的 WebP，来源见 `public/screenshots/source.json`。统计、物品及价格是截图时的状态。

动效方向参考 [Apple 产品页](https://www.apple.com/iphone-18-pro/) 的分层展开、[Linear](https://linear.app/) 的界面展示节奏，以及 [Pure Music](https://qingyueyin.github.io/Pure-music/) 的浅深主题展示；没有复制它们的代码或素材。

首页的 GSAP / ScrollTrigger 编排集中在 `src/hooks/useHomepageMotion.ts`：标题逐行展开，双产品画面随滚动进入最终位置，插件浅深面板舒展，士多截图从轻微缩小状态进入后保持平整。段落仅进入一次；滚动只改变展示外层的 transform / opacity，不接管滚轮、不固定页面，也不运行插件业务代码。没有动态模糊滤镜或截图 3D 旋转。

首屏额外提供松绿／靛蓝流体背景，入口 `src/components/FluidBackground.tsx`，颜色读取 `brand/identity.json`。模拟组件按需加载，使用原生 WebGL2，没有新增依赖。支持鼠标／触屏扰动和闲置流动，文字区域有浅色遮罩；暂停时卸载模拟，系统减少动态效果时仅显示静态底色。离开首屏或隐藏标签页时停止绘制，卸载回收 GPU 资源与监听。≤800px 降低分辨率与像素比；真实手机帧率／耗电仍需真机验证。

流体组件适配自 [React Bits Liquid Ether](https://reactbits.dev/backgrounds/liquid-ether)，来源版本 `496968c4117e21278f13917201b7d615bc5e7450`，原实现为 MIT + Commons Clause；完整声明在 `public/licenses/react-bits.txt`，随构建分发，页脚提供入口。本地适配包括低功耗上下文、分配失败清理、立即暂停离屏绘制和手机 30fps／桌面 60fps 上限。

组件反馈由 CSS 驱动：分段选项的指示块滑动，预加载的插件图片交叉淡入，士多截图切换淡入，按钮按下缩放。装饰箭头仅保留首屏的向下浏览提示。FAQ 保留原生 details / summary 及键盘操作；支持 `::details-content` 与 `interpolate-size` 的浏览器平滑展开高度，旧浏览器保留正常折叠与进入淡入。

`gsap.matchMedia()` 按屏幕宽度缩小手机运动幅度；系统开启 `prefers-reduced-motion` 时不创建时间线或滚动触发器，直接显示最终状态。`useGSAP()` 在卸载时回收时间线、监听与样式，媒体条件变化时重新计算。文案获得键盘焦点时立即结束其进入动效。图片尺寸预留，字体加载完毕后刷新一次滚动位置。

年报仍由 `src/pages/AnnualReport2025.tsx` 处理，使用 `https://api1.ldcstore.com` 的认证和年报 API。通过 React.lazy 按路由加载，年报组件及 Framer Motion 不进入首页的 JS 包。年报按站点发起 PKCE 登录，浏览器只接收一次性交接码。仅在原窗口验证 state 并兑换，不接收 URL 中的 JWT。

## 视觉与静态资源

- `src/brand.css`：首页布局与样式，作用域为 `.brand-site`；年报保留 `src/index.css` 的既有样式。
- `brand/identity.json`：颜色、标志几何与版本的源文件。
- `src/brand-tokens.css`：由设计源文件生成的色彩变量。
- `public/brand/`：母品牌、插件沙漏、士多钻石、Jacky 标志的彩色、单色和反白 SVG；分享图、图标与视觉规范图。
- `public/brand/fonts/`：本地 WOFF2 字体子集及 OFL 许可文件。首页无需请求 Google Fonts。

SVG 不依赖远程字体，分享图和规范图文字已经转为路径。资源再生成方式见 [brand/README.md](./brand/README.md)。

首页适配手机与桌面，提供跳过导航链接、键盘焦点、Escape 关闭手机导航、原生 FAQ 折叠和减少动态效果支持。既有 `#features`、`#levels`、`#updates` 链接保留落点。

## 开发与验证

使用 React 19、TypeScript 5.9、Vite 7、Tailwind CSS 4、GSAP、Framer Motion（年报）和 Lucide React；路由在 `App.tsx` 中根据 pathname 判断。

```bash
npm install
npm run dev -- --host 127.0.0.1
npm run lint
npm run build
npm run preview -- --host 127.0.0.1
```

构建先生成插件预览，再运行 `tsc -b` 和 Vite，生成 `dist/`。`public/_headers` 和 `_redirects` 随构建复制。`npm run preview:plugin` 生成原生展示 HTML 并校验图片来源。HTML 内禁止脚本与网络请求，仅供采集；首页不引用它们。

重新采集：在仓库根目录安装锁定依赖 `npm ci` 和浏览器 `npx --no-install playwright install chromium`，确认系统具有中文字体；然后在 `website/` 执行：

```bash
npm run preview:plugin -- --prepare
npm run capture:plugin
npm run check:deploy
```

采集脚本复用根目录的 Playwright，在 1440 × 900 的桌面 iframe 中以 CSS 2 倍缩放渲染四个 HTML，按 DOM 面板边界裁切，以浏览器原生 WebP 编码器质量 0.96 保存。外部请求被阻止；`capture.json` 记录浏览器、日期、源码/演示数据及各 HTML/图片哈希。2026-11-06 的 v3.9.0.8 图片由 Chromium/macOS 采集，升级要求图片为 760 × 1202，趋势图片为 760 × 1212；不同系统的字体度量可能影响高度，以本次 DOM 边界和来源记录为准。检查图片后同步 `PluginPreview.tsx` 的固有尺寸，并在仓库根目录执行 `node design/scripts/sync-assets.mjs` 与 `--check`。自动采集不代替人工视觉验收。

统计 SDK 仅在 `ldspro.qzz.io` 加载，localhost 和 Pages 预览域名不会发送统计数据。不要在本地验收过程中连接生产账号或执行订单、支付等业务操作。

## 发布

```bash
npm run deploy
```

该命令构建后执行 `wrangler pages deploy dist --project-name=ldstatus-pro`。推送 `main` 只触发 GitHub Actions 检查，实际上线需在本机执行发布命令，见 [CI.md](../CI.md)。本地检查通过不代表已经发布。
