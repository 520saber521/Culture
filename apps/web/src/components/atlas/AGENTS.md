# 3D 文化图鉴模块规约（`apps/web/src/components/atlas`）

本规约适用于 `apps/web/src/components/atlas/` 下的 Three.js 3D 舞台、地标建模、海面/水体光照与后处理代码（配合父组件 `../CulturalAtlas.vue`、`../AtlasMap.vue` 及数据层 `../../data/atlas/`）。

---

## 1. 模块组成

- `atlas-stage.js`：桥接 React Three Fiber（`@react-three/fiber`、`@react-three/drei`、`@react-three/postprocessing`）的受控渲染舞台，负责海面环境光与 Bloom 后处理。
- `ocean-controls.js`：开发调试用海面参数面板（`leva`）。
- `jiangsu-landmarks.js`、`landmark-mesh.js`、`landmark-models.js`、`yuejiang-tower.js`、`beisi-pagoda.js`：江苏代表性地标（如阅江楼、北寺塔等）的程序化 3D 几何建模与装配。

---

## 2. 渲染与性能强约束

1. **受控桥接边界**：
   - R3F（`react` / `@react-three/*`）仅允许在 `atlas-stage.js` 与 `ocean-controls.js` 中使用，**禁止向其他 Vue 组件扩散 React 运行时依赖**。
   - `atlas-stage.js` 必须保持 `frameloop: 'never'`，由 Vue 宿主按需驱动 `draw(timestamp, time, reduced, opacity)`（`store.getState().advance(timestamp / 1000, false)`），严禁开启常驻 `always` 自驱动循环消耗移动设备电量和 GPU。
2. **显存与驱动兼容性**：
   - `EffectComposer` 必须使用 `frameBufferType: UnsignedByteType`（规范化颜色缓冲），避免部分显卡驱动在半精度浮点缓冲下出现黑块（参见 `atlas-stage.js` 注释）；窄屏（`width < 720`）关闭多重采样 Bloom。
   - `Environment` 必须包裹在 `EnvironmentBoundary` + `Suspense` 中，外部环境贴图加载失败时静默降级而不崩溃整个 3D 场景。
3. **生命周期与资源释放**：
   - 路由退出或组件卸载时必须调用 `dispose()`（执行 `root.unmount()`），宿主侧必须完整释放几何体（`geometry.dispose()`）、材质（`material.dispose()`）、共享纹理、事件监听与定时器，防止 WebGL Context 泄漏。
   - 必须尊重 `prefers-reduced-motion`（`reduced: true`）并在页面隐藏或被城市展场遮盖时停止无意义的连续重绘；WebGL 初始化失败时必须平滑回退到静态 SVG 降级图鉴。
4. **水系几何分片预算**：
   - 生产构建由 `apps/web/vite.config.js` 的 `splitAtlasWaterGeometry` 插件按单块 ≤ 10 MB 拆分并做无损差分压缩；新增几何/地标顶点数据不得导致单个分片超限或阻塞首屏加载（图鉴与 Three.js 必须保持懒加载）。

---

## 3. 验证要求

- 修改本目录或关联水系/编码逻辑后，必须运行：
  ```bash
  npm run build:web
  node --test apps/web/src/data/atlas/geometryCodec.test.mjs
  ```
- 涉及视觉或地标渲染变更时，须检查桌面端（1440×900）与移动端（390×844）的加载、转场、Esc 返回与 WebGL 回退表现。
