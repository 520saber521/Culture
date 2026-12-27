# 3D 文化图鉴、水系几何与十三市展馆数据评审规范

> 适用范围：`apps/web/src/components/atlas/**`、`apps/web/src/components/CulturalAtlas.vue`、`apps/web/src/components/Atlas*.vue`、`apps/web/src/data/**`、`apps/web/vite.config.js`、`scripts/*atlas*.py`
> 参考规约：[apps/web/src/components/atlas/AGENTS.md](../apps/web/src/components/atlas/AGENTS.md)、[apps/web/src/data/AGENTS.md](../apps/web/src/data/AGENTS.md)

---

## 检查清单与判定标准

| 编号 | 级别 | 检查项 | 合格判定标准 |
| :---: | :---: | :--- | :--- |
| `AT-01` | P1 | R3F 手动帧循环与显存释放 | `atlas-stage.js` 保持 `frameloop: 'never'` 由 Vue 按需驱动；`EffectComposer` 使用 `frameBufferType: UnsignedByteType`；组件卸载/路由切换必须调用 `dispose()` 释放 `root`、Three.js 几何体、材质、纹理与事件监听 |
| `AT-02` | P1 | 弱端与异常降级 | `Environment` 包裹错误边界 `EnvironmentBoundary` 与 `Suspense`；窄屏（`width < 720`）关闭 Bloom 多重采样；遵守 `prefers-reduced-motion`；WebGL 不可用时静态 SVG 图鉴可完整交互 |
| `AT-03` | P1 | 水系无损压缩与分片预算 | `vite.config.js` 拆分后的每个 `atlas-water-part-*` 原始体量 ≤ 10 MB；`geometryCodec.js` 的 `packGeometry`/`unpackGeometry` 往返还原 JSON 摘要完全一致（`geometryCodec.test.mjs` 通过） |
| `AT-04` | P0 | 十三市 104 条目与护照白名单同步 | `content.js` 严格覆盖 13 市 × 8 条 = 104 条且 ID 全局唯一；任何 ID 变更已同步更新 `apps/api/src/passport.js` 的 `passportKeys`（`passport.test.mjs` 与 `content.test.mjs` 全部通过） |
| `AT-05` | P1 | 展馆双视角、图鉴直达与画室提示词 | 每个城市展馆 4 主题 × 2 不同视角展图；`atlas.query.item` 指向真实存在的同城条目；画室灵感提示词包含当前展品标题（`pavilions.test.mjs` 与 `xuzhouPavilion.test.mjs` 通过） |
| `AT-06` | P1 | 素材署名、授权与比例保真 | 凡配置实景照片/展品图/短片照片的条目，均具备非空 `alt`、`credit`、`sourceUrl`（HTTP/HTTPS）与 `license`；禁止用城市封面冒充具体文物实物；详情图保持原始宽高比不裁切主体 |
| `AT-07` | P2 | URL 状态机与阅读记忆容错 | 图鉴直达链接 `?atlas=1&city=...&item=...&theme=...` 对非法参数安全移除不抛错；`sessionStorage` 不可用（隐私模式）时自动回退内存状态不阻断页面 |
| `AT-08` | P2 | 地理源数据可追溯性 | 更新 `water-geometry.json` 或水系脚本时，须通过 `scripts/build-atlas-*.py` 生成、更新 `water-source-checksums.json` 并通过 `scripts/test-atlas-water.py` 拓扑回归（无手改大 JSON） |

---

## 正反示例

### 示例 1：Three.js / R3F 舞台渲染与资源释放（`AT-01`）

```js
// ❌ 不合格：默认常驻渲染循环 + 半精度缓冲易在部分驱动黑块 + 未释放 R3F root
await root.configure({ gl: renderer, scene, camera, frameloop: 'always' })
// EffectComposer 省略 frameBufferType；卸载时忘记 root.unmount()

// ✅ 合格：手动按需驱动 + UnsignedByteType 缓冲 + 完整 dispose()
await root.configure({ gl: renderer, scene, camera, frameloop: 'never', dpr: [1, 1.5] })
createElement(EffectComposer, { frameBufferType: UnsignedByteType, multisampling: bloomSamples }, ...)
// dispose(): disposed = true; ready = false; root.unmount()
```

### 示例 2：图鉴与护照白名单同步（`AT-04`）

```js
// ❌ 不合格：仅在 apps/web/src/data/atlas/content.js 新增条目 id: 'suzhou-new-craft'
// 未更新 apps/api/src/passport.js → 用户点击阅读后 POST /api/passport/sync 返回 400 "护照记录无效"

// ✅ 合格：双端同步更新后运行
// node --test apps/web/src/data/atlas/passport.test.mjs apps/web/src/data/atlas/content.test.mjs
```
