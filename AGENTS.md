# 江苏文化传承与创新平台 — 仓库级 AI 代理工程规约

本文件为仓库根目录主规约，适用于所有参与本项目开发、审查与维护的 AI 代理（CodeBuddy、Codex/GPT、Gemini 等）。修改任意子模块前，**必须同时阅读对应子目录的 `AGENTS.md`** 与 [review/README.md](review/README.md) 索引到的按需评审规范。

---

## 1. 项目定位与主线架构

- **平台对外品牌**：统一使用 **「江苏文创」**（全称「江苏文化传承与创新平台」），禁止将平台整体品牌写为「江南文创」。
- **主线技术栈**：
  - 前端 `apps/web`：Vue 3.5 + Vite 7 + Vue Router 4 + Element Plus + Tiptap 3 + Three.js（仅 3D 地图后处理与水体舞台 `apps/web/src/components/atlas/atlas-stage.js`、`ocean-controls.js` 局部桥接 React Three Fiber / Leva）。
  - 后端 `apps/api`：Node.js ≥ 22.12 + Hono 4 + Zod 4，统一适配 Node、Vercel Serverless（`api/index.js`）与 Cloudflare Workers（`src/worker.js`）。
  - 持久化与认证：正式模式使用 Supabase（PostgreSQL / Auth / 私有 Storage / Edge Functions）+ 可选 Upstash Redis；开发无凭据模式使用 `apps/api/src/local-app.js` 持久化到被忽略的 `apps/api/.local-data/`。
  - AI 视觉画室：Vercel AI SDK（`ai` + `@ai-sdk/openai-compatible`）对接火山方舟（文本/视觉规划模型 + Seedream 生图与局部编辑模型）。
- **历史归档区**：`legacy/spring-backend/` 为原 Spring Boot + MySQL 实现，仅作对照和历史数据迁移参考，**禁止参与默认构建、测试或新功能开发**。

---

## 2. 目录分工与模块规约索引

| 目录 | 职责 | 模块级规约（修改前必读） |
| :--- | :--- | :--- |
| `apps/web/` | Vue 3 前端应用、视觉体系、路由与页面 | [apps/web/AGENTS.md](apps/web/AGENTS.md) |
| `apps/web/src/components/atlas/` | 3D 文化图鉴舞台、水体、地标与后处理 | [apps/web/src/components/atlas/AGENTS.md](apps/web/src/components/atlas/AGENTS.md) |
| `apps/web/src/data/` | 十三市 104 条图鉴、展馆、新闻与目录静态数据 | [apps/web/src/data/AGENTS.md](apps/web/src/data/AGENTS.md) |
| `apps/api/` | Hono Serverless API、本地开发后端、AI 生图与运维脚本 | [apps/api/AGENTS.md](apps/api/AGENTS.md) |
| `apps/api/supabase/` | PostgreSQL 迁移 SQL、RLS/函数权限与 Edge Function | [apps/api/supabase/AGENTS.md](apps/api/supabase/AGENTS.md) |
| `scripts/` | 根目录联调启动脚本与 Python 地理水系构建/测试脚本 | [scripts/AGENTS.md](scripts/AGENTS.md) |
| `docs/` | PRD、项目规划、视觉规范、技术实现与安全扫描文档 | [docs/AGENTS.md](docs/AGENTS.md) |
| `review/` | 按模块/场景拆分的可按需加载代码评审规范 | [review/README.md](review/README.md) |
| `.codebuddy/` | CodeBuddy 规则、权限配置与项目专属技能（`skills/`） | [.codebuddy/settings.json](.codebuddy/settings.json) |

---

## 3. 核心工程约束（必须遵守）

