---
alwaysApply: true
globs:
description: "江苏文化传承与创新平台全局工程约束、安全红线与验证命令（会话必加载）。"
---

# 全局工程核心规则

本仓库为 **江苏文化传承与创新平台（对外品牌统一称「江苏文创」，禁用「江南文创」）**，主线架构为 `apps/web`（Vue 3 + Vite 7 + Three.js）+ `apps/api`（Node.js ≥ 22.12 + Hono 4 + Supabase）。`legacy/spring-backend/` 仅作历史归档参考，不参与默认构建与新功能开发。

## 上下文加载顺序

1. 始终遵循根目录 [AGENTS.md](../../AGENTS.md)。
2. 修改具体子目录前，先阅读对应模块级 `AGENTS.md`（`apps/web/`、`apps/web/src/components/atlas/`、`apps/web/src/data/`、`apps/api/`、`apps/api/supabase/`、`scripts/`、`docs/`）。
3. 提交或自查前，按修改路径从 [review/README.md](../../review/README.md) 按需加载对应评审规范核验 P0/P1 红线。

## 全局硬性约束

- **双端一致**：任何后端路由、权限、字段校验或响应格式变更必须同步落地于 `apps/api/src/app.js` 与 `apps/api/src/local-app.js`，并优先复用共享纯逻辑模块。
- **跨端白名单一致**：增删改十三市 104 条文化图鉴 ID（`apps/web/src/data/atlas/content.js`）时必须同步更新 `apps/api/src/passport.js` 的 `passportKeys`。
- **安全与隐私红线**：
  - 严禁将 `SUPABASE_SECRET_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、`VOLCENGINE_API_KEY`、`UPSTASH_REDIS_REST_TOKEN` 暴露给前端或加 `VITE_` 前缀，严禁提交 `.env` 与 `.local-data/`。
  - 严禁透传数据库约束名、索引名或 Auth 原始内部错误（`SEC-02`）；严禁放开服务端 SQL 函数/内部视图给 `public`/`anon`/`authenticated`（`SEC-01`）。
  - 富文本必须在读写两端经 `cleanContent()`（`sanitize-html`）白名单净化；上传图片必须做 ≤ 5 MB 与字节魔数校验。
- **最小改动与真实测试**：不顺带重构无关模块；禁止空测试或 `assert.ok(true)` 占位断言；代码改动完成后必须确认根目录 `npm run build` 与 `npm test` 通过。
