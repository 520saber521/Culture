# 项目文档

文档按用途分组：

- [江苏文创视觉规范](design/江苏文创视觉规范.md)涵盖参考图提炼、全站组件和视觉验收规则。
- [江苏文创全站视觉审查](design/江苏文创全站视觉审查.md)记录现有路由的实现差异、浏览器复核结果和修正优先级。
- [`product/PRD.md`](product/PRD.md)：产品目标、用户场景、现状能力、下一阶段需求与验收口径。
- [`planning/项目规划.md`](planning/项目规划.md)：阶段安排、交付条件、近期清单和主要依赖。
- [统一后台验收](technical/统一后台验收.md)说明账号角色、数据库升级和跨账号验收步骤。
- [首轮联调与发布检查](technical/首轮联调与发布检查.md)记录检索、创作、互动与图鉴优化的测试范围和升级顺序。
- [`technical/系统架构与技术选型.md`](technical/系统架构与技术选型.md)：现行 Vue 3 + Hono + Supabase 系统架构图、技术选型权衡、目录职责与 14 份数据库迁移演进。
- [`technical/测试覆盖率报告.md`](technical/测试覆盖率报告.md)：后端 `node:test`（89.08% 行覆盖）与前端 Vitest（66.7% 文件覆盖）实测覆盖率与模块明细。
- [`technical`](technical/)：历史技术实现文档、页面讲解文档。
- [`technical/复用模块接入.md`](technical/复用模块接入.md)：本轮接入的地图、动效、图片存储和内容编辑模块。
- [`security/安全扫描报告.md`](security/安全扫描报告.md)：SAST、SCA、密钥扫描与提示词注入四维真实工具安全扫描报告、原始输出及漏洞修复闭环记录。
- [`../AGENTS.md`](../AGENTS.md) 与 [`../review/README.md`](../review/README.md)：仓库级/模块级 AI 代理工程规约与按需加载代码评审规范索引。
- [`presentation`](presentation/)：项目展示大纲、作品介绍的 Markdown 和 Word 版本。
- [`copyright`](copyright/)：软件著作权提交与打印材料。

日常开发优先更新 Markdown 文件；Word、PDF 和打印版文件作为交付材料保留。

涉及产品范围变更时，先更新 PRD 的需求编号与验收口径，再同步项目规划和技术文档。`presentation` 和部分 `technical` 文档保留历史表述，判断当前实现请以代码、根目录 README 及上述两份现状文档为准。
