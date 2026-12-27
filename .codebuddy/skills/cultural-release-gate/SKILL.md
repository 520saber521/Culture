---
name: cultural-release-gate
version: "1.0.0"
description: 江苏文化传承与创新平台发布前全链路质量、双端同步、安全红线（SEC-01/SSRF/提示词注入/Edge兼容）门禁检查技能。在合入 PR、版本发布或大幅修改 API/迁移/AI 画室/前端数据前调用。
triggers:
  - 发布前检查
  - release gate
  - 合入前门禁
  - 检查双端同步与安全红线
inputs:
  - `--scope=all|api|web|data|security`（默认 `all`）
  - `--run-tests`（可选，追加执行根目录 `npm test`）
  - `--json`（可选，输出机器可读 JSON 门禁报告）
outputs:
  - 分项 PASS / WARN / FAIL 门禁报告、失败项精确文件定位与对应 `review/*.md` 修复指引。
---

# 江苏文创发布前全链路门禁检查

本技能编排多项跨层静态核验与测试回归，对应 [AGENTS.md](../../../AGENTS.md) 与 [review/README.md](../../../review/README.md) 中的 P0/P1 发布阻断项。

## 步骤与条件分支

1. **确定变更范围与加载评审基线**：
   - 先查阅 [references/gate-matrix.md](references/gate-matrix.md) 确认本次修改命中的门禁模块与对应 `review/*.md`。
   - 根据影响面选择 `--scope`：仅改后端/迁移用 `--scope=api`，仅改图鉴/展馆用 `--scope=data`，发版前或跨端改动必须用 `--scope=all`。

2. **执行自动化门禁编排脚本**：
   ```bash
   node .codebuddy/skills/cultural-release-gate/scripts/release-gate.mjs --scope=all
   ```
   - 如需一并执行全量单元测试，追加 `--run-tests`。
   - 如需供 CI 或上层工作流解析，追加 `--json`。

3. **按门禁结果分支处置**：
   - **全部 PASS（退出码 `0`）**：
     - 汇报各检查项通过统计（104 条图鉴↔护照同步、Worker Edge 兼容、`SEC-01` 权限收紧、品牌与前端密钥隔离、AI 画室防线）。
     - 若本次改动包含生产构建敏感项（`apps/web/vite.config.js` 或依赖锁文件），提示补跑 `npm run build`。
   - **存在 P0 FAIL（退出码 `1`）**：
     - **严禁放行发布或提交**。
     - 按下表路由到具体修复规范，修复后重跑本技能直到全部 PASS：
       - `passport-atlas-sync` 失败 → 同步 [apps/api/src/passport.js](../../../apps/api/src/passport.js) 与 [apps/web/src/data/atlas/content.js](../../../apps/web/src/data/atlas/content.js)，对照 `review/atlas-3d-data.md`（`AT-04`）。
       - `worker-edge-compat` 失败 → 移除 `apps/api/src/app.js` 传递依赖中的 `node:*` 模块，对照 `review/backend-hono-api.md`（`BE-02`）。
       - `sql-sec01-privileges` 失败 → 追加新时间戳 SQL 迁移撤销 `public, anon, authenticated` 执行权，对照 `review/database-supabase-sql.md`（`DB-03`）。
       - `web-brand-and-secrets` 失败 → 清除违规 `VITE_` 密钥或「江南文创」误写，对照 `review/frontend-vue-design.md`（`FE-01`/`FE-04`）。
       - `ai-guardrails` 失败 → 恢复 SSRF 过滤、`<bbox>` 剥离、`experimental_download` 禁用或水印标志，对照 `review/ai-studio-security.md`（`AI-01`/`AI-02`/`AI-07`）。
   - **存在 WARN（如未提交 `.codebuddy/` 或工作区含未追踪迁移）**：
     - 在最终汇报中明确标出提醒，由用户确认是否纳入本次提交。
