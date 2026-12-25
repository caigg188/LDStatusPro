<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./design/assets/brand/ldsp-mark-white.svg" />
    <img src="./design/assets/brand/ldsp-mark.svg" width="120" height="120" alt="LDSP Logo" />
  </picture>
  
  # 🚀 LDStatus Pro

> **Linux.do & IDCFlare 社区增强工具** - 信任级别追踪 · 阅读统计 · 云同步 · 排行榜 · LD 士多入口

![Version](https://img.shields.io/badge/version-v3.9.0.17-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Tampermonkey](https://img.shields.io/badge/Tampermonkey-✓-brightgreen)
![Multi-Site](https://img.shields.io/badge/Multi--Site-✓-brightgreen)
![Mobile](https://img.shields.io/badge/Mobile-✓-brightgreen)
![Code Size](https://img.shields.io/github/languages/code-size/caigg188/LDStatusPro)
![Stars](https://img.shields.io/github/stars/caigg188/LDStatusPro?style=flat)

🌐 **[官网](https://ldspro.qzz.io/)** | 🏪 **[LD 士多](https://ldcstore.com/)** | 📖 **[脚本说明](./DOCS.md)**

脚本版本以 `LDStatusPro.user.js` 头部 `@version` 为准（当前 **v3.9.0.17**）。`update_log.md` 停在 v3.5.4.10，后续变更看 git 与下方近期条目。

**简体中文** | [English](./README_EN.md) | [繁體中文](./README_TW.md)

</div>

---

## 品牌与设计规范

LDSP 的现行品牌运营方案、设计语言、Logo、静态资源、动效、真实产品展示和桌面／平板／手机适配标准统一保存在 [design/README.md](./design/README.md)。后续设计与界面开发以此为准；原始提案在 `design/archive/` 中保留，仅供追溯。

## 🌟 核心功能

<table>
<tr>
<td width="50%">

### ☁️ 数据云同步

- **跨浏览器同步** - Chrome / Firefox / Edge / Safari
- **跨设备同步** - 电脑 / 笔记本 / 平板 / 手机
- **智能数据合并** - 自动取每天的较大值
- **收藏夹结构同步** - 文件夹与归属跨设备同步
- **365 天历史恢复** - 新设备自动恢复数据
- **升级要求历史同步** - 所有等级用户支持

</td>
<td width="50%">

### 🏆 阅读排行榜

- **三榜切换** - 日榜 / 周榜 / 月榜
- **Top 50** - 展示阅读时间前 50 名
- **隐私优先** - 自主选择是否加入
- **金银铜牌** - 前三名特殊展示
- **手动刷新** - 5 分钟冷却，各榜独立

</td>
</tr>
<tr>
<td>

### ⏱️ 阅读时间系统

- **最多 10 级阅读强度** - 渐进式成就体系
- **智能活跃检测** - 60 秒无操作自动暂停
- **动态视觉反馈** - 颜色随强度变化
- **服务端可配置** - 管理员可调整等级区间
- **本地缓存 24 小时** - 离线也能显示

</td>
<td>

### 📊 信任级别追踪

- **实时进度显示** - 直观的环形进度条
- **多维度统计** - 浏览/阅读/获赞/回复/发帖
- **智能变化标记** - 增减实时高亮
- **365 天趋势分析** - 热力图/折线图/柱状图
- **里程碑通知** - 5 级成就解锁提醒

</td>
</tr>
<tr>
<td>

### 🍉 吃瓜助手

- **AI 帖子总结** - 一键总结话题，简略/详细模式
- **追问对话** - 基于总结内容多轮问答
- **流式输出** - AI 回复实时显示
- **历史记录** - 保存总结，支持查看/复制/删除
- **自定义提示词** - 个性化 AI 行为

</td>
<td>

### 🍟 LDC 积分

- **余额查看** - 显示 credit.linux.do 积分
- **当日预估** - 基于 L 站积分变化预估收益
- **7 日统计** - 近一周收入/支出趋势图
- **交易记录** - 按时间/类型筛选
- **❤️ 赞赏支持** - 2/5/10/50 LDC 四档赞赏

</td>
</tr>
<tr>
<td>

### 📋 我的活动

- **已读历史** - 快速回顾浏览过的话题
- **收藏夹** - 左侧纵向索引栏 + 右侧紧凑卡片；支持新建、重命名、删除、移动到…、撤销、全量搜索、按页瀑布流加载与云同步
- **回复记录** - 查看回复内容和时间
- **互动查看** - 查看 Discourse Reactions 记录
- **点赞历史** - 回顾赞过的内容
- **🔍 搜索功能** - 支持标题/标签搜索

</td>
<td>

### 🏪 LD 士多

- **网页版快捷入口** - 面板内一键跳转 LD 士多网页版
- **新标签页打开** - 保持当前论坛页面不受影响
- **与主脚本分离** - 士多功能由独立站点持续迭代
- **入口保留** - 继续保留面板中的士多按钮
- **使用更稳定** - 避免内嵌面板带来的兼容问题

</td>
</tr>
<tr>
<td>

### 🔑 CDK 面板

- **用户信息** - 头像、昵称、信任等级、CDK 分数
- **领取记录** - 查看已领取的 CDK 项目
- **项目详情** - 名称、描述、剩余数量、领取要求
- **一键复制** - 快速复制 CDK 内容
- **瀑布流加载** - 流畅的数据加载体验

</td>
<td>

### 🎫 反馈工单

- **便捷反馈** - 用户信息区一键提交工单
- **多种类型** - 功能建议 / BUG 反馈
- **双向沟通** - 支持用户与管理员回复
- **未读提醒** - 新回复红点提示

</td>
</tr>
</table>

---

## 🌐 支持站点

|     站点     | 信任级别 | 阅读统计 | 云同步 | 排行榜 |
| :----------: | :------: | :------: | :----: | :----: |
| **Linux.do** |    ✅    |    ✅    |   ✅   |   ✅   |
| **IDCFlare** |    ✅    |    ✅    |   ✅   |   ✅   |

> 两站点功能完全一致，独立 OAuth 认证，数据互不干扰

---

## 📱 全平台兼容

### 响应式设计

- **大屏优化** (≥1920px) - 面板宽度 340px，字体放大
- **中等屏幕** (≤768px) - 智能右对齐，280px 宽度
- **小屏设备** (≤480px) - 精简布局，260px 宽度
- **超矮屏** (≤500px) - 自动隐藏非必要元素

### 移动端支持

- ✅ 触摸拖拽移动面板
- ✅ 折叠状态下也可拖动
- ✅ 自适应字体和间距
- ✅ 优化的点击区域

---

## 🎨 UI/UX 设计

### 全新视觉体验

- 🎉 **100%完成度庆祝** - 进度达成时礼炮撒花动画
- ✨ **等级徽章动效** - 悬浮 360° 翻转 + 渐变流动
- 🌈 **等级专属配色** - Lv1 灰/Lv2 蓝/Lv3 紫青/Lv4 金橙红
- 🎨 **玻璃拟态设计** - 毛玻璃效果 + 发光边框
- 💫 **微交互动画** - 悬浮上浮/弹性缩放/阴影增强

### 主题系统

- 🌙 **深色主题** - 深邃背景 + 玻璃卡片
- ☀️ **浅色主题** - 透明白色系 + 优雅阴影
- 🔄 **一键切换** - 自动记忆用户偏好

---

## 🔐 安全与隐私

| 特性                | 说明                         |
| ------------------- | ---------------------------- |
| ✅ **本地存储**     | 数据存储在浏览器，不强制上传 |
| ✅ **OAuth 授权**   | 使用官方账号安全登录         |
| ✅ **XSS 防护**     | 前后端完整输入验证和转义     |
| ✅ **SQL 注入防护** | 统一使用参数化查询           |
| ✅ **自主选择**     | 云同步/排行榜可选参与        |
| ✅ **随时退出**     | 可退出排行榜或注销登录       |
| ✅ **数据隔离**     | 多账号/多站点独立存储        |

---

## ⚡ 快速开始

### 1. 安装脚本管理器

| 浏览器         | 推荐扩展     | 安装链接                                                                                               |
| -------------- | ------------ | ------------------------------------------------------------------------------------------------------ |
| Chrome/Edge    | Tampermonkey | [Chrome 商店](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo?hl=zh-CN&utm_source=chrome-ntp-launcher) |
| Firefox        | Tampermonkey | [Firefox 商店](https://addons.mozilla.org/zh-CN/firefox/addon/tampermonkey/)                           |
| Safari (macOS) | Tampermonkey | [App Store](https://apps.apple.com/us/app/tampermonkey/id1482490089)                                   |
| Safari (iOS)   | Stay         | [App Store](https://apps.apple.com/app/stay-for-safari/id1591620171)                                   |

### 2. 安装脚本

| 安装方式           | 说明               | 链接                                                                                            |
| ------------------ | ------------------ | ----------------------------------------------------------------------------------------------- |
| 🚀 **GitHub 直装** | 最新版本，即时更新 | [**点击安装**](https://raw.githubusercontent.com/caigg188/LDStatusPro/main/LDStatusPro.user.js) |
| 📦 **GreasyFork**  | 备用源，自动同步   | [GreasyFork 页面](https://greasyfork.org/zh-CN/scripts/558575-ldstatus-pro)                     |

### 3. 开始使用

- 访问 [Linux.do](https://linux.do) 或 [IDCFlare](https://idcflare.com)
- 面板自动显示在页面
- 点击登录启用云同步和排行榜
- 通过面板中的「士多」入口在新标签页打开 LD 士多网页版

---

## 📊 阅读等级系统

|   等级   | 图标 |     区间     | 颜色 |
| :------: | :--: | :----------: | :--: |
|  刚起步  |  🌱  |  0-30 分钟   | 灰色 |
|  热身中  |  📖  |  30-90 分钟  | 蓝色 |
| 渐入佳境 |  📚  | 90-180 分钟  | 绿色 |
| 沉浸阅读 |  🔥  | 180-300 分钟 | 黄色 |
| 深度学习 |  ⚡  | 300-450 分钟 | 橙色 |
| LD 达人  |  🏆  | 450-600 分钟 | 紫色 |
| 超级水怪 |  👑  |   600+分钟   | 粉色 |

> 💡 管理员可在后台「系统设置」中自定义等级区间和名称

---

## 🛠️ 本仓库范围

本仓库只含前端三件套。后端、管理面板、安全服务、观测平台是独立仓库。

```
LDStatusPro/
├── LDStatusPro.user.js    # Tampermonkey 脚本（主 API：api1）
├── ld-store/              # LD 士多 Web（Vue 3 + Vite 8）→ https://ldcstore.com/
└── website/               # 产品官网（React 19 + Vite 7）→ https://ldspro.qzz.io/
```

| 前端 | 调用 |
|---|---|
| 用户脚本 | `https://api1.ldspro.qzz.io`（OAuth / 阅读 / 排行榜 / 工单） |
| 士多 Web | auth → api1；业务 → api2；图床 → api |
| 官网 | 首页静态文案；年报走 `https://api.ldspro.qzz.io` |

### 技术栈

- **用户脚本**: 原生 JavaScript，markdown-it 与 DOMPurify 在构建时嵌入，无运行时 CDN 依赖；版本以脚本元数据为准
- **士多 Web**: Vue 3.5 + Vite 8 + Pinia + Vue Router 4 + Tailwind 3.4
- **官网**: React 19.2 + TypeScript + Vite 7.2 + Tailwind CSS 4 + Framer Motion；首页不走 CMS API
- **认证**: 用户 OAuth 由 api1 签发 JWT；管理面板不在本仓

### 性能优化

- LRU 缓存历史数据聚合
- 批量写入合并存储操作
- API 响应缓存 + 请求去重 + 数据缓冲
- 异步渲染避免 UI 阻塞
- 指数退避重试机制
- 全局请求队列防止 429

---

## 📋 更新日志

### v3.9.0.17

- 收藏夹改为左侧纵向索引栏 + 右侧紧凑卡片：移除顶部「收藏夹」标题、说明和「新建收藏夹」大按钮，打开即显示内容；点左栏直接切换收藏夹，不再经过目录页。
- 每条收藏重新整理标题、摘要、板块、标签、收藏夹和时间；窄屏下保留纵栏，面板更窄时自动收成顶部横向索引条。搜索框在论坛的全局 input 样式下保持垂直居中。
- 收藏夹结构加入云同步：文件夹、重命名、删除和条目归属会随账户同步到其他设备；未登录时仍只保存在本机。跨站与账号隔离，删除使用墓碑防止旧设备复活。
- 批量选择、全选、移动、取消收藏和撤销保持可用；选择模式操作条固定在面板底部。

### v3.9.0.16

- 收藏夹改版为「书架式」：先从「收藏夹」目录进入（全部收藏 / 未整理 / 我的收藏夹），可随时新建、重命名、删除；删除收藏夹不会取消论坛收藏，内容会回到「未整理」。
- 每条收藏的收藏夹标签可直接「移动到…」：目标面板可搜索、可现场新建收藏夹；支持批量选择、全选与撤销。收藏夹只保存在本机。
- 搜索改为全量搜索（服务端 `q=`）并显示真实总数；列表沿用服务端默认 20 条/页，滚动到底部自动加载下一页。未整理和收藏夹按需翻页，不再一次请求全部分页；搜索翻页持续带 `q`，导出时才补全剩余页。
- 「取消论坛收藏」与「移出收藏夹」分开：前者收进 `⋯` 菜单并需要确认，不影响本机收藏夹。

### v3.9.0.15


- 插件默认使用 ldcstore.com 下的三个 API。旧地址继续提供服务。脚本管理器若提示新增域名权限，请确认域名后允许访问。

### v3.9.0.14

- 插件只在登录受限时显示封禁卡，并在页面恢复可见或处罚到期时重新核对账号状态。
- 士多同步各项限制的独立期限，切换账号时清除上一会话的限制提示。

### v3.9.0.13

- 账号被平台封禁时不再被当成"登录失效"：保留登录态，面板直接说明封禁原因与到期时间，历史阅读数据不受影响。
- 封禁解除后无需重新登录或刷新页面，面板会自动恢复。

### v3.9.0.12

- 面板支持从四条边和四个角调整大小；桌面端可拖宽至视口边距，双击任意手柄恢复默认尺寸，旧尺寸配置继续按内容自适应高度。
- 修复应用广场及其他 iframe 内重复启动面板的问题，保留 CDK iframe 桥接。
- 修复内嵌构建缩进破坏 Markdown、代码块与 AI 提示词的问题，并在构建时阻止此类内容失真。
- 改善话题导出的引用署名、任务列表、表格对齐、公式、视频链接、图片说明和上下标；导出文档中的标题与用户信息按字面保留。
- 感谢 [@lulavc7221](https://github.com/lulavc7221) 的贡献（[#105](https://github.com/caigg188/LDStatusPro/pull/105)、[#106](https://github.com/caigg188/LDStatusPro/pull/106)、[#107](https://github.com/caigg188/LDStatusPro/pull/107)）。

### v3.9.0.11

- 修复旧登录请求返回认证错误时清除新会话的问题，隔离同标签页重登与多标签页共享登录态。
- 士多图床认证错误不再使商城全站退出；图床凭据由商城服务校验，各服务保持独立密钥。

### v3.9.0.10

- 修复设备时钟偏差导致有效授权码被误拒绝的问题，商城与插件均由服务端判断授权码是否过期。
- 改善旧客户端升级提示和授权失败恢复；过期或已使用的授权码需要重新发起登录。

### v3.9.0.9

- 登录回调改为绑定浏览器的一次性授权码，移除 URL 中的 JWT，并严格校验回跳来源。
- 配合后端登录密钥隔离升级：请更新插件后重新登录；账号资料、订单与余额保留。

### v3.9.0.8

- 新增可选的 English (US) 脚本界面，覆盖面板、设置、阅读与趋势、排行榜、工单、LDC/CDK、AI 工具及导出界面。
- 默认仍为简体中文。在「⚙️ 设置 → 🌐 界面语言」选择 English (US)，再点击「Reload page to apply」刷新生效；语言偏好按站点保存在本地。
- 切换语言前会保存偏好，刷新应用时检查进行中的总结、追问、导出及未保存的相关表单；论坛原文、用户内容和 AI 输出不会自动翻译。
- 修复设置菜单在窄面板和较大字号下的文字裁切，并补充 AI 连接失败排查说明。
- English interface: open **⚙️ Settings → 🌐 界面语言 (Language) → English (US)**, then click **Reload page to apply**.
- 感谢 [@lulavc7221](https://github.com/lulavc7221) 对英语支持、菜单修复与文档的贡献（[#97](https://github.com/caigg188/LDStatusPro/pull/97)、[#98](https://github.com/caigg188/LDStatusPro/pull/98)、[#99](https://github.com/caigg188/LDStatusPro/pull/99)）。

### v3.9.0.7

- 导出与 AI 总结共用按真实楼层读取的内容缓存、串行节流及可取消的退避等待。
- 修复图片原图选择、跨域嵌图和完整性报告，改善 HTML、Markdown 与打印 PDF 的富文本排版。
- AI 改用脚本管理器后台请求，支持 HTTP 本地 OpenAI 兼容服务、可选密钥与连接检查。
- 增加长帖分段汇总、停止与失败重试复用，保留部分结果与来源楼层；升级安全 Markdown 渲染。
- 保留旧配置与历史；新历史记录站点、范围、模型和完成状态。详见 [使用说明](./DOCS.md#帖子导出与-ai-总结)。

### v3.9.0.6

- 加固 CDK/LDC 桥接：URL 必须是 https、精确 origin、路径在 `/api/` 下，父页和桥接页双侧校验
- 吃瓜 Markdown 先转义再排版，链接只允许 http(s)，避免模型输出 XSS
- 热路径调试日志改走 `Logger`，不再把 OAuth 与升级数据打到控制台
- 去掉面板全选择器 `transition`；LDC 心跳改为 5 秒，有 GM 监听时不再 500ms 轮询
- 安全纯函数抽到 `src/core/sanitize.mjs`，嵌入 `SafeDom`，可用 `npm test` 回归

### v3.9.0.3

- 脚本元数据版本 `3.9.0.3`。近期变更主要在 `ld-store`（退款、公告、卖家 Telegram、checkout、图床鉴权），见 git log。

### v3.9.0.0

- 修复 LDC 积分面板打开后概览页和记录页卡死的问题，补回缺失的请求、渲染与关闭逻辑
- 修复 LDC 面板右上角刷新、关闭按钮无响应的问题
- 修复 LDC 记录页连续触发自动加载请求的问题，恢复为滚动到底部时按页加载
- 修复 LDC 记录筛选载荷，类型筛选改为 `types` 数组并校正时间范围请求边界
- 完善 LDC 交易类型、收支方向与状态展示，新增在线流转、社区划转、商户分发的方向判断

### v3.8.8.9

- 🔧 修复升级要求目标值偶发显示为 `0` 的问题，补强 connect 页面目标值解析
- 🪪 排行榜与用户头像新增字母头像兜底，远程头像失败时自动退避
- 🏪 移除脚本内嵌士多逻辑，保留入口并改为在新标签页打开网页版
- ✨ 恢复最小化图标的原设计与动画，同时提升渲染兼容性和稳定性
- 📘 README 同步更新安装链接、版本号与士多使用说明

### v3.5.4.x 🏪 LD 士多

**🏪 虚拟物品兑换信息中心**

- 💳 **LDC 积分兑换** - 使用 LDC 积分兑换虚拟物品和服务
- 📦 **CDK 自动发放** - 兑换成功后自动获取卡密，支持一键复制
- 👤 **商家入驻** - 绑定 LDC 账户发布兑换信息
- 📋 **订单追踪** - 查看兑换记录和状态
- 🔑 **CDK 管理** - 商家可批量添加、查看、复制 CDK

**🛡️ 安全加固**

- 🔒 XSS 防护增强 - 修复弹窗对话框中名称未转义的风险
- 🔐 CDK 竞态修复 - 使用原子 UPDATE 操作解决高并发问题
- 💉 SQL 注入防护 - 统一使用参数化查询

**🎨 UI/UX 优化**

- 🖼️ 详情页优化 - 图片 16:9 比例，描述区高度增加
- 📜 列表滚动记忆 - 返回列表时恢复滚动位置
- ⚠️ 拒绝/下架原因显示 - 我的发布中显示拒绝或下架原因

---

### v3.5.2.x 🔑 CDK 面板 & 请求优化

**🔑 新增 CDK 面板**

- 在 cdk.linux.do 页面集成 CDK 面板
- 查看用户信息、领取记录、项目详情

**⚡ 请求优化**

- 🚦 全局请求队列 - 300ms 最小间隔防止 429
- ⏱️ 429 限流冷却 - 2 分钟内不再发起新请求
- 💬 错误提示优化 - 智能识别错误类型，友好提示

---

### v3.5.0.x 🎉 核心功能

**✨ 吃瓜助手**

- 🍉 AI 帖子总结 / 📜 历史记录 / ✏️ 自定义提示词 / 💬 追问对话

**📋 我的活动**

- 📖 已读 / ⭐ 收藏 / 💬 回复 / ❤️ 赞过 / 📝 我的话题 / 🔍 搜索

**🍟 LDC 积分**

- 💰 积分余额 / 📊 7 日统计 / 📈 当日预估 / ❤️ 赞赏支持

[查看完整更新日志](./update_log.md)

---

## ❓ 常见问题 (FAQ)

<details>
<summary><b>❗ 面板不显示怎么办？</b></summary>

如果安装脚本后面板没有显示，请按以下步骤排查：

1. **启用浏览器开发者模式**

   - Chrome/Edge: 打开 `chrome://extensions/`，开启右上角「开发者模式」
   - Firefox: 打开 `about:debugging`，无需额外设置

2. **检查油猴扩展设置**

   - 点击 Tampermonkey 图标 → 管理面板
   - 找到 LDStatus Pro 脚本，确保已启用（开关为开启状态）
   - 进入「设置」→ 确保「允许用户脚本访问的权限」设置正确

3. **刷新页面**
   - 完成上述设置后，刷新 Linux.do 或 IDCFlare 页面
   - 面板应该会出现在页面

> 💡 如果仍然不显示，尝试禁用其他可能冲突的扩展后重试

</details>

<details>
<summary><b>🦊 Firefox 浏览器登录失败怎么办？</b></summary>

部分 Firefox 用户可能因隐私设置导致 OAuth 登录失败（授权成功但面板无更新）。请尝试以下排查步骤：

1. **检查增强型追踪保护**

   - 打开 `about:preferences#privacy`
   - 如果设置为「严格」，尝试改为「标准」

2. **检查容器标签页** (如使用 Multi-Account Containers 扩展)

   - 确保授权弹窗和主页面在**同一个容器**中
   - 或暂时在「无容器」的普通标签页中登录

3. **检查第三方 Cookie 设置**
   - 确保没有完全禁用第三方 Cookie
   - 可在 `about:preferences#privacy` → 「Cookie 和网站数据」中检查

> 💡 Chrome、Edge 等浏览器通常不会有此问题

</details>

<details>
<summary><b>📊 阅读时间为什么不增加？</b></summary>

- 脚本检测鼠标移动、滚动、点击等活动
- **60 秒无操作**会自动暂停计时
- 恢复操作后会继续计时
</details>

<details>
<summary><b>☁️ 云同步数据会覆盖本地数据吗？</b></summary>

- 云同步采用**取较大值合并**策略
- 同一天的数据，保留本地和云端中的较大值
- 收藏夹结构按条目更新时间合并；删除记录使用墓碑，旧设备不会把已删收藏夹复活
- 不会丢失任何已记录的阅读时间
</details>

<details>
<summary><b>🏪 如何打开 LD 士多？</b></summary>

1. 打开脚本面板中的「士多」入口
2. 脚本会在新标签页打开 LD 士多网页版
3. 当前 Linux.do / IDCFlare 页面会保持不变
4. 如果浏览器拦截了新标签页，请允许弹窗后重试
</details>

---

## ⭐ Star History

<a href="https://star-history.dera.page/#caigg188/LDStatusPro&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=caigg188/LDStatusPro&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://star-history.dera.page/svg?repos=caigg188/LDStatusPro&type=Date" />
   <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=caigg188/LDStatusPro&type=Date" />
 </picture>
</a>

---

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

- 🐛 [报告问题](https://github.com/caigg188/LDStatusPro/issues)
- 💡 [功能建议](https://github.com/caigg188/LDStatusPro/issues)
- 📖 [详细文档](./DOCS.md)
- 🔧 [CI / CD](./CI.md)：推送跑检查，Pages 生产发布是手动的

---

## 📄 许可证

MIT License - 自由使用、修改和分发

---

<div align="center">

**Made with ❤️ for Linux.do Community**

[GitHub](https://github.com/caigg188/LDStatusPro) · [安装脚本](https://raw.githubusercontent.com/caigg188/LDStatusPro/main/LDStatusPro.user.js) · [反馈问题](https://github.com/caigg188/LDStatusPro/issues)

**⭐ 如果有帮助，请给个 Star！**

</div>
