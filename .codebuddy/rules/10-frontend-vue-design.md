---
alwaysApply: false
globs: "apps/web/src/**/*.{vue,js,css}"
description: "Vue 3 前端页面、江苏文创视觉规范、字体子集、路由鉴权与 API 请求封装约束。"
---

# 前端 Vue 3 与视觉规范规则

修改或新增 `apps/web/src/` 代码时，必须同时遵守 [apps/web/AGENTS.md](../../apps/web/AGENTS.md) 与 [docs/design/江苏文创视觉规范.md](../../docs/design/%E6%B1%9F%E8%8B%8F%E6%96%87%E5%88%9B%E8%A7%86%E8%A7%89%E8%A7%84%E8%8C%83.md)：

- **品牌与组件复用**：品牌名统一「江苏文创」；颜色/字阶取自 `src/styles/brand.css` CSS 变量；复用 `SiteNavigation.vue`、`BrandButton.vue`、`CulturePageState.vue`、`SiteFooter.vue`。
- **题签主按钮禁令**：胭脂红（`#AD2440`）实体底 + 细内框 + 毛笔字，禁止高光渐变、毛玻璃效果和厚重投影；首页首屏导航透明，其余页面实体底色。
- **毛笔字体子集核对**：新增使用 `--brand-display` 的静态标题/按钮文案时，必须检查 `public/fonts/display-characters.txt`、`chapter-characters.txt`、`profile-characters.txt`；动态文本（用户名、作品标题等）禁止使用毛笔子集字体。
- **统一请求与安全**：所有 API 请求通过 `src/utils/api/request.js`，复用并发共享的 `refreshSession()`；`v-html` 仅允许渲染经后端 `cleanContent()` 清洗后的新闻正文；作品上传失败后必须调用 `DELETE /api/works/upload` 清理孤立图片。
- **依赖边界**：禁止在常规 Vue 页面引入 `react`/`@react-three/*`/`leva` 或残留的 `echarts`/`maplibre-gl`；禁止把 `src/assets/atlas-originals/` 原始 PNG 打入生产构建包。
- **评审参照**：变更自查加载 [review/frontend-vue-design.md](../../review/frontend-vue-design.md)。
