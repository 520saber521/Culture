# 后端模块规约（`apps/api`）

本规约适用于 `apps/api/` 下的 Hono HTTP 层、本地开发模式后端、AI 生图编排、内容审编模块、运维脚本与测试套件。数据库迁移与 Edge Function 规约另见 [supabase/AGENTS.md](supabase/AGENTS.md)。

---

## 1. 架构与入口边界

- **多运行时共享同一 Hono 实例**：
  - `src/app.js`：正式环境核心应用（依赖 Supabase + 可选 Upstash Redis）。
  - `src/index.js`：Node.js 生产服务入口（`@hono/node-server`）。
  - `api/index.js`：Vercel Serverless 入口。
  - `src/worker.js`：Cloudflare Workers 入口（**禁止在 `app.js` 及被其导入的模块中使用 Node 专属 API 如 `node:fs`，以保证 Edge/Worker 兼容**）。
- **本地零配置开发后端**：
  - `src/local-app.js` + `src/local-index.js`：持久化至被 Git 忽略的 `.local-data/data.json` 与 `.local-data/images/`，写入必须使用「写临时文件 → `renameSync` 原子替换」策略。
  - 本地模式仅用于开发与测试，绝不可由 `api/index.js` 或 `src/worker.js` 加载。
- **共享纯逻辑模块（双端必须复用）**：
  - `src/lib.js`：环境变量 `env()`、Supabase/Redis 客户端、限流 `rateLimit()` / `releaseRateLimit()`、统一响应 `ok()` / `fail()`、`jsonObject()`、`pageParams()`、`usernameEmail()`、`AppError`。
  - `src/editorial.js`：七类内容字段白名单（`adminContent`）、`cleanContent()`（`sanitize-html`）、`editorialBody()`、审编状态流转 `transition()`、举报与角色变更校验。
  - `src/passport.js`：十三市护照键集合 `passportKeys` 与 `validateMarks()`。
  - `src/image-generation.js` + `src/image-agent-memory.js` + `src/cultural-knowledge.js` + `src/carrier-layouts.js` + `src/image-review-stats.js` + `src/generation-response.js`：AI 视觉画室编排、工艺知识注入、载体版式、视觉自检与成本估算。

---

## 2. 核心开发约束

1. **双端行为一致**：新增或修改任何业务路由、字段校验、错误码或审核逻辑时，**必须同时更新 `src/app.js` 与 `src/local-app.js`**，并在 `test/` 中提供对应测试。
2. **输入校验与响应契约**：
   - 所有 POST/PUT/PATCH 请求体必须先经 `jsonObject(c)` 解析，再用 `zod` 严格校验（`z.strictObject` 或明确 schema）；畸形 JSON 与类型错误一律返回 400，不得抛出未捕获 500。
   - 所有分页必须使用 `pageParams(c)`，自动过滤 `Infinity`、小数、负数与整数溢出并限制单页上限 100。
   - 统一使用 `ok(c, data, message)` 与 `fail(c, status, message, code)` 输出 `{ code, message, data, timestamp }`。
3. **鉴权、审编分离与脱敏（`SEC-02`）**：
   - 写操作和私有数据读取必须在服务端校验身份与归属；`/api/admin/*` 响应头固定 `Cache-Control: private, no-store`。
   - 审编分离硬规则：记录的 `submitted_by` 与 `updated_by` **绝不允许**自行执行发布（`status=1`）或退回（`status=4`），管理员亦受此限制；发布前必须校验 `source_url`（HTTP/HTTPS）与非空 `license_note`。
   - 严禁向上游客户端透传数据库约束名、索引名或 Supabase Auth 原始错误（统一通过 `authFailure()` 与错误映射脱敏，仅在服务端日志打印脱敏错误码）。
   - 用户公开资料与后台用户列表严禁泄露邮箱、手机号、密码哈希或会话凭据。
4. **文件上传与批量签名（`PERF-01`）**：
   - 作品上传严格限制 ≤ 5 MB，必须通过 `validImageSignature()` 校验文件头魔数（JPG/PNG/WebP），不信任客户端 `Content-Type`；对象路径必须经 `workImagePath()` 或 `ownedPath()` 校验防止路径穿越。
   - 多条作品/历史记录返回图片链接时，正式模式必须经 `signStoragePaths()` 优先使用批量 `createSignedUrls` 避免 N+1 签发放大。
5. **AI 视觉画室安全与降级**：
   - `imageRequest()` 必须保持 `prompt` 1–2000 字符上限、Base64 参考图 ≤ 10 MB、外链仅允许 `https://` 且拦截 `localhost` / `127.*` / `10.*` / `192.168.*` / `172.16-31.*` 防止 SSRF。
   - 维持 `planWithFallback()` 三级降级链路（看图规划 → 文字规划 → 直接生成）与 `reviewImage()` 非阻塞策略；澄清问题（422）时必须释放限流/额度占位（`releaseRateLimit`）。
   - 局部编辑（`editRegion`）必须在拼接 `<bbox>` 前清除用户输入中自带的 `<bbox>` / `<point>` 标签，防止选区指令注入；`elementIds` 由服务端持有，不得暴露给规划模型改写。
   - 默认 `watermark: false`（可通过 `AI_IMAGE_WATERMARK=true` 开启模型角标水印），始终返回 `aiGenerated: true` 标识，记录调用次数、Token 与估算成本。

---

## 3. 禁止事项

- **禁止**在 `src/app.js` 及共享模块中硬编码 API Key、Supabase 凭据或跳过 `requireUser()` / `requireEditor()` / `requireReviewer()` 校验。
- **禁止**把本地 `local-app.js` 暴露给生产入口，或将 `.local-data/` 数据作为正式环境依赖。
- **禁止**使用字符串拼接构造 SQL 或跳过 `cleanContent()` 直接写入/输出新闻 HTML 正文。
- **禁止**在后台角色接口允许通过 HTTP 将用户提升为 `admin`（管理员授权仅允许通过可信服务端脚本 `npm run set-role` 执行）。

---

## 4. 常用命令与验证

在仓库根目录或 `apps/api/` 执行：

```bash
npm run check:api                         # 源码与运维脚本 node --check 语法校验
npm --prefix apps/api test                # 运行 apps/api/test/*.test.js 全量测试
node --test apps/api/test/app.test.js     # 定向运行单个后端测试文件
```

运维与验收脚本（在 `apps/api/` 目录执行，需明确环境与授权）：
- 本地管理员与清理：`npm run create-local-admin`、`npm run reset-local-password -- <用户名>`、`npm run cleanup-local-images`
- 正式环境运维：`npm run set-role -- <用户名> <editor|reviewer|admin|user>`、`npm run reset-password -- <用户名>`、`npm run cleanup-work-images`、`npm run smoke:formal`
- 后端质量审计：`node scripts/audit-backend.mjs local`（仅在独立隔离库才允许执行 `formal` 模式）