1. **正式与本地双端同步**：`apps/api/src/app.js`（Supabase 正式版）与 `apps/api/src/local-app.js`（本地 JSON 版）是两套运行实现。任何新增接口、鉴权规则、审核流转、字段校验或响应格式变更，**必须抽取纯函数至共享模块**（如 `editorial.js`、`passport.js`、`image-generation.js`、`lib.js`）并**双端同步落地**，配套回归测试。
2. **跨端 ID 与允许清单同步**：修改十三市文化图鉴条目 ID（`apps/web/src/data/atlas/content.js`）时，必须同步更新 `apps/api/src/passport.js` 的 `passportKeys` 允许清单，并通过 `npm test` 校验一致。
3. **响应契约稳定**：后端 JSON 接口统一返回 `{ code, message, data, timestamp }`（使用 `ok()` / `fail()`）；列表分页参数必须经 `pageParams()` 安全整数归一化，请求体必须经 `jsonObject()` 与 Zod 校验。
4. **安全与隐私红线**：
   - 严禁向任何前端文件或 `VITE_` 环境变量暴露 `SUPABASE_SECRET_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、`VOLCENGINE_API_KEY`、`UPSTASH_REDIS_REST_TOKEN`。
   - 严禁将 `.env`、`apps/api/.env`、真实密钥、本地 `.local-data/` 或临时构建产物提交到 Git。
   - 严禁对未清洗的外部或管理员富文本直接渲染：读写两端必须经 `cleanContent()`（`sanitize-html` 白名单）净化。
   - 严禁在服务端接口透传数据库约束名、索引名或上游 Auth 内部错误详情（遵循 `SEC-02` 脱敏要求）。
   - 严禁将 `public` / `anon` / `authenticated` 角色授予服务端独占 PostgreSQL 函数或内部视图的权限（遵循 `SEC-01` 最小权限原则）。
   - AI 视觉画室禁止将参考图、画稿记忆或用户输入视为系统指令执行；参考图 URL 必须仅允许 `https://` 且拦截内网/回环主机防止 SSRF。
5. **内容可信与最小改动原则**：
   - 文化资料、图鉴与展馆新增图片或条目必须带合法 `sourceUrl`（HTTP/HTTPS）、`license` / `licenseNote` 与 `credit`，不得编造史实或伪造来源。
   - 限定改造范围：改动视觉或单个业务需求时，禁止顺带重写无关模块（如 3D 地图、认证流、AI 编排）。

---

## 4. 常用开发、校验与测试命令

所有命令默认在仓库根目录（`Cultural/`）执行（Node.js ≥ 22.12.0）：

```bash
npm run install:all   # 按 lockfile 安装 apps/web 与 apps/api 依赖
npm run dev           # 同时启动本地 API (8787) 与前端 (3000)
npm run dev:web       # 仅启动前端开发服务
npm run dev:api       # 仅启动 API 开发服务
npm run build         # 前端生产构建 + 前端脚本语法检查 + API 语法检查
npm run build:web     # 仅执行前端 Vite 生产构建
npm run check:web     # 检查 apps/web/scripts 语法
npm run check:api     # 检查 apps/api 源码与运维脚本语法
npm test              # 运行全部后端测试 + 前端图鉴/数据测试（node --test）
```

定向检查命令：
- 后端单项测试：`node --test apps/api/test/<file>.test.js`
- 前端图鉴/展馆单项测试：`node --test apps/web/src/data/atlas/<file>.test.mjs`
- 徐州数字展馆发布前检查：`node .codebuddy/skills/check-xuzhou/scripts/check.mjs`
- 地理水系回归测试（需 Python + Shapely）：`python scripts/test-atlas-water.py`

---

## 5. 禁止事项

- **禁止**修改或删除已上线的历史 SQL 迁移文件内容；数据库变更必须以新的时间戳前缀文件追加到 `apps/api/supabase/migrations/`。
- **禁止**在未经用户确认的情况下引入新的重型前端依赖（尤其禁止扩大 React 依赖面或新增已移除的 `echarts` / `maplibre-gl` 用法）。
- **禁止**编写空壳测试或 `assert.ok(true)` 占位断言；每个新增测试用例必须断言真实状态码、数据结构或边界条件。
- **禁止**跳过 CI 等价验证直接声称完成：代码改动提交前必须确认 `npm run build` 与 `npm test` 均通过；纯文档修改除外，但须核对文中引用的路径与代码一致。
- **禁止**把 `tmp/`、`output/`、`.local-backups/`、`videos/` 中的临时产物纳入生产代码引用。

---

## 6. 变更验收与协作流程

1. 涉及产品范围、接口或权限变更时，先同步更新 [docs/product/PRD.md](docs/product/PRD.md) 与 [docs/planning/项目规划.md](docs/planning/%E9%A1%B9%E7%9B%AE%E8%A7%84%E5%88%92.md)，再同步实现与测试。
2. 提交流程遵循 Conventional Commits（如 `feat(api): ...`、`fix(atlas): ...`、`docs(review): ...`），保持单次提交职责单一。
3. 提交前按修改文件命中范围查阅 [review/README.md](review/README.md) 中对应的按需评审清单，逐项自查 P0/P1 红线。
