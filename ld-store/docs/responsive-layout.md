# 士多前台响应式与密度合同

适用于 LD 士多买家前台、交易、个人中心与公共页。卖家工作台共用基础间距，另有[布局和表单规范](seller-console.md)。最近一次间距核对为 2026-12-29。

## 间距与视觉验收

先选信息层级，再用 `src/styles/tokens.css` 中的 `--space-1` 到 `--space-8`，每档增加 4px。购物页面保留原有列数和阅读宽度。

| 内容关系 | 推荐距离 | 落点 |
| --- | --- | --- |
| 图标和短标签、输入框和计数 | 4px | 紧密关联的内容 |
| 标题和说明、同组控件 | 8px | 物品广场的标题区统一预留两行，从标题区底部量到标签行 |
| 紧凑卡片内边距、小屏货架卡片之间 | 12px | 同行价格仍可底部对齐 |
| 不同信息组、交易卡片、表单分组 | 16px | 外层统一设置间隔 |
| 独立区块和阅读区 | 20 / 24 / 28 / 32px | 按下表的密度和页面用途选择 |

- 物品广场、搜索、分类、商家主页的多列卡片统一预留两行标题，短标题顶对齐，超长标题省略，单列按内容自然排版。小店集市的店名、桌面求购卡片的标题也预留两行。验收时将单行、双行和带折扣的物品放在同一排，检查分类、卖家、现价和时间上沿。支持子网格的浏览器按排共享各行高度，标签可自然换行。
- 1280px 以下将浏览量和事件时间放在价格下方，时间整段右对齐。1280px 起支持子网格的浏览器将时间放在分类和库存右侧。核对 320、360、390、767、768、1024、1280px 下的跨年日期、大浏览量和长金额。广告在封面右下角，售罄章在封面内居中，极窄卡片允许向左避开浮球。
- 普通价使用 `--price-ink`，详情浅色用奶油渐变，深色用暖棕底。与 `50c4347` 核对红色折扣价、金色置顶标题和按钮渐变，保留焦点轮廓、图标和状态文案。价格文字色不用于按钮填充。
- 物品广场在 768px 及以上用 12 × 2px 居中短线标记当前排序，距按钮底边 4px。切换时保留整块点击区域和键盘焦点轮廓。窄屏沿用排序下拉框。
- 物品详情页的涂鸦只在卡片外显示。切换涂鸦时，物品主卡、描述、评分、评论和手机底部操作栏的底色保持不变。顶部的收藏、不感兴趣和举报使用胶囊按钮，640px 以下保留 44px 圆形图标按钮及无障碍名称。
- 恢复原色后，浅色金价在白卡上为 2.94∶1，在详情渐变较深一端为 2.74∶1。部分辅助色和白字渐变按钮也低于 4.5∶1。样式检查对原有浅色金价、辅助色和工作台色的七组固定色值报告警告，任一色值更换后恢复严格检查。渐变按钮需在浏览器中单独复核。
- 卡片在 24 小时内标注上架、更新、降价或补货。之后显示整天，满 30 天显示月日，往年加年份。缺少事件时只采用创建时间。卡片和详情共用可见时每分钟更新的时钟，页面恢复立即校准，不轮询物品接口。
- 同一处空隙由一层布局控制。优先用父容器的 `gap`，检查子项外边距、内边距、行高、空行和最小高度。用下一块内容的上边界减上一块的下边界测量，并对照截图核实文字墨迹和留白。分隔线单独计入，例如手机帮助页从日期行到正文为 12 + 1 + 12 = 25px。
- 普通页末尾由 `--page-end` 统一留位。默认 32px，手机有底栏时为 60px 导航加 16px 留白。安全区由外层单独补一次。商品详情、确认订单和订单详情有操作栏时，由吸底栏自身占位，滚到底最后一块内容与操作栏之间保留 16px。小屏为快捷菜单单独预留 44px 和 12px 的横向间隔，展开后可回顶。
- 手机快捷菜单为独立悬浮球，默认距主导航上沿 12px。常规控件自动避让，需额外保护的信息区可标记 `data-avoid-fab`。浅色球面为米金渐变配白色图标，深色球面为暖棕色配金色图标。
- 用 320×568、320×667、360×640 检查有无公告、登录和访客状态下的筛选按钮命中范围。尤其在公告和多项分类同时出现时，首屏展开菜单，确认最上方的涂鸦按钮完整位于固定页头下方。滚动后检查回顶按钮，横屏 568×320 和 844×390 下验证每个按钮的中心可点。
- 买卖双方的订单申诉会话按时间正序显示，默认展示最近 3 条。本人消息靠右并标注「我」，对方和平台消息靠左。用图标和文字区分身份，窄屏允许昵称和时间换行。验收时切换买卖双方视角，检查长消息、历史展开、回复框及深色模式。
- 结算在 768–1023px 使用单列收据，1024px 起分栏。手机底部操作条在 768px 起隐藏。768–1279px 为浮动菜单保留横向空间。极窄屏长金额允许整组换行。核对加减数量、优惠券、最终应付和确认按钮的可见区域与真实点击位置。
- 维护页在 1024px 以下将服务快照移至说明区下方，640px 以下将三张说明卡改为单列。维护状态异步刷新时，仅对已生效的目标页面复核访问规则，防止旧页反复发起跳转。检查进入全站维护、恢复营业和受限模式下的订单入口，见 `tests/maintenance-routing.test.js`。
- 边框、图标光学校正、图表、相对尺寸和设备安全区独立计算。手机主操作的点击区域至少 44px。保留标题换行、表单报错和不同订单状态所需的高度。
- `npm run check:styles` 检查基础间距以及页边、区块、网格、卡片、横幅和详情内边距的各档定义。浏览器逐批抽查 320、390、640、768、1024、1280×720 和 1440×900，另核对 767/768px 临界宽度。检查整页溢出、局部裁切、键盘焦点、加载与空状态、滚到底部的内容和操作区。

