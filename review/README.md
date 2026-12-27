# 工程代码评审规范总索引（`review/`）

本目录提供面向 **江苏文化传承与创新平台（Vue 3 + Vite + Three.js/R3F + Hono + Supabase + Vercel AI SDK）** 的模块化代码评审规范。评审人员与 AI 代理应遵循**按需加载原则**：先根据本次变更涉及的文件路径命中下表，仅加载相关子规范逐条核验，避免全量装载无关规则稀释上下文。

---

## 1. 按需加载路由表（按变更路径/场景）

| 变更文件范围 / 评审场景 | 必加载规范文件 | 覆盖检查项 |
| :--- | :--- | :--- |
| `apps/web/src/views/**`、`apps/web/src/components/**`（非 `atlas/`）、`apps/web/src/styles/**`、`apps/web/src/router/**`、`apps/web/src/utils/**` | [frontend-vue-design.md](frontend-vue-design.md) | `FE-01` – `FE-09` |
| `apps/web/src/components/atlas/**`、`apps/web/src/components/CulturalAtlas.vue`、`apps/web/src/components/Atlas*.vue`、`apps/web/src/data/**`、`apps/web/vite.config.js`、`scripts/*atlas*.py` | [atlas-3d-data.md](atlas-3d-data.md) | `AT-01` – `AT-08` |
| `apps/api/src/app.js`、`apps/api/src/local-app.js`、`apps/api/src/lib.js`、`apps/api/src/editorial.js`、`apps/api/src/passport.js`、`apps/api/api/**`、`apps/api/src/worker.js` | [backend-hono-api.md](backend-hono-api.md) | `BE-01` – `BE-10` |
| `apps/api/supabase/migrations/**`、`apps/api/supabase/functions/**` | [database-supabase-sql.md](database-supabase-sql.md) | `DB-01` – `DB-08` |
| `apps/api/src/image-*.js`、`apps/api/src/cultural-knowledge.js`、`apps/api/src/carrier-layouts.js`、`apps/api/src/generation-response.js`、`apps/web/src/views/AtelierWorkspace.vue`、`apps/web/src/components/ArtworkEditBoard.vue` | [ai-studio-security.md](ai-studio-security.md) | `AI-01` – `AI-08` |
| 任意变更提交前、PR 合入前、测试/CI/文档/密钥/发布评审 | [release-and-testing.md](release-and-testing.md) | `RL-01` – `RL-07` |

> **跨场景叠加规则**：例如修改「文化护照同步接口与图鉴条目」时，需同时加载 `backend-hono-api.md` + `atlas-3d-data.md` + `release-and-testing.md`；修改「AI 生图入库与成本统计」时，需同时加载 `ai-studio-security.md` + `backend-hono-api.md` + `database-supabase-sql.md`。

---

## 2. 缺陷严重级别与准出红线

| 级别 | 定义 | 合入准出判定 |
| :---: | :--- | :--- |
| **P0（阻断）** | 密钥泄漏、越权访问/审编自审、`SEC-01` 数据库函数/视图过度授权、SSRF、未清洗 XSS、提示词注入导致指令劫持、破坏生产迁移顺序或直接导致构建/主链路不可用 | **一票否决，必须修复并复测后方可合入** |
| **P1（必改）** | 正式 `app.js` 与本地 `local-app.js` 行为不一致、`SEC-02` 泄露内部约束/索引名、数据一致性缺陷（如并发点赞冲突/删除孤立关联）、3D WebGL 内存泄漏、展馆/图鉴缺署名或断链、核心逻辑缺实质测试 | **合并前必须修复；若延后需登记 PRD/规划缺陷号并获审批** |
| **P2（建议）** | 性能退化（如未用批量签名 URL、缺 `pg_trgm` 局部索引、单分片接近 10 MB）、视觉偏离品牌规范、文档路径过时、冗余依赖未清理 | **尽量当次修复，或登记后续迭代清单** |
| **P3（记录）** | 命名微调、注释精简、非关键代码可读性优化 | **不阻断合入，酌情采纳** |

---

## 3. 标准评审输出模板

执行评审后，按如下结构输出结论（每条发现必须给出文件路径与行号证据）：

```markdown
## 代码评审报告
- 评审范围：<变更模块与文件列表>
- 加载规范：<命中的 review/*.md 清单>
- 准出结论：通过 / 有条件通过 / 驳回

### 发现明细
| 编号 | 级别 | 规范项 | 位置 | 问题描述 | 修改建议 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| 1 | P0/P1/P2 | BE-04 | `apps/api/src/app.js:L123` | ... | ... |

### 验证检查
- [ ] `npm run build`
- [ ] `npm test`
- [ ] 关联子模块专项核验（如迁移权限 SQL / 徐州展馆技能检查 / 浏览器断点）
```
