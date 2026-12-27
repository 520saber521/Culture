# 测试质量、文档一致性与发布前安全评审规范

> 适用范围：任意代码/配置/文档变更提交前、PR 评审与版本发布前检查
> 参考规约：[AGENTS.md](../AGENTS.md)、[docs/AGENTS.md](../docs/AGENTS.md)

---

## 检查清单与判定标准

| 编号 | 级别 | 检查项 | 合格判定标准 |
| :---: | :---: | :--- | :--- |
| `RL-01` | P0 | 敏感凭据与忽略文件检查 | `git diff` 与新增文件中零硬编码 API Key、Supabase Secret Key、Redis Token、私钥或真实密码；`.env`、`apps/api/.env`、`apps/api/.local-data/`、`tmp/`、`output/` 均未被误跟踪提交 |
| `RL-02` | P1 | 自动化测试真实性与断言质量 | 新增逻辑（尤其鉴权、权限、状态机、边界入参、数据一致性）必须配套 `node:test` 测试；禁止空测试文件或 `assert.ok(true)` 占位；测试需验证真实 HTTP 状态码、响应体字段或异常分支 |
| `RL-03` | P1 | CI 等价构建与测试通过 | 提交代码改动前，本地已验证 `npm run build`（含 `build:web`、`check:web`、`check:api`）与 `npm test` 全部通过；若修改徐州展馆或地理脚本，同步通过对应专项检查 |
| `RL-04` | P1 | 文档与代码路径一致性 | 根目录 `README.md`、各子目录 `AGENTS.md`、`docs/` 中引用的源码路径、SQL 迁移文件名、环境变量名、npm 脚本名与仓库实际结构 100% 匹配，无指向已删除或重命名文件的失效链接 |
| `RL-05` | P1 | PRD 与规划同步追溯 | 涉及功能范围、接口协议或数据库迁移变更时，已同步更新 `docs/product/PRD.md`、`docs/planning/项目规划.md` 与 `README.md` / `apps/api/README.md` 升级说明 |
| `RL-06` | P1 | 依赖安全与四维安全扫描 | 修改 `package.json` / `package-lock.json`、鉴权逻辑、SQL 迁移或 AI 提示词编排后，须复跑安全扫描（SAST / SCA / 密钥 / 提示词注入）并更新 `docs/security/` 报告与修复记录；无未处置的高危/严重依赖漏洞 |
| `RL-07` | P2 | 提交粒度与提交说明规范 | 单次提交聚焦单一主题，提交信息符合 Conventional Commits（`feat/fix/docs/refactor/test/chore(scope): ...`），不混入无关的 `tmp/` 调试残余或格式化噪音 |

---

## 评审通过前必跑命令清单

```bash
# 1. 前端生产构建 + 前后端脚本语法校验
npm run build

# 2. 后端 + 前端图鉴/数据自动化测试
npm test

# 3. 依赖安全审计（SCA）
npm --prefix apps/api audit --omit=dev
npm --prefix apps/web audit --omit=dev

# 4. 检查 Git 暂存区不含敏感文件与临时产物
git status --short
```
