# GitHub Copilot / GPT 仓库协作指令

本仓库（江苏文化传承与创新平台 / 江苏文创）采用 Vue 3 + Vite 7 + Three.js 前端（`apps/web`）与 Node.js ≥ 22.12 + Hono 4 + Supabase 后端（`apps/api`）；`legacy/spring-backend/` 为历史归档目录，不参与主线构建与开发。

## 必读规约与按需评审

- 全局工程规约：[AGENTS.md](../AGENTS.md)
- 模块级规约：修改前查阅对应子目录 `AGENTS.md`（`apps/web/`、`apps/web/src/components/atlas/`、`apps/web/src/data/`、`apps/api/`、`apps/api/supabase/`、`scripts/`、`docs/`）
- CodeBuddy 规则同步：[.codebuddy/rules/](../.codebuddy/rules/)
- 按需代码评审清单：[review/README.md](../review/README.md)

## 关键红线

1. 后端路由、校验与权限变更必须在 `apps/api/src/app.js` 与 `apps/api/src/local-app.js` 双端同步落地，且 `app.js` 不得使用 Node 专属模块（保持 Vercel / Cloudflare Workers 兼容）。
2. 严禁暴露服务端密钥到前端或提交 `.env` / `.local-data/`；富文本读写两端经 `cleanContent()` 净化；Supabase 函数与内部视图显式 `revoke all from public, anon, authenticated; grant to service_role`。
3. 改动十三市图鉴 ID（`apps/web/src/data/atlas/content.js`）必须同步更新 `apps/api/src/passport.js`。
4. 提交代码改动前须确保根目录 `npm run build` 与 `npm test` 全部通过。
