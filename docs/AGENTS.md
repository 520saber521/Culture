# 项目文档治理规约（`docs`）

本规约适用于 `docs/` 下的产品需求、项目规划、视觉规范、内容台账、技术文档、演示材料与安全扫描报告。

---

## 1. 文档真值优先级

当仓内文档表述出现历史差异时，**必须按以下优先级判定现状真值**：

1. **实际运行代码**（`apps/web/src`、`apps/api/src`、`apps/api/supabase/migrations`）与根目录 [README.md](../README.md)
2. **现行基线文档**：
   - [product/PRD.md](product/PRD.md)（能力基线 P1–P11 与迭代需求 R1–R13）
   - [planning/项目规划.md](planning/%E9%A1%B9%E7%9B%AE%E8%A7%84%E5%88%92.md)
   - [design/江苏文创视觉规范.md](design/%E6%B1%9F%E8%8B%8F%E6%96%87%E5%88%9B%E8%A7%86%E8%A7%89%E8%A7%84%E8%8C%83.md)
   - [technical/复用模块接入.md](technical/%E5%A4%8D%E7%94%A8%E6%A8%A1%E5%9D%97%E6%8E%A5%E5%85%A5.md)、[technical/统一后台验收.md](technical/%E7%BB%9F%E4%B8%80%E5%90%8E%E5%8F%B0%E9%AA%8C%E6%94%B6.md)、[technical/首轮联调与发布检查.md](technical/%E9%A6%96%E8%BD%AE%E8%81%94%E8%B0%83%E4%B8%8E%E5%8F%91%E5%B8%83%E6%A3%80%E6%9F%A5.md)、[technical/后端功能测试与质量审计.md](technical/%E5%90%8E%E7%AB%AF%E5%8A%9F%E8%83%BD%E6%B5%8B%E8%AF%95%E4%B8%8E%E8%B4%A8%E9%87%8F%E5%AE%A1%E8%AE%A1.md)
   - `security/`（真实工具生成的四维安全扫描报告与整改追踪）
3. **历史参考与交付材料**：`presentation/`、`copyright/` 及 `technical/技术实现文档.md` 中保留的旧 Spring Boot 章节（仅作迁移与历史档案参考，不得作为当前上线承诺）。

---

## 2. 编写与维护约束

1. **Markdown 优先**：日常变更一律先更新 `.md` 源文件；`.docx` / `.pdf` / 软著打印材料仅在交付节点同步导出。
2. **需求追溯联动**：产品范围、优先级或接口边界变化时，先更新 `product/PRD.md` 的编号与验收口径，再同步 `planning/项目规划.md` 与对应技术文档，并更新 `docs/README.md` 导航索引。
3. **严禁文档与代码矛盾**：
   - 文档中提到的文件路径、环境变量、命令名称、SQL 迁移文件名与模块目录，必须在仓库中真实存在。
   - 不得把演示数据或本地模式能力写成“已在生产环境完成端到端验收”；必须明确区分「本地已验证」与「目标环境待验证」。
4. **安全与审计报告真实性**：
   - 存放于 `docs/security/` 的安全扫描报告必须基于真实工具输出（保留工具名、版本、扫描时间、范围、原始输出文件引用与告警明细），严禁手工编造扫描结果或伪造零告警结论；发现告警须同步记录处置状态与修复依据。
