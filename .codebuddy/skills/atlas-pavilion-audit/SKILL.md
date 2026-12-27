---
name: atlas-pavilion-audit
version: "1.0.0"
description: 巡检江苏十三城文化图鉴（104 条目）与十三城数字展馆（52 主题 / 104 展图）的素材存在性、双视角完整性、署名许可、图鉴直达链接、画室提示词及毛笔字体子集覆盖情况。在新增或修改任一城市展馆、图鉴配图或毛笔展示标题时调用。
triggers:
  - 巡检十三城展馆
  - 核对图鉴署名
  - 检查字体子集缺字
  - 展馆合规审计
inputs:
  - `--city=<cityId>|all`（默认 `all`，支持 `nanjing` / `suzhou` / `xuzhou` 等 13 市 ID）
  - `--check-fonts`（可选，核验十三城名称与展馆主题标题在毛笔字体子集 `chapter-characters.txt` 中的覆盖度）
  - `--json`（可选，输出 JSON 审计明细）
outputs:
  - 逐城展品数量、双视角与本地静态资源存在性校验、署名/来源/许可缺失清单及字体子集缺字清单。
---

# 十三城文化图鉴与数字展馆合规巡检

本技能将单城徐州展馆检查扩展至江苏全部 13 座地级市，自动化核验 [apps/web/src/data/AGENTS.md](../../../apps/web/src/data/AGENTS.md) 与 [review/atlas-3d-data.md](../../../review/atlas-3d-data.md) 的数据合规要求。

## 执行步骤与条件分支

1. 读取 [references/audit-checklist.md](references/audit-checklist.md)，明确十三城展馆、本地静态资源、署名与字体子集的判定标准。
2. **按任务范围选择运行分支**：
   - **全十三城 + 字体子集完整巡检**：
     ```bash
     node .codebuddy/skills/atlas-pavilion-audit/scripts/audit-pavilions.mjs --city=all --check-fonts
     ```
   - **仅修改单个城市（例如苏州 `suzhou`）**：
     ```bash
     node .codebuddy/skills/atlas-pavilion-audit/scripts/audit-pavilions.mjs --city=suzhou --check-fonts
     ```
3. **按退出码与发现分类处理**：
   - 若退出码为 `0` 且无缺字告警：汇总巡检覆盖的展馆数、主题数、展图数及署名完整性。
   - 若出现**资源缺失或空文件**：检查 `apps/web/public/` 对应路径是否漏放或拼写错误，补齐后复跑。
   - 若出现**署名/授权缺失（`alt` / `credit` / `license`）**：查阅 [docs/content/十三城数字展馆.md](../../../docs/content/%E5%8D%81%E4%B8%89%E5%9F%8E%E6%95%B0%E5%AD%97%E5%B1%95%E9%A6%86.md) 核对真实来源并补齐字段，严禁伪造授权。
   - 若出现**毛笔字体子集缺字**：按 [docs/design/江苏文创视觉规范.md](../../../docs/design/%E6%B1%9F%E8%8B%8F%E6%96%87%E5%88%9B%E8%A7%86%E8%A7%89%E8%A7%84%E8%8C%83.md) 更新字体子集与 `public/fonts/*-characters.txt`，或将该标题切回 `--brand-serif` 宋体。
4. 巡检通过后，若修改了展馆数据文件，再补跑回归测试：
   ```bash
   node --test apps/web/src/data/atlas/pavilions.test.mjs apps/web/src/data/atlas/content.test.mjs
   ```
