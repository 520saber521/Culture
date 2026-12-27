---
alwaysApply: false
globs: "apps/web/src/components/atlas/**, apps/web/src/data/**, apps/web/vite.config.js, scripts/*atlas*.py"
description: "3D 文化图鉴 R3F/Three.js 生命周期、水系几何无损分片、104 条图鉴与十三城展馆数据约束。"
---

# 3D 文化图鉴与文化数据层规则

修改 3D 图鉴、水系构建或十三市文化/展馆数据时，必须遵守 [apps/web/src/components/atlas/AGENTS.md](../../apps/web/src/components/atlas/AGENTS.md) 与 [apps/web/src/data/AGENTS.md](../../apps/web/src/data/AGENTS.md)：

- **受控 3D 渲染**：R3F（`react` / `@react-three/*`）仅限 `atlas-stage.js` 与 `ocean-controls.js` 内部；保持 `frameloop: 'never'` 由 Vue 手动推进帧；`EffectComposer` 使用 `UnsignedByteType` 缓冲防黑块；卸载时必须调用 `dispose()` 完整释放 GPU 资源与监听，保留 `prefers-reduced-motion` 与静态 SVG 降级。
- **水系无损编解码与分片**：不得手改 `water-geometry.json`；`vite.config.js` 单分片保持 ≤ 10 MB，`geometryCodec.js` 编码往返必须 JSON 摘要完全一致。
- **13 市 × 8 条目与展馆署名**：保持 13 市 104 条目 ID 唯一并与 `apps/api/src/passport.js` 同步；每馆 4 主题 × 2 不同视角；所有实景图片、展馆展图与短片照片必须具备非空 `alt`、`credit`、`sourceUrl`、`license`，禁止用城市封面冒充文物实物。
- **必跑验证**：运行 `node --test apps/web/src/data/*.test.mjs apps/web/src/data/atlas/*.test.mjs`；涉及徐州展馆时额外运行 `node .codebuddy/skills/check-xuzhou/scripts/check.mjs`。
- **评审参照**：加载 [review/atlas-3d-data.md](../../review/atlas-3d-data.md)。
