# 发布门禁检查矩阵

## 1. 变更路径与门禁作用域映射

| 变更路径 | 推荐 `--scope` | 必查门禁项 | 关联评审规范 |
| :--- | :---: | :--- | :--- |
| `apps/api/src/**`、`apps/api/supabase/**` | `api` | `worker-edge-compat`、`sql-sec01-privileges`、`ai-guardrails`、`dual-backend-sync` | `review/backend-hono-api.md`、`review/database-supabase-sql.md`、`review/ai-studio-security.md` |
| `apps/web/src/data/**`、`apps/api/src/passport.js` | `data` | `passport-atlas-sync` | `review/atlas-3d-data.md` |
| `apps/web/src/**`、`apps/web/.env.*` | `web` | `web-brand-and-secrets` | `review/frontend-vue-design.md` |
| 跨端改动 / 正式发版 / PR 合并 | `all` | 全部 6 项 + `--run-tests` | `review/release-and-testing.md` |

## 2. P0 阻断判定标准

1. **图鉴↔护照白名单一致性**：13 座城市 × 8 条目 = 104 条 `read:<id>` 与 26 条 `visit/create:<city>` 必须与 `apps/api/src/passport.js` 完全一致（差集为空）。
2. **Cloudflare Workers / Edge 兼容**：从 `apps/api/src/worker.js` → `src/app.js` 递归追踪本地相对导入模块，不得出现 `node:fs`、`node:child_process`、`node:os`、`node:path` 导入。
3. **Supabase `SEC-01` 权限收紧**：包含事务/敏感函数的迁移（如 `20261214000000_catalog_interactions.sql`、`20261215000000_culture_passport.sql`、`20261218000000_admin_actions.sql`）必须显式 `revoke all ... from public, anon, authenticated` 且授权 `service_role`。
4. **前端密钥与品牌防线**：`apps/web/src` 与 `apps/web/.env.*` 严禁出现 `VITE_SUPABASE_SECRET`、`VITE_SUPABASE_SERVICE_ROLE`、`VITE_VOLCENGINE_API_KEY`、`VITE_UPSTASH_REDIS_REST_TOKEN` 及将对外平台品牌误写为「江南文创」。
5. **AI 画室注入与 SSRF 防线**：`apps/api/src/image-generation.js` 必须保留 HTTPS+内网拦截正则、`experimental_download` 返回 `null`、`<bbox>`/`<point>` 标签剥离正则、`watermark: true` 及数据/指令分离系统声明。
6. **双端文件完备性**：`apps/api/src/app.js` 与 `apps/api/src/local-app.js` 必须共同复用 `editorial.js`、`passport.js`、`image-generation.js`、`lib.js`。
