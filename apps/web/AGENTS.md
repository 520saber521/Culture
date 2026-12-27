# 前端模块规约（`apps/web`）

本规约适用于 `apps/web/` 下的全部 Vue 3 页面、组件、样式、路由、工具与构建配置。子目录 [src/components/atlas/AGENTS.md](src/components/atlas/AGENTS.md) 与 [src/data/AGENTS.md](src/data/AGENTS.md) 包含更细粒度的领域约束，修改对应目录时须一并遵守。

---

## 1. 目录职责边界

- `src/views/`：20 个路由级业务视图（首页、非遗、十三城展馆、文化护照、画室工作台、公共图库、创作发布、个人中心、登录/找回、统一后台与新闻编辑台）。
- `src/components/`：跨页面复用组件（导航 `SiteNavigation.vue`、页脚 `SiteFooter.vue`、题签主按钮 `BrandButton.vue`、全局搜索 `GlobalSearchModal.vue`、文创样机 `MockupPreviewModal.vue`、局部重绘画板 `ArtworkEditBoard.vue`、3D 图鉴 `CulturalAtlas.vue` 及 `atlas/` 子模块）。
- `src/router/index.js`：统一路由表、动态展馆路由生成（由 `src/data/atlas/pavilions.js` 驱动）、`meta.requiresAuth` 守卫与页面标题同步。
- `src/utils/`：API 封装（`api/request.js` 等）、文化护照状态与导出（`culturePassport.js`、`passportPrint.js`、`usePassport.js`）、详情路由钩子（`useDetailRoute.js`）、常量/存储/辅助函数。
- `src/styles/`：全局品牌变量 `brand.css` 与章节/后台/展馆专题样式。
- `src/directives/mediaGuard.js`：媒体加载失败保护指令。
- `vite.config.js`：Vite 7 配置与自定义 `splitAtlasWaterGeometry` 水系无损压缩分片构建插件。

---

## 2. 视觉与品牌强约束

修改或新增页面视觉、导航、按钮、表单时，先阅读 [江苏文创视觉规范](../../docs/design/%E6%B1%9F%E8%8B%8F%E6%96%87%E5%88%9B%E8%A7%86%E8%A7%89%E8%A7%84%E8%8C%83.md)：

- 对外平台品牌统一使用 **「江苏文创」**，禁止使用「江南文创」。
- 优先复用 `src/styles/brand.css` 中的语义变量（`--brand-paper`、`--brand-ink`、`--brand-red`、`--brand-line` 等）、`src/components/SiteNavigation.vue` 与 `src/components/BrandButton.vue`。
- 主按钮沿用毛笔字、细内框、胭脂红（`#AD2440`）实体底、分隔箭头的题签样式；**禁止高光渐变、毛玻璃效果与厚重投影**。
- 首页轮播首屏导航保持透明，其余区域及页面使用实体底色；导航栏在 320px–1440px 宽度下不得溢出右边界。
- **毛笔字体子集校验**：本地 `public/fonts/jiangnan-display.woff2` 是 Ma Shan Zheng 的字符子集（非完整字库）。新增毛笔标题或按钮文案时，必须核对 `public/fonts/display-characters.txt`、`chapter-characters.txt`、`profile-characters.txt` 是否覆盖新增字符；动态内容（用户名、作品标题等）禁止使用毛笔子集字体，必须走常规字体。
- 遵循“文案精简与留白”原则，不堆砌重复解释标题或按钮含义的冗余副标题；图片容器保留原始比例或固定占位防止布局抖动。

---

## 3. 路由、接口与安全约定

- **API 请求统一走 `src/utils/api/request.js`**：
  - 复用内置 `Authorization: Bearer <token>` 注入与并发共享的 `refreshSession()` 轮换刷新逻辑，禁止在业务页面中绕过 `request.js` 自行拼接刷新流程或硬编码后端域名。
  - 上传 `FormData` 时不要手动覆盖 `Content-Type`（`request.js` 已自动删除默认值以让浏览器生成 boundary）。
  - 仅允许使用 `VITE_API_BASE_URL` 环境变量（开发默认 `http://localhost:8787/api`，生产默认 `/api`）；严禁在前端引入任何后端私钥。
- **详情直达与 URL 参数**：
  - 专题与图库详情使用 `?id=` 直达并可刷新恢复（复用 `useDetailRoute.js`），静态目录 ID 在前端解析，数字 ID 走后端详情接口。
  - 图鉴直达遵循 `?atlas=1&city=<id>&item=<id>&theme=<id>`，从图鉴进入 `/design` 画室必须透传 `atlasItemId`。
- **富文本与上传安全**：
  - 渲染 `v-html` 的位置（如新闻详情）仅允许展示已经后端 `cleanContent()` 清洗后的正文，禁止将用户评论、昵称或未经清洗的 HTML 直接塞入 `v-html`。
  - 作品上传组件必须在交互侧提示单文件 ≤ 5 MB、仅 JPG/PNG/WebP、避免上传私密照片，并在作品记录创建失败时调用 `DELETE /api/works/upload` 回收已上传的孤立图片。

---

## 4. 禁止事项

- **禁止**在视觉改造或样式统一任务中顺带重写 3D 地图、城市页面逻辑、AI 生图状态机或认证守卫。
- **禁止**在常规 Vue 页面中新增 `react` / `@react-three/*` / `leva` 依赖引用（它们仅限 `src/components/atlas/` 内部受控桥接）；禁止使用待清理的 `echarts`、`maplibre-gl`。
- **禁止**把 `src/assets/atlas-originals/` 中的原始大图打入前端构建产物；线上资源统一走 `public/images/` 压缩 WebP。
- **禁止**对无后端支撑的交互展示虚假成功提示（必须真实反馈加载态、空态与错误态，复用 `CulturePageState.vue`）。

---

## 5. 构建与校验命令

在仓库根目录执行：

```bash
npm run build:web                                                # Vite 生产构建（含水系几何分片）
npm run check:web                                                # 校验 apps/web/scripts 语法
node --test apps/web/src/data/*.test.mjs apps/web/src/data/atlas/*.test.mjs  # 前端数据与图鉴测试
```

更新共享设计语言时同步更新 [docs/design/江苏文创视觉规范.md](../../docs/design/%E6%B1%9F%E8%8B%8F%E6%96%87%E5%88%9B%E8%A7%86%E8%A7%89%E8%A7%84%E8%8C%83.md)；纯文档修改无需额外执行业务测试。