## 1. 原始问题（2026 年 9 月）

前台不是「没做移动端」，而是 **768px 以上一律按宽屏桌面排**：字号、封面高度、区块内边距写死在组件里。小屏桌面（13 寸笔记本、1080p 系统缩放 125%/150%、高度 720–800 的窗口）会看到过大的 Banner、过厚的商品卡、顶栏 180px 用户胶囊，一屏只能露出大约一行半货架。

代码侧对应关系：

| 现象 | 实现 |
| --- | --- |
| 只有手机 / 桌面两档 | `AppHeader` `innerWidth < 768`；货架 CSS `768 / 1024` 切列 |
| 宽屏尺度写死 | 首页标题 `28px`、统计 `22px`、Banner `padding: 28px 24px`、商品封面 `140px`、详情主卡 `padding: 32px` |
| Token 几乎没进组件 | `tokens.css` 有 `--text-size-*` / `--space-*`，组件里约 1400 处 `font-size: Npx` |
| 断点不统一 | 同一产品出现 `640 / 767 / 768 / 900 / 1024 / 1180 / 1200` 等 20+ 个值；`768px` 时顶栏已是桌面、底栏仍显示（`AppFooter` `max-width: 768px`） |
| 测试缺口 | Playwright 只有 Desktop Chrome 与 Pixel 5，没有 1024×768 / 1280×720 |

`html { font-size: 16px }` 写死；`main.css` 在 `max-width: 640px` 时把 `html` 改成 `14px`。这只影响 rem 工具类，大多数组件仍是 px，**本轮不拿它当缩放开关**，避免和 Tailwind rem 搅在一起。

## 2. 原则

1. **列数跟宽度走，尺度跟密度走。** 768 仍是 3 列、1024 仍是 4 列；变的是封面高度、标题、间距。
2. **密度 token 是唯一尺度入口。** 组件写 `var(--card-cover-h)`，不在每个 `@media` 里重写一遍 140/120。
3. **JS 和 CSS 共用同一组像素常量。** 布局用 CSS；`isMobile` 只决定搜索是否收进图标。阈值来自 `src/config/breakpoints.js`。
4. **不改配色、不禁用缩放、正文字号不低于 14px。** 手机触控目标继续 ≥44px。
5. **不把 `html { font-size }` 做成整页缩放。** 现有大量 px 不会跟着变。

## 3. 断点合同

数值定义在 `src/config/breakpoints.js`，CSS 媒体查询必须使用同一数字。CSS 自定义属性不能写进 `@media` 条件，因此 token 里的 `--bp-*` 只作文档与测试对齐，真正的查询仍写字面量。

