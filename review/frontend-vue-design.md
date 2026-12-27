# 前端 Vue 3、视觉规范与安全评审规范

> 适用范围：`apps/web/src/views/**`、`apps/web/src/components/**`（非 `atlas/`）、`apps/web/src/styles/**`、`apps/web/src/router/**`、`apps/web/src/utils/**`、`apps/web/package.json`
> 参考规约：[apps/web/AGENTS.md](../apps/web/AGENTS.md)、[docs/design/江苏文创视觉规范.md](../docs/design/%E6%B1%9F%E8%8B%8F%E6%96%87%E5%88%9B%E8%A7%86%E8%A7%89%E8%A7%84%E8%8C%83.md)

---

## 检查清单与判定标准

| 编号 | 级别 | 检查项 | 合格判定标准 |
| :---: | :---: | :--- | :--- |
| `FE-01` | P1 | 品牌命名与视觉令牌复用 | 对外平台名称严格为「江苏文创」（非「江南文创」）；颜色与字体优先引用 `src/styles/brand.css` CSS 变量（`--brand-red`、`--brand-paper`、`--brand-ink` 等），主操作复用 `BrandButton.vue`，禁止渐变高光/毛玻璃/厚重阴影 |
| `FE-02` | P1 | 毛笔字体子集覆盖 | 凡在静态标题/按钮使用 `--brand-display`（`jiangnan-display.woff2` 子集），新增汉字均已在 `public/fonts/*-characters.txt` 覆盖；用户名、作品名等动态文本绝不使用该子集字体 |
| `FE-03` | P0 | `v-html` 与 XSS 防护 | 仅允许对后端 `cleanContent()` 白名单清洗后的新闻正文使用 `v-html`；用户评论、昵称、搜索词、作品描述等一律使用双大括号文本插值 `{{ }}` |
| `FE-04` | P0 | 前端环境变量与密钥隔离 | 前端源码与 `.env.*` 中仅允许 `VITE_API_BASE_URL` 等公开配置，严禁出现 `SUPABASE_SECRET_KEY`、`VOLCENGINE_API_KEY`、`UPSTASH_REDIS_REST_TOKEN` 等服务端密钥 |
| `FE-05` | P1 | API 封装与 Token 并发刷新 | 网络请求统一通过 `src/utils/api/request.js`；复用 `pendingRefresh` 并发锁处理 401 令牌轮换；`FormData` 上传不手动设置 `Content-Type` |
| `FE-06` | P1 | 路由守卫与 `?id=` 深链恢复 | 需登录路由（`/profile`、`/profile/recovery`、`/admin`、`/admin/news`）均标记 `meta.requiresAuth: true`；专题与图库详情页通过 `?id=` 刷新后仍可正确打开且兼容静态 ID 与数字 ID |
| `FE-07` | P1 | 上传失败清理与空/错态反馈 | 作品上传限制 JPG/PNG/WebP 且 ≤ 5 MB，页面提示勿传私密照片；图片上传成功但保存作品失败时必须调用 `DELETE /api/works/upload` 清理孤立文件；空态/加载/报错均真实反馈（复用 `CulturePageState.vue`），无虚假成功提示 |
| `FE-08` | P2 | 响应式布局与导航边界 | 320px、390px、768px、1366px、1440px 下无横向溢出；导航栏按钮不超出右边界；首页首屏透明导航、其他页面实体底色 |
| `FE-09` | P2 | 依赖边界与大资源卫生 | 不在普通 Vue 页面引入 `react`/`@react-three/*`/`leva`；不引入未使用的重型依赖（如残留 `echarts`/`maplibre-gl`）；不直接 `import` `src/assets/atlas-originals/` 原始 PNG |

---

## 正反示例

### 示例 1：富文本与用户输入渲染（`FE-03`）

```html
<!-- ❌ 不合格：将用户提交的评论/作品说明直接交给 v-html -->
<div class="comment-body" v-html="comment.content"></div>

<!-- ✅ 合格：用户文本始终走文本插值；仅后端 cleanContent() 清洗后的新闻正文使用 v-html -->
<p class="comment-body">{{ comment.content }}</p>
<article class="news-rich-body" v-html="sanitizedNewsHtml"></article>
```

### 示例 2：作品上传后创建失败回滚（`FE-07`）

```js
// ❌ 不合格：saveWork 失败后遗留 Storage 孤立图片
const uploaded = await uploadWorkImage(file)
await createWork({ title, imagePath: uploaded.data.path })

// ✅ 合格：保存失败主动调用 DELETE 清理未关联图片
const uploaded = await uploadWorkImage(file)
try {
  await createWork({ title, imagePath: uploaded.data.path })
} catch (err) {
  await deleteUploadedWorkImage(uploaded.data.path).catch(() => {})
  throw err
}
```
