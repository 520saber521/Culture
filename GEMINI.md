# Gemini / Antigravity 项目协作指令

本文件为 Gemini 系列代理（Antigravity / Gemini CLI）在「江苏文化传承与创新平台」仓库中的入口指引，与根目录 [AGENTS.md](AGENTS.md)、[.codebuddy/rules/](.codebuddy/rules/) 及 [review/README.md](review/README.md) 共享同一套工程约束。

## 工作流约定

1. **先读规约再动手**：阅读根目录 [AGENTS.md](AGENTS.md) 以及目标变更所在子目录的 `AGENTS.md`（`apps/web/`、`apps/web/src/components/atlas/`、`apps/web/src/data/`、`apps/api/`、`apps/api/supabase/`、`scripts/`、`docs/`）。
2. **按需加载评审清单**：在提交改动或做代码评审时，依据 [review/README.md](review/README.md) 的路径路由表，仅按需加载对应 `review/*.md` 核查 P0/P1 项。
3. **核心不变量**：
   - 平台品牌统一使用「江苏文创」，不改写无关模块。
   - 后端业务变更保持 `apps/api/src/app.js` 与 `apps/api/src/local-app.js` 双端同步，且 `app.js` 保持 Edge/Worker 兼容。
   - 严禁泄露服务端密钥、严禁弱化 Supabase RLS 与 `SEC-01`/`SEC-02` 安全边界、严禁破坏 AI 画室 SSRF 与提示词注入防线。
4. **验证门禁**：代码变更完成后，在根目录运行 `npm run build` 与 `npm test` 验证通过；文档变更核对文中所有路径与实际仓库一致。
