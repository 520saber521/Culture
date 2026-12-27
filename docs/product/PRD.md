# 江苏文化传承与创新平台 PRD

> 版本 v0.5 · 统一管理后台
>
> 本文区分本地实现和目标环境验收。当前版本要求按顺序应用全部数据库迁移，最新为 `20261227000000_search_trgm_indexes.sql`（含 `20261218000000_admin_actions.sql`、`20261221000000_enrich_cultural_articles.sql` 与检索 trigram 索引）。本地检查记录见[首轮联调与发布检查](../technical/首轮联调与发布检查.md)。

## 1. 产品目标

面向对江苏文化感兴趣的公众和内容创作者，提供按城市与主题探索文化内容、浏览文化动态、发布文化作品的入口。编辑与审核人员分工维护文化动态。平台以可查找、可浏览、可参与为核心体验。

本 PRD 将**当前可用能力**与**拟建设能力**分开记录，不把历史展示材料中的设想当作上线承诺。

## 2. 用户与场景

| 用户 | 主要任务 | 当前入口 |
| --- | --- | --- |
| 游客 | 探索十三市文化、浏览文化资源与公开作品 | 首页、文化库、非遗、名人、传统艺术、图库 |
| 注册用户 | 管理个人资料、收藏与作品，上传图片，使用配置后的生图服务 | 登录、个人中心、我的文化作品、AI 设计 |
| 编辑、审核员、管理员 | 按角色维护文化内容、审核发布和举报、分配权限与查看运营数据 | 管理后台、文化动态编辑台 |

### 2.1 核心用户故事与用例规格

| 用例编号 | 角色 | 用户故事（As a ... I want ... So that ...） | 核心流程与异常分支 | 关联能力 |
| :--- | :--- | :--- | :--- | :---: |
| UC-01 | 游客 | 作为对江苏文化感兴趣的游客，我想在首页立体图鉴与十三城数字展馆中按城市或主题漫游并分享具体条目链接，以便随时回访或推荐给他人。 | 首页进入 3D 图鉴 → 选城/主题 → 打开条目/展馆双视角 → 复制 `?atlas=1&city=...&item=...` 链接；WebGL 不可用时自动降级静态 SVG，非法 ID 自动清理。 | P1, P10 |
| UC-02 | 游客 / 注册用户 | 作为文化检索者，我想通过全站搜索一次定位非遗、传统艺术、历史名人、文化动态与公开作品，以便快速获取权威资料。 | 打开全局搜索 → 合并静态目录与后端 `/api/search` 结果 → 点击跳转 `?id=` 详情；空结果与接口失败均给出明确提示。 | P2, P7 |
| UC-03 | 注册创作者 | 作为创作者，我想从文化图鉴条目带着工艺灵感进入 AI 画室生成或局部重绘文创作品，预览实物样机并发布到公共图库，以便形成创作闭环。 | 图鉴点击「以此为灵感创作」→ `/design` 带入 `atlasItemId` → NDJSON 流式展示规划/生成/自检 → 框选局部重绘/样机预览 → 发布至 `/gallery`；看图超时自动降级，422 澄清退还额度。 | P4, P6, P8 |
| UC-04 | 游客 / 注册用户 | 作为平台访客，我想在浏览城市展场、阅读图鉴和完成创作时自动积累江苏文化护照印章，登录后跨设备同步并导出纪念长图，以便留存文化探索足迹。 | 本机累积 `visit/read/create` 记录 → 登录后按需合并游客足迹并调 `POST /api/passport/sync` → 导出城市卡/长图；断网同步失败不阻塞本地阅读，导出图不含隐私资料。 | P9 |
| UC-05 | 编辑 / 审核员 / 管理员 | 作为内容运维人员，我想在统一管理后台按角色分工完成草稿编辑、送审、独立审核发布、举报隐藏及角色调整，以便保障对外内容可信且全过程可审计。 | 编辑建草稿并填 `sourceUrl`+`licenseNote` → 送审（`status=3`）→ 另一位审核员发布（`1`）或退回（`4`）；审核员处理作品/评论举报；管理员调整普通/编辑/审核员角色并查 7 日指标与操作日志；自审与并发冲突一律拒绝。 | P3, P5, P11 |