| Token | 像素 | 含义 | 密度 |
| --- | --- | --- | --- |
| `--bp-sm` | 360 | 极窄手机 | comfortable |
| `--bp-md` | 640 | 大手机 | comfortable |
| `--bp-lg` | 768 | 平板 / 窄窗；前台底栏消失 | compact |
| `--bp-xl` | 1024 | 小桌面；货架 4 列 | compact |
| `--bp-2xl` | 1280 | 标准桌面 | standard |
| `--bp-3xl` | 1440 | 宽屏（列数本轮仍为 4） | standard |

短窗规则：`(min-width: 768px) and (max-height: 800px) and (pointer: fine)` 强制 compact。覆盖 1280×720（1080p × 150%）和 13 寸 800 高窗口。

**导航**

- `< 768`：底栏 + 顶栏搜索收成图标。CSS 一律 `max-width: 767px`（含 `768` 会和 JS `< 768` 错位）。
- `≥ 768`：桌面顶栏搜索。`768–1279` 用户区只留头像，不展示 180px 胶囊。

**货架列数**（首页物品/小店/求购、搜索骨架列数）

| 宽度 | 列数 |
| --- | --- |
| `< 768` | 2 |
| `≥ 768` | 3 |
| `≥ 1024` | 4 |

分类页、搜索结果在 `< 640` 仍可维持现有单列，不在本轮强行改成 2 列。  
`≥ 1440` 开 5 列列为后续可选项，本轮不做。

## 4. 密度 Token

定义在 `src/styles/tokens.css`，mobile-first：

| Token | 手机 comfortable | 平板/小桌面 compact | `≥ 1280` 且高度充足 standard |
| --- | --- | --- | --- |
| `--ui-density` | `comfortable` | `compact` | `standard` |
| `--page-max` | 1200px | 1200px | 1200px |
| `--page-gutter` | 12px | 16px | 16px |
| `--section-gap` | 16px | 16px | 24px |
| `--grid-gap` | 12px | 12px | 16px |
| `--header-control-size` | 44px | 36px | 38px |
| `--header-profile-size` | 44px | 36px | 40px |
| `--header-user-width` | `auto` | `auto` | 180px |
| `--text-display` | 22px | 22px | 28px |
| `--text-subtitle` | 18px | 18px | 20px |
| `--text-stat` | 16px | 18px | 22px |
| `--text-price` | 16px | 16px | 18px |
| `--card-cover-h` | 120px | 112px | 140px |
| `--card-radius` | 14px | 14px | 16px |
| `--card-pad` | 12px | 12px | 12px |
| `--banner-pad` | `20px 16px` | `16px` | `28px 24px` |
| `--detail-pad` | 24px | 20px | 32px |

短窗沿用 compact 列。手机商品详情和结算主卡采用 16px 内边距，给多行标题和金额留出空间。

## 5. 页面壳

全局 `.page-container` 放在 `main.css`：

```css
.page-container {
  width: min(100%, var(--page-max));
  margin-inline: auto;
  padding: var(--page-gutter);
  box-sizing: border-box;
}
```

- 首页、分类等「货架页」删掉本地 `max-width: 1200px; padding: 16px`，改吃全局类。
- 商品详情保持阅读列 `max-width: 900px`，内边距改为 `var(--page-gutter)` / `var(--detail-pad)`。
- 收藏等本来就更窄的页（如 `960px`）本轮不动。
- 商家后台继续 `seller.css` 的 `max-width: none`。

顶栏 `.header-content` 使用同一套 `--page-max` 与 `--page-gutter`，避免和内容区错位。

## 6. 早期响应式改造记录

### 阶段 1 — Foundation（本轮）

- `src/config/breakpoints.js`：像素常量、`catalogColumns()`、`isMobileNav()`。
- `tokens.css`：断点注释 + 密度变量 + 媒体查询。
- `main.css`：全局 `.page-container`。
- `tailwind.config.js` 增加命名 screen（不改默认 `sm/md/lg`，避免误伤）。
- `check-style-tokens.mjs` 把密度 token 列入必有项。
- 单测对齐 JS 常量与 `tokens.css` 媒体查询字面量。

### 阶段 2 — 前台壳层（本轮）

覆盖「小屏桌面内容过大」的主路径：

