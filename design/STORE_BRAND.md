# LD 士多品牌标识规范

**现行方案：明亮金钻石 · 2026-10-11 · 规范包 v1.1。**

依据 Jacky 在[更换网页端 LD 士多 LOGO](codex://threads/01a12b52-6a43-75d3-beb0-32ce44460590)中的最终确认：中心是有设计感的极简钻石，保留新版几何；主体金色应接近原商城的明亮金橙，而不是较暗的矿金。实现基线为商城提交 `59d13d1fdf44a38646f1b3d031a5c615e3298485`。这里规范的是产品标识、标签页图标和收藏图标，不把 Logo 换色扩展为整个交易界面换肤。

![最新标识与图标规范](examples/store-brand-2026-10-11.png)

## 形状与配色

标志是开放圆环与两片极简切面组成的钻石。与 LDSP、LDStatusPro 共享 v0.2 几何家族；不使用商店门洞、购物袋、具象金币或旧表格内核。

| 用途 | 颜色 | 规则 |
| --- | --- | --- |
| 浅色页面／普通传播素材 | 明亮金 `#E5A11B` | 当前士多主体识别色；整枚标志同色 |
| 深色页面／固定深底 | 白 `#FFFFFF` | 使用反白资源，不能把页面深色版误设为浅金 |
| SVG favicon 的深色标签栏 | 浅金 `#F3BE49` | 随浏览器系统主题切换；与页面深色主题分开 |
| Apple 收藏图标底色 | 浅暖色 `#FFF8E5` | 不透明方形 PNG，中心为明亮金标志 |

母版 64 × 64，页面圆环线宽 5.5；favicon 圆环线宽 6，保留相同钻石。中心路径是 `M25 22H39L44 28H20Z` 与 `M20 31H44L32 44Z`，开放圆环路径为 `M32 8A24 24 0 1 1 15.03 48.97`。保持原有开口、切面间隙、1:1 比例和至少 1/8 图标宽度的安全留白。

页面标志至少 24px。不拉伸、旋转、增加阴影、光晕、渐变或立体细节。明亮金用于标识，不直接拿来替换正文颜色、白字按钮背景、订单状态或支付提示；这些内容仍按现有语义变量与对比度要求维护。

## 页面组件与终端适配

商城统一使用 [StoreLogo.vue](../ld-store/src/components/common/StoreLogo.vue)，不在各页面复制几何路径或另造颜色。

| 场景 | 已确认实现与规则 |
| --- | --- |
| 商城页头 | 32px 标志与产品名称相邻，浅色用金色，`html.dark` 下用白色 |
| 登录页 | 使用同一组件，尺寸由登录布局控制，仍保留钻石与开放圆环 |
| 帮助中心 | 品牌入口使用同一组件，随页面浅深主题切换；移动工具栏允许文字入口 |
| 卖家工作台 | 深色侧栏使用 `inverted`，固定反白；侧栏容器装饰不属于 Logo 母版 |
| 卖家平板侧栏 | 768–1023px 收窄侧栏时仅隐藏品牌文字，保留可见、可点击的钻石标志 |
| 手机 | 随各产品导航布局适配，不为塞入空间压扁标志或隐藏唯一产品入口 |

标志旁已有产品文字时传入 `decorative`，避免屏幕阅读器重复朗读；独立展示保留「LD 士多」可访问名称，独立链接还需明确目的地。页面深色主题由应用控制，标签栏颜色由浏览器系统主题控制，两者可能不同。

以上是来源提交的实现记录，不表示每次规范更新都重新完成了所有浏览器或视口验收。后续界面修改仍按 [设计语言](DESIGN_LANGUAGE.md) 和 [维护规则](GOVERNANCE.md) 检查。

## 物品时间

广场、搜索、分类和商家主页的多列物品卡片预留两行标题。1280px 以下将时间与浏览量放在卡片底部，分类、折扣和库存保留在标题下。宽屏支持子网格时，时间沿用标签行右侧。卡片突出最近 24 小时的上架、更新、补货和降价，详情提供同一事件的北京时间。详见[响应式验收](../ld-store/docs/responsive-layout.md#间距与视觉验收)。

## 求购界面

- 首页四个板块共用默认滑块，浅色和深色下切入求购均不换色。求购广场和物品广场共用分类条，图标、顺序及可见等级跟随后台目录。两处都保留“全部”并排除小店入口，发布表单仅允许选择可见的具体分类。
- 桌面和手机详情均从上到下展示需求卡、服务方选择、对话区。需求卡列出预算、截止时间、需求、交付和验收，从会话链接进入时可收起正文。买家横向切换服务方。手机收藏可缩成带无障碍名称的图标按钮。长报价可展开条款，服务方同意长还价前应先看到条款。下单核对始终提供全文，正文独立滚动，取消和确认操作保持可见。修改中展示买家要求与上一版交付。

- 沿用商城画布、卡片、品牌金和分类图标。求购广场、发布、洽谈、履约及历史订单使用 `ld-store/src/styles/tokens.css` 的 `--buy-*` 色值。薄荷青实底配深色文字用于主操作，浅青底用于选中项和低频操作。深色模式保留主按钮的深字，卡片、气泡和边线改用深色主题值。
- 洽谈页的需求摘要、会话列表、对话、报价和输入区均使用不透明的纯色表面。浅色和深色模式的涂鸦底纹都只留在面板外。关闭后在输入区原位展示恢复申请状态，只有收到申请的一方可同意或拒绝。恢复后旧报价只作为历史记录。
- 打开洽谈时只确认前台已展示到末尾的消息。查看旧消息时保持阅读位置，点击需求卡上的会话操作可回到最新记录和处理按钮。旧链接找不到原会话时，由用户重新选择，不能替用户打开其他服务方的对话。
- 杏桃色用于信封插画、临近截止和待确认提示。错误、支付暂停和退款确认沿用危险色。每种状态都有文字，核账和退款优先于原订单状态。
- 手机保留收藏、分类筛选和服务方切换。发布按钮以全部字段校验为准，填写不完整时锁定并提供定位入口，允许单独存草稿。无求购时提供发布入口，仅有筛选条件时才提供清除操作。

## 物品图片加载失败

物品图片链接不可用时，使用「云朵抱图」和“图片暂不可用”。[云朵插画](../ld-store/src/assets/product-image-cloud.webp)随商城构建发布，浅色用雾蓝背景，深色用夜蓝背景。缩略图只显示云朵，保留辅助技术可读的提示。商家未提供图片时沿用原有分类或物品图标。

[ProductImage](../ld-store/src/components/product/ProductImage.vue) 收到加载错误后立即显示占位。加载超过 10 秒时先显示占位，懒加载图片从首次进入视口开始计时。原请求随后成功时恢复原图。详情页在原图加载完成后才允许放大。

## 界面间距

手机快捷菜单独立悬浮，主导航保留原有入口与宽度。深色模式使用暖棕底、细金边和浅金图标。物品价格使用深浅主题各自的金色文字和配套底色，标志继续使用品牌金。

士多使用 4px 基础间距。图标与标签优先 4px，标题与说明 8px，紧凑卡片 12px，独立内容组 16px。宽屏主要区块可用 24px。跨组件时核对实际内容边界，避免父子重复留白。各档页边距、交易操作区和导航留位见[前台响应式规范](../ld-store/docs/responsive-layout.md)，工作台的筛选、编辑和抽屉见[卖家后台规范](../ld-store/docs/seller-console.md)。

## 可直接使用的静态资源

| 资源 | 要求与运行时来源 |
| --- | --- |
| [明亮金 SVG](assets/store/brand/store-mark.svg) | 64 × 64，透明底；`ld-store/public/brand/store-mark.svg` |
| [反白 SVG](assets/store/brand/store-mark-white.svg) | 64 × 64，透明底；`ld-store/public/brand/store-mark-white.svg` |
| [SVG favicon](assets/store/icons/favicon.svg) | 透明底；浅色明亮金，深色标签栏浅金；`ld-store/public/favicon.svg` |
| [ICO favicon](assets/store/icons/favicon.ico) | 16／32／48px、alpha 透明通道；静态金色回退；`ld-store/public/favicon.ico` |
| [Apple Touch PNG](assets/store/brand/apple-touch-icon.png) | 180 × 180，不透明，系统裁切圆角；`ld-store/public/brand/apple-touch-icon.png` |

当前 HTML 图标缓存参数为 `store-v02-gold1`，见 [ld-store/index.html](../ld-store/index.html)。资源变化时同步更新版本参数；SVG、ICO 和 Apple Touch 必须一起核对。ICO 不随主题切换，Apple Touch 也不套用标签页透明要求。

新的士多公告、头像、教程或产品封面从本节的明亮金／反白 SVG 制作；代码许可与品牌身份表达遵循 [通用 Logo 规范](LOGO_GUIDELINES.md)。未按最新 Logo 重制的旧封面不自动成为新官方素材。

## 源文件与归档边界

共用几何来自 [website/brand/identity.json](../website/brand/identity.json)；士多标识的独立配色来自 [build-brand-assets.cjs](../ld-store/scripts/build-brand-assets.cjs) 中的 `storeColors`。完整导出逻辑镜像保存在 [store-asset-generator.cjs](system/store-asset-generator.cjs)，用于离线追溯，实际编辑仍在 `ld-store/scripts/`。

官网 `identity.json` 中的 `store: #916625`、`store-soft: #F6F0E3` 是官网既有产品按钮、文字和表面的配色。`assets/brand/identity-sheet.*`、`assets/brand/store-*` 与既有官网截图记录的是该官网基线，不能拿它们覆盖最新商城标识或用于新的士多专属传播素材。`archive/2026-10-11-v0.1/` 的商店内核更早，已失效。

仅更新品牌规范不自动修改或部署官网、商城主题、分享卡片与历史截图。新采集截图应使用当时真实的线上界面，记录日期与提交；不能给旧截图局部贴上新 Logo 后宣称重新采集。

已确认设计变更后，在有 Sharp 的独立工具环境中导出商城资源，再在仓库根目录同步规范：

```bash
# 在 ld-store 目录；不加载应用 .env
NODE_PATH=/absolute/path/to/node_modules node scripts/build-brand-assets.cjs

# 在仓库根目录
node design/scripts/sync-assets.mjs
node design/scripts/sync-assets.mjs --check
NODE_PATH=/absolute/path/to/node_modules node design/scripts/render-store-proof.cjs
```

导出与归档仅读写本地文件。更新配色时一并维护本文件、`standard.json`、规范图与 `CHANGELOG.md`；发布仍是独立流程。