## 3. 当前范围与验收口径

以下是代码中的能力基线；端到端可用性仍依赖 Supabase 数据、迁移、账号与部署配置。

| 编号 | 能力 | 当前实现与边界 | 验收要点 |
| --- | --- | --- | --- |
| P1 | 城市文化探索 | 首页影像、十三市立体图鉴、104 个文化条目、跨城推荐和阅读记忆 | 无地图密钥也可浏览；城市及条目链接可恢复；生产构建还原全部几何数据 |
| P2 | 文化内容浏览 | 前端有文化库、非遗、名人、传统艺术等页面；API 提供列表、详情、分类、城市与搜索接口 | 有数据时能查询与浏览；空数据、请求失败有可理解的反馈；逐页面核对数据源与详情交互 |
| P3 | 用户账户 | API 提供注册、登录、登出、令牌刷新、资料和修改密码；个人中心路由要求登录 | 未登录访问受保护页面转到登录；登录后能读取自身资料；过期令牌按现有刷新流程处理 |
| P4 | 作品发布 | `/works` 目前支持登录后上传图片、填写标题与说明、保存并查看自己的作品 | 仅接受 JPG/PNG/WebP，单张不超过 5 MB；上传失败或保存失败显示错误；重新登录后能查到作品 |
| P5 | 文化动态编辑 | 本地与正式模式支持编辑、审核与管理员角色，新闻可提交、退回、发布、下架 | 普通用户不能保存；提交人不可自行审批；发布前核对来源及许可；检查操作日志 |
| P6 | AI 设计 | 支持直接生图、助手规划、参考图、选区修改、创作记忆、样机预览和手动发布 | 配置模型并登录后验证生成、失败反馈、额度和历史；私密保存不提供公开作品入口 |
| P7 | 全站搜索 | 图鉴与本地专题目录合并在线检索，更多结果逐页加载 | 同名作品可区分；非遗、艺术、人物、新闻和作品直接打开对应详情；刷新后仍可访问 |
| P8 | 创作来源 | 图鉴条目、专题、作品再创作可携带图鉴 ID，作品详情展示相关图鉴链接 | 以昆曲为例，从详情到画室、发布、刷新、返回原条目均保持同一 ID；旧作品无来源仍可浏览 |
| P9 | 江苏文化护照 | 游客本机保存，登录后按账号同步。打开城市展场或对应图鉴可集章，读两篇不同条目或完成一次相关创作解锁深游 | 13 枚印章、104 个条目可追踪，重复浏览不重复计数。游客足迹由本人选择合并。支持导出城市纪念卡和足迹长图 |
| P10 | 十三城数字展馆 | 支持从走进江苏、城市展场与护照进入，按城市或跨城路线看展，播放城市短片，打开关联图鉴或带着灵感进入画室 | 链接可直达当前展图，每馆四个主题，每个主题有两张展图，支持切换、放大和查看署名。短片可见时默认静音播放，从城市展场进馆续播，进馆仅记录到访 |
| P11 | 统一管理后台 | 支持七类内容管理、作品与评论举报、角色调整、七日指标和日志 | 管理员可调整普通用户、编辑与审核员。禁止自审，隐藏内容退出公开列表，非管理人员无法查看后台数据 |

### 3.1 需求-模块-测试双向追溯矩阵（RTM）

