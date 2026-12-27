# 文化图鉴与展馆数据层规约（`apps/web/src/data`）

本规约适用于 `apps/web/src/data/` 及其子目录 `atlas/` 下的全部江苏十三市文化内容、展馆配置、新闻、媒体映射与地理几何数据。

---

## 1. 数据结构与核心不变量

1. **十三市与 104 条图鉴基线**：
   - `atlas/content.js`（配合 `contentEssaysNorth.js`、`contentEssaysSouth.js`）维护江苏省全部 13 座地级市，**每市严格包含 8 个文化条目（共 104 条）**，每个城市按四类文化维度均衡配置且 ID 全局唯一。
   - **跨端强同步**：任何城市 ID 或条目 ID 增删改，必须同步更新 `apps/api/src/passport.js` 中的 `passportKeys` 白名单（`visit:<city>`、`create:<city>`、`read:<itemId>`），否则线上护照同步接口将拒绝该条记录。
2. **十三城数字展馆约束**：
   - `atlas/pavilions.js`、`pavilionCatalogue.js`、`pavilionShots.js`、`pavilionTrails.js`、`xuzhouPavilion.js` 共同驱动十三城数字展馆（52 个主题、104 张展图、13 条跨城路线）。
   - 每件展品必须具备两个不同视角，指向的图鉴 `atlas.query.item` 必须真实存在于对应城市条目中，关联画室提示词必须包含当前展品名称。
3. **素材署名与合规字段**：
   - `atlas/visuals.js`、`atlas/mediaAssets.json`、`cultureMediaAssets.json` 及展馆媒体配置中，所有已接入的实景图片与展馆短片照片**必须具备非空且真实的 `alt`、`credit`、`sourceUrl`、`license`**，严禁空署名或编造授权。
   - 尚无独立实物照片的文化条目保留原创装饰纹样，**禁止借用城市封面图冒充文物或工艺实物照片**。
4. **地理水系无损编解码**：
   - `atlas/geometryCodec.js` 与 `apps/web/vite.config.js` 的 `packGeometry` / `unpackGeometry` 必须保证编码前后完整 JSON 摘要完全一致，禁止引入有损精度截断。
5. **前后端目录 ID 区分**：
   - 静态目录条目 ID（字符串 slug）由前端本地解析，在线数据库记录 ID（正整数）通过后端 API 详情接口读取；禁止两者命名冲突导致 `?id=` 详情直达错乱。

---

## 2. 禁止事项

- **禁止**在文化正文中编造未经核实的官方非遗总量、景点数量或历史年代；参考来源应明确区分具体资料页与 `kind: 'directory'` 目录入口。
- **禁止**删除或绕过 `*.test.mjs` 中的字段完整性断言来“临时让测试通过”。
- **禁止**手改大型生成文件 `atlas/water-geometry.json` 或 `atlas/ocean-geometry.json`；地理几何更新必须通过根目录 `scripts/build-atlas-*.py` 流水线重新生成并更新 `water-source-checksums.json`。

---

## 3. 必跑校验命令

修改本目录任意文件后，必须在仓库根目录运行以下全部对应测试：

```bash
node --test apps/web/src/data/*.test.mjs apps/web/src/data/atlas/*.test.mjs
```

修改徐州数字展馆数据或素材后，额外运行专属技能检查脚本：

```bash
node .codebuddy/skills/check-xuzhou/scripts/check.mjs
```