| 文件 | 改动 |
| --- | --- |
| `AppHeader.vue` | 控件尺寸走 token；`isMobileNav()`；compact 隐藏用户名胶囊 |
| `AppFooter.vue` | `max-width: 767px`，与 JS `< 768` 对齐 |
| `Home.vue` | Banner / 标题 / 统计 / 间距走 token；去掉本地 page-container 宽度 |
| `ProductCard.vue` | 封面、圆角、内边距、价格走 token |
| `ProductsMarketplace.vue` `StoresMarketplace.vue` `BuyRequestMarketplace.vue` `Search.vue` | `catalogColumns()`；`gap: var(--grid-gap)` |
| `HotboardMarketplace.vue` | Hero 内边距与统计数字走 token |
| `Category.vue` | 页标题走 `--text-display`；gutter 走 token |
| `ProductDetail.vue` | 主卡 `padding: var(--detail-pad)` |
| `LiquidTabs.vue` | 768–1279 使用略紧的 tab 内边距 |
| `ShopCard.vue` | 信息区内边距走 `--card-pad`（封面已是 16:9，随列宽缩放） |

### 阶段 3 — 交易与个人中心

一次性 layout 查询迁回合同值：`520/560 → 639`，`720/760/820/900 → 767`，`980 → 1024`。页标题、卡片内边距吃密度 token。阅读列 `max-width`（订单 600、用户 760 等）保留。

已迁移：`OrderConfirm`、`Orders`、`OrderDetail`、`User`、`BuyRequestDetail`、`BuyOrderDetail`、`MyBuyRequests`、`MyCoupons`、`MyFavorites`、`MyBuyChats`、`ShopDetail`、`Support`、`CouponClaim`、`MerchantProfile`、`MyReports`、`MyReportDetail`、`PurchaseLimitSelector`。卖家收款页 `Settings.vue` 只对齐断点数字，不套前台货架密度。

### 阶段 4 — 门禁与验收视口

- `check-style-tokens.mjs` 对 `CONTRACT_LAYOUT_FILES` 禁止合同外的 `min/max-width`、`max-height` 查询。允许值：`359/360`、`639/640`、`767/768`、`1023/1024`、`1279/1280`、`1439/1440`，以及短窗 `max-height: 800px`。
- Playwright：`commerce.spec.ts` 仍只跑 `desktop` + `mobile`。`density.spec.ts` 跑全部项目，其中 `tablet-768`、`tablet-1024`、`laptop-1280x720`、`desktop-wide` **只跑密度用例**，避免把下单套件乘以视口数量。默认 `desktop` 项目本身就是 1280×720。

验收视口：

| 视口 | 期望 |
| --- | --- |
| 375×667 | 底栏、2 列、封面 120px、触控 44px |
| 768×1024 | 无底栏、3 列、compact、顶栏有搜索、无用户名胶囊 |
| 1024×768 | 4 列 compact |
| 1280×720 | compact（短窗规则），Banner/封面明显小于宽屏 |
| 1440×900 | standard：28px 标题、140px 封面、180px 用户胶囊 |

## 7. 明确不做

- 不把全站 px 一次性改成 rem。
- 不在本轮给 1440 加第 5 列。
- 不把商家后台表单/侧栏改成前台密度。
- 不关闭浏览器缩放、不把正文字号降到 14px 以下。
- 不引入容器查询断点体系替代宽度合同（商品卡已有 `@container` 处理极窄页脚，保留）。

## 8. 验证

```bash
cd LDStatusPro/ld-store
npm run test -- tests/breakpoints.test.js tests/style-token-policy.test.js
npm run check:styles
npm run test:e2e -- e2e/density.spec.ts
```

`npm run test:e2e` 仍包含 desktop/mobile 的 commerce 回归；密度视口由同一次运行里的额外 project 覆盖。

### 阶段 5 — 全局组件、公共页、帮助中心、登录

范围是前台公共壳，不碰卖家后台。

| 组 | 文件 | 做法 |
| --- | --- | --- |
| 全局组件 | `Dialog` `Toast` `ThemeToggle` `CornerActionMenu` `StarRatingInput` `AnnouncementBar` `AnnouncementPopup` `App.vue` | `640/600/768` → `639/767`；主题按钮不再收到 32px（保持 ≥44 触控） |
| 登录 / 404 / 维护 | `Login` `NotFound` `Maintenance` | 标题走 `--text-display`；维护双列在 `767` 叠栏 |
| 公告 | `Announcements.vue` | `601/600/900` → `640/639/767`；页标题不再用到 38px |
| 帮助中心 | `doc-styles.css` `Docs.vue` | `1230/899/520` → `1279/767/639`；⌘K 搜索目标与 `isMobileNav()` 对齐；Hero 标题收口 |

合入 `CONTRACT_LAYOUT_FILES`。