| 需求编号 | 前端入口与核心模块 | 后端接口与核心模块 | 数据库迁移与安全控制 | 自动化测试 / 验证证据 |
| :--- | :--- | :--- | :--- | :--- |
| P1 / R10 | `HomeView.vue`、`CulturalAtlas.vue`、`AtlasMap.vue`、`components/atlas/*`、`vite.config.js` | 无后端强依赖（全自托管几何与影像） | 无 | `content.test.mjs`、`geometryCodec.test.mjs`、`navigation.test.mjs`、`scripts/test-atlas-water.py` |
| P2 / R1 | `CultureLibraryView.vue`、`FeiyiView.vue`、`TraditionalArtsView.vue`、`JiangsuCelebritiesView.vue`、`NewsView.vue` | `/api/heritage/*`、`/api/traditional-arts/*`、`/api/arts/*`、`/api/celebrities/*`、`/api/news/*`、`/api/city-features/list` | `001_initial_schema.sql`、`20261125004436_initial_culture_catalog.sql`、`20261221000000_enrich_cultural_articles.sql` | `articlesEnrichment.test.mjs`、`local-app.test.js`、`request-contract.test.js`、Vitest 前端测试 |
| P3 | `LoginView.vue`、`ProfileView.vue`、`AccountRecoveryView.vue`、`utils/api/request.js`、`router/index.js` | `/api/auth/*`、`lib.js`（`usernameEmail`、限流）、`authFailure` 脱敏 | `001_initial_schema.sql`、`20261125004433_cultural_workflows.sql` | `app.test.js`、`local-app.test.js`、Vitest `request.test.js` / `router.test.js` |
| P4 / R4 / R8 | `WorksView.vue`、`GalleryView.vue`、`CreatorView.vue` | `/api/works/*`、`/api/works/upload`、`/api/collections/*`、`/api/creators/*`、`signStoragePaths` | `002_work_images.sql`、`003_private_work_images.sql`、`20261214000000_catalog_interactions.sql`、`cleanup-work-images` | `app.test.js`、`local-app.test.js`、`cleanup-local-images.test.js`、`cleanup-work-images.test.js` |
| P5 / R3 / R5 | `NewsEditorView.vue`、`AdminView.vue` | `/api/admin/content/:type`、`editorial.js`（`transition`、`cleanContent`） | `20261125004433_cultural_workflows.sql` | `admin.test.js`、`app.test.js`、`apps/web/src/data/admin.test.mjs` |
| P6 / P8 / R6 / R9 | `AiDesignView.vue`、`AtelierWorkspace.vue`、`ArtworkEditBoard.vue`、`MockupPreviewModal.vue` | `/api/ai/image/generate`、`/api/ai/image/quota`、`/api/ai/design/history`、`image-generation.js`、`cultural-knowledge.js` | `20261210000000_ai_generation_plan.sql`、`20261214000000_catalog_interactions.sql` | `image-generation.test.js`（14 用例 / 197 断言） |
| P7 / R9 | `GlobalSearchModal.vue`、`utils/useDetailRoute.js` | `/api/search`、`/api/search/hot`、`/api/search/history` | `20261214000000_catalog_interactions.sql`、`20261227000000_search_trgm_indexes.sql` | `local-app.test.js`、`request-contract.test.js`、Vitest `useDetailRoute.test.js` |
| P9 / R11 | `PassportView.vue`、`utils/culturePassport.js`、`utils/passportPrint.js`、`utils/usePassport.js` | `/api/passport/sync`、`apps/api/src/passport.js` | `20261215000000_culture_passport.sql`（`passport_marks`、`merge_passport`） | `apps/api/test/passport.test.js`、`apps/web/src/data/atlas/passport.test.mjs`、Vitest `usePassport.test.js` |
| P10 / R12 | `PavilionIndex.vue`、`CityPavilion.vue`、`PavilionFilm.vue`、`PavilionTrail.vue`、`PavilionCredit.vue` | 静态展馆数据直驱 + 护照/画室联动 | 无新增表 | `pavilions.test.mjs`、`xuzhouPavilion.test.mjs`、`.codebuddy/skills/check-xuzhou`、`.codebuddy/skills/atlas-pavilion-audit` |
| P11 / R7 / R13 | `AdminView.vue`、`apps/web/src/data/admin.js` | `/api/admin/reports*`、`/api/admin/users*`、`/api/admin/metrics`、`/api/admin/operation-logs` | `20261218000000_admin_actions.sql`（`change_staff_role`、`review_content_report`） | `admin.test.js`、`apps/web/src/data/admin.test.mjs`、`docs/technical/统一后台验收.md` |

## 4. 下一阶段需求

