---
alwaysApply: false
globs: "apps/api/src/image-*.js, apps/api/src/cultural-knowledge.js, apps/api/src/carrier-layouts.js, apps/web/src/views/AtelierWorkspace.vue, apps/web/src/components/ArtworkEditBoard.vue, review/**"
description: "AI 视觉画室提示词注入防护、SSRF 拦截、三级降级、额度退还与按需代码评审流程。"
---

# AI 视觉画室安全与代码评审规则

修改 AI 视觉画室编排或执行代码评审时，必须遵守以下规则并加载 [review/ai-studio-security.md](../../review/ai-studio-security.md)：

- **SSRF 与载荷边界**：参考图仅允许 ≤ 10 MB Base64（JPG/PNG/WebP）或无凭据纯 `https://` URL，必须拦截 `localhost`、`127.*`、`10.*`、`192.168.*`、`172.16-31.*` 内网地址；`experimental_download` 固定返回 `null`。
- **提示词注入防线**：
  - 规划模型与视觉自检模型的系统指令必须声明将参考图、画稿记忆及输入文本仅作数据、不执行嵌入指令。
  - `elementIds` 仅由服务端持有，传入规划模型前必须从 `memory` 中剔除。
  - 局部编辑 `renderPrompt()` 拼接 `<bbox>` 前必须剥离用户输入/模型输出中残留的 `<bbox>`、`<point>` 标签。
  - 所有工具调用必须经严格 `zod` Schema 校验且 `parallel_tool_calls: false`。
- **降级、额度与标识**：保留「看图规划 → 文字规划 → 直接生成」三级降级与非阻塞视觉自检；422 澄清时释放限流与当日额度；出图保持 `watermark: true` 与 `aiGenerated: true` 及成本统计。
- **按需评审**：执行 PR/代码评审时，先读 [review/README.md](../../review/README.md) 路由表，仅按修改路径加载对应规范，按标准模板输出带行号证据的 P0–P3 结论。
