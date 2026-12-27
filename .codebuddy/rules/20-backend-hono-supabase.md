---
alwaysApply: false
globs: "apps/api/**/*.{js,mjs,ts,sql}"
description: "Hono API 双端同步、Edge 运行时兼容、审编分离、Supabase RLS 与 SQL 迁移安全规范。"
---

# 后端 Hono API 与 Supabase 数据库规则

修改 `apps/api/` 代码或 SQL 迁移时，必须同时遵守 [apps/api/AGENTS.md](../../apps/api/AGENTS.md) 与 [apps/api/supabase/AGENTS.md](../../apps/api/supabase/AGENTS.md)：

- **Edge 兼容与双端一致**：`src/app.js` 及其依赖禁止引入 `node:fs`、`node:child_process` 等 Node 专属模块以兼容 Cloudflare Workers / Vercel；业务路由改动必须同步更新 `src/app.js` 与 `src/local-app.js` 并复用 `editorial.js`、`passport.js`、`lib.js`。
- **输入校验与响应契约**：请求体经 `jsonObject(c)` + `zod` 校验；分页经 `pageParams(c)` 安全整数化；响应统一使用 `ok()` / `fail()`；错误映射脱敏（`SEC-02`），绝不泄露表名、索引名或上游 Auth 原始报错。
- **权限与审编分离**：`/api/admin/*` 设置 `Cache-Control: private, no-store`；发布与退回经 `editorial.js` 的 `transition()` 强制禁止 `submitted_by`/`updated_by` 自审并核验 `source_url` 与 `license_note`；角色变更接口严禁授予 `admin`。
- **批量签名与本地清理**：列表图片签名走 `signStoragePaths()` 优先批量 `createSignedUrls`（`PERF-01`）；本地删除作品/评论同步清理关联互动关系（`DATA-01`）。
- **SQL 迁移红线**：只追加新时间戳迁移、不改历史迁移；所有业务表启用 RLS；服务端独占函数与视图必须显式 `revoke all ... from public, anon, authenticated; grant ... to service_role;` 且函数固定 `set search_path = public`（`SEC-01`）；敏感管理动作与 `operation_logs` 置于同一事务并使用行锁。
- **评审参照**：API 变更加载 [review/backend-hono-api.md](../../review/backend-hono-api.md)，SQL/Edge Function 变更加载 [review/database-supabase-sql.md](../../review/database-supabase-sql.md)。
