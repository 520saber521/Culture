---
name: check-xuzhou
version: "1.1.0"
description: 当用户要求检查徐州展馆的展品跳转、画室提示词或素材署名时使用。
triggers:
  - 检查徐州展馆
  - 徐州展馆发布前检查
  - 核对徐州展品署名
inputs:
  - 可选参数 `--demo`：在内存副本模拟缺失一条 `credit` 署名，验证报错链路。
outputs:
  - 测试通过数/失败数、4 组展品图鉴与画室映射清单、展馆图片与 24 张短片照片署名状态。
---

# 徐州展馆发布前检查

## 前置条件

- Node.js ≥ 22.12.0，当前工作目录为仓库根目录 `Cultural/`。
- 如需一次性巡检全省十三城展馆与字体子集，改用姊妹技能 `atlas-pavilion-audit`。

## 执行步骤

1. 读取 [references/rules.md](references/rules.md)，确认展品视角、跳转、提示词与 24 张短片署名检查范围。
2. 在 `Cultural` 根目录运行检查脚本：
   ```bash
   node .codebuddy/skills/check-xuzhou/scripts/check.mjs
   ```
3. **结果分支判断**：
   - 若退出码为 `0`：汇报 `xuzhouPavilion.test.mjs` 通过数、9 张展馆图与 24 张短片照片署名全部通过。
   - 若退出码非 `0`：逐条定位失败展品与缺失字段（`atlas.query.item` / `design.query.prompt` / `credit` / 文件体积），按来源核对作者并补齐后重跑验证。
4. 仅在用户明确要求验证漏署名告警能力时追加 `--demo`，并单独标注模拟结果（不修改源文件）：
   ```bash
   node .codebuddy/skills/check-xuzhou/scripts/check.mjs --demo
   ```
