# 十三城图鉴与展馆合规核查清单

1. **规模基线**：全省覆盖 13 座地级市；每座数字展馆包含 4 组展品主题、每组 2 个不同视角（全省共 52 主题 / 104 张主展图）。
2. **链接与画室闭环**：
   - 每组展品 `atlas.query.city` 与当前城市一致，`atlas.query.item` 必须在 `apps/web/src/data/atlas/content.js` 的对应城市条目中真实存在。
   - 每组展品 `design.query.prompt` 必须包含该展品标题（`title`），确保从展馆跳转 `/design` 时灵感与主题一致。
3. **本地资源与署名可信**：
   - 凡 `media.src` 以 `/` 开头的站内静态图片，必须在 `apps/web/public/` 下存在且文件字节数 > 0。
   - 每张展品图必须具备非空 `alt` 与 `credit`；非示意图的外部摄影/藏品图须具备有效 `license`。
   - 徐州馆额外核对玉璧 `disc` 及 24 张短片照片 `film.photos` 署名与非空文件。
4. **字体子集覆盖检查（`--check-fonts`）**：
   - `apps/web/public/fonts/chapter-characters.txt` 与 `display-characters.txt` 记录 Ma Shan Zheng 本地子集覆盖字符。
   - 核验 13 城名与 13 馆主题标题字符是否被本地子集覆盖，防止页面渲染同一标题出现“毛笔+黑体”混排断层。