优先级采用 P0（上线前必须处理）、P1（首轮迭代）、P2（后续探索）。是否进入开发以项目负责人确认的迭代范围为准。

| 编号 | 优先级 | 需求 | 完成标准 |
| --- | --- | --- | --- |
| R1 | P0 | 统一页面与 API 的真实能力说明 | 逐页标注真实数据或演示数据；修正与当前实现冲突的旧说明；对无后端支撑的交互不展示成功假象 |
| R2 | P0 | 完成基础部署与数据验收 | 按顺序执行所有未应用的 Supabase 迁移，导入必要内容，配置环境变量；在目标环境跑通游客浏览、注册登录、作品上传、管理员保存四条主链路 |
| R3 | P0 | 新闻正文安全展示 | 对管理员保存的 HTML 设定允许标签规则并在公开展示前清洗；检查现有富文本展示位置 |
| R4 | P1 | 作品上传失败后的资源清理 | 当图片上传成功但作品记录创建失败时，支持清理未关联文件；验证重复提交和重试行为 |
| R5 | P1 | 完善内容管理流程 | 复验现有审编权限和状态，逐步接入新闻以外的文化资料管理与举报处理 |
| R6 | P1 | 明确 AI 产品能力 | 复验真实图片服务的规划、超时、失败、额度和发布，记录调用成本及生成结果标识 |
| R7 | P2 | 数据质量与运营指标 | 建立内容来源、授权、更新人和更新时间记录；定义搜索成功率、作品发布成功率等指标口径 |
| R8 | P0 | 数据一致性与访问权限 | 在目标环境检查数据库函数和视图授权，并发点赞后计数一致，收藏分页仅包含可见内容 |
| R9 | P1 | 文化探索与设计联动 | 在手机与桌面完成 P7、P8，验证公开和私密两条路径 |
| R10 | P1 | 地图加载性能 | 几何数据还原一致；记录构建体积、真机首次进入耗时和内存峰值 |
| R11 | P1 | 文化护照 | 游客与账号隔离，按城市和条目去重，跨设备合并保留首次记录。同步失败时本机仍可使用，导出图片不含账号资料 |
| R12 | P1 | 城市数字展馆 | 各馆需保留图片原始比例及来源，短片失败时仍可浏览。创作保留对应图鉴和城市，浏览展图不增加图鉴已读数 |
| R13 | P1 | 后台权限与审计 | 服务端校验角色。管理员授权保留在可信脚本。角色变更、举报处理各自与日志在同一事务完成，冲突不能覆盖已有决定 |

## 5. 非功能要求

- **权限与隐私**：所有写操作在服务端校验身份和资源归属；服务端密钥不进入前端构建产物。公开作品图片应提示用户避免上传私密照片。
- **兼容与可用性**：桌面和移动端完成主要流程；空状态、加载中、接口失败均提供反馈；首页立体图鉴几何与影像全部自托管，不依赖第三方地图服务。
- **内容可信度**：城市、非遗、人物等资料应记录来源与核对方式；演示数据不得作为权威统计对外发布。
- **可维护性**：新需求同时更新 PRD、规划、相关技术文档和对应代码；旧 Spring Boot 材料仅供迁移参考。

## 6. 不在当前承诺范围

第三方登录、独立长文生成、全自动内容审核、地图导航与精确地理测量，均尚未形成可验收的当前产品能力。若纳入迭代，应先补充用户流程、数据与权限设计。

## 7. 待确认事项

1. 首次正式交付面向演示、公开公益服务，还是持续运营？这会影响内容授权、部署和运营要求。
2. 内容数据由谁提供、核验和更新？是否有正式的城市及非遗数据源？
3. 由谁保管管理员授权脚本的执行权限？由谁承担新闻和专题的审核职责？
4. AI 生图的调用预算、用户额度及作品版权提示采用什么规则？

## 8. 参考

- [项目规划](../planning/项目规划.md)
- [系统架构与技术选型](../technical/系统架构与技术选型.md)
- [复用模块接入](../technical/复用模块接入.md)
- [API 运行说明](../../apps/api/README.md)
- [安全扫描综合报告](../security/安全扫描报告.md)
