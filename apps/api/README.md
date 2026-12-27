# Cultural Node.js Backend

这是原 Spring Boot 后端的 Serverless Node.js 版本。它保留现有 Vue 前端的 `/api` 路径、`code/message/data` 响应结构与主要业务接口，并替换为：

- Hono：Node.js / Vercel / Cloudflare Workers 共用的 HTTP 层
- Supabase PostgreSQL + Auth：数据库和用户认证
- Upstash Redis：可选缓存；未配置时接口仍可运行

正式环境升级前请按顺序应用全部未执行的迁移，直至[检索 trigram 索引](supabase/migrations/20261227000000_search_trgm_indexes.sql)（含[管理后台事务函数](supabase/migrations/20261218000000_admin_actions.sql)与[文化专题扩充](supabase/migrations/20261221000000_enrich_cultural_articles.sql)）。2026-12-15 新增 [文化护照迁移](supabase/migrations/20261215000000_culture_passport.sql)，创建私有记录表 `passport_marks` 与服务端合并函数 `merge_passport`。前一轮功能依赖 `search_catalog`、`visible_collections` 和画稿及作品表的 `atlas_item_id` 字段。详见[首轮联调与发布检查](../../docs/technical/首轮联调与发布检查.md)。

## 本地启动

没有 Supabase 凭据时，运行 `npm run dev` 会启动本地开发后端，账号、会话、作品与图片保存在被 Git 忽略的 `.local-data` 目录中。它只供本机开发使用，不会由 Vercel 或 Cloudflare 入口加载。配置完整的 Supabase 变量后，`npm run dev` 自动使用正式 API；也可设置 `LOCAL_API_MODE=1` 强制使用本地后端。

本地管理员账号可在 `apps/api` 目录执行 `npm run create-local-admin` 创建。命令随机生成初始密码，只显示一次；新建账号要重启本地 API 后才会被正在运行的进程读取。忘记本地账号密码时执行 `npm run reset-local-password -- <用户名>`，随后重启本地 API；命令会清除该账号旧会话。本地模式支持文化内容管理、搜索、图库编辑、收藏、举报、操作日志和统计。授权编辑和审核员可使用管理后台。正式环境的管理员授权仍使用下文的 `set-role` 命令。

本地模式启动时及每 6 小时清理一次超过 24 小时且未关联作品的图片。可用 `npm run cleanup-local-images` 预览候选文件，或执行 `npm run cleanup-local-images -- --delete` 立即清理。

1. 在 Supabase 新建项目，在 SQL Editor 按文件名顺序执行 `supabase/migrations/` 内的 SQL。前三份建立基础 schema 和私有作品图片桶，后续迁移添加审核、关注、恢复码、AI 记录、首批文化资料和清理任务所需权限。
2. 复制 `.env.example` 为 `.env`，填入 Supabase 项目地址、Publishable Key 与 Secret Key。
3. 安装并启动：

```bash
npm install
npm run dev
```

健康检查地址为 `http://localhost:8787/api/health`。前端开发环境默认连接这个地址。
`/api/health/ready` 会实际查询数据库，适合部署后的就绪检查；数据库不可用时返回 503。

Secret Key 只能放在服务端环境变量中，绝不能使用 `VITE_` 前缀或提交到 Git。

在 `apps/api` 目录运行 `npm run set-role -- <用户名> <editor|reviewer|admin|user>` 为已注册账号分配角色。命令需要 Secret Key，并记入 `operation_logs`。编辑负责草稿与送审，审核员负责退回、发布和下架。管理员可执行两类操作，但不能审核自己编辑或提交的内容。

登录后可在个人空间的账户菜单生成一次性恢复码，需要再次验证当前密码。用户忘记密码时可凭用户名和预先保存的恢复码自助重置。没有恢复码时，管理员可用 `npm run reset-password -- <用户名>` 辅助恢复。

### 生图助手

画室支持两套服务端模型提供方，可通过 `AI_IMAGE_PROVIDER`（`dashscope` 或 `volcengine`）切换；未显式指定时按已配置的密钥自动识别（均**禁止**暴露到 `VITE_` 变量）：

- **千问 AI 平台 / 阿里云百炼（DashScope）**：在 `apps/api/.env` 配置 `DASHSCOPE_API_KEY`（北京区默认 `https://dashscope.aliyuncs.com`，支持 `DASHSCOPE_BASE_URL` 与 `DASHSCOPE_WORKSPACE_ID`）。默认使用 `qwen-image-2.0-pro`（推荐开通后配置 `qwen-image-3.0-pro`）同时承接文生图与图生图/改图（也可通过 `DASHSCOPE_IMAGE_MODEL` / `DASHSCOPE_EDIT_MODEL` 分别指定），规划与审图走 OpenAI 兼容模式，默认 `DASHSCOPE_AGENT_MODEL=qwen3-vl-plus`（推荐配置 `DASHSCOPE_REVIEW_MODEL=qwen3.6-plus`）。
- **火山方舟（Volcengine Ark）**：配置 `VOLCENGINE_API_KEY`，默认 `VOLCENGINE_AGENT_MODEL` 整理指令、`VOLCENGINE_MODEL` 文生图、`VOLCENGINE_EDIT_MODEL` 局部框选编辑、`VOLCENGINE_REVIEW_MODEL` 自检。

启动项目并登录，在 `/design` 输入创作指令。画室默认开启生图助手，关掉助手可按原描述直接生成方图，生成后可查看实际使用的指令与请求尺寸。

有参考图时，规划模型默认读取图片，在方案中明确改动的对象和位置、要做的改动以及要保留的元素。目标无法定位时，助手会先给出一个澄清问题，并在画室保留原指令和参考图。配置 `AI_AGENT_REFERENCE_INPUT=text`（或 `VOLCENGINE_AGENT_REFERENCE_INPUT=text`）可恢复文字规划，此时参考图只交给出图模型。

出图后，助手默认用独立审图模型（`DASHSCOPE_REVIEW_MODEL` / `VOLCENGINE_REVIEW_MODEL`，未配置时回退到规划模型）检查画面是否满足明确要求（主体与数量、指定文字是否逐字正确、局部编辑是否改对、保留项是否保留，以及命中文化条目的可见工艺禁忌）。不符合时按问题自动重绘一次并复审，两版均保留供画室切换对比，仍只扣 1 次额度；重绘失败则保留首版，自检不可用时直接交付。看图规划超时或上游异常时，服务端自动先降级为文字规划，再不可用则降级为直接生成并保留原图尺寸、选区与画稿记忆。触发澄清追问（422）会同时释放每日额度预约与小时限流计数。客户端声明 `Accept: application/x-ndjson` 时，接口以 NDJSON 流返回「整理指令 → 降级（如有）→ 生成 → 自检 → 修正 → 复审」阶段与最终结果；配置 `AI_AGENT_REVIEW=off`（或 `VOLCENGINE_AGENT_REVIEW=off`）可关闭自检。

生成的作品和上传的参考图都可以打开「编辑画板」。拖动框选后，后端将该选区作为坐标标记传给支持交互编辑的 `VOLCENGINE_EDIT_MODEL`，默认是 Seedream 5.0 Pro。留空选区可继续按整图编辑。每次生成会保存为新的画稿版本。用于局部编辑的模型需要在对应方舟项目中开通。

后端维护统一的江苏文化视觉知识库（[cultural-knowledge.js](src/cultural-knowledge.js)，覆盖十三市工艺与古建/园林共 35 条，含工艺指南、参考/严格色板、题材与可见自检禁忌）以及文创载体版式规则（[carrier-layouts.js](src/carrier-layouts.js)）。支持通过 `elementId` / `atlasItemId` 指定文化参考、通过 `carrier` 指定文创载体，也可按提示词别名自动匹配（最多 3 条）并写入画稿记忆，后续改图轮次继续生效；新稿需求笼统且未命中条目时，助手会从目录自动挑选一条贴切的文化参考并注明。南通蓝印花布等限色工艺默认施加严格色板与自检约束，用户显式指定配色时以用户为准。

助手为每张成功生成的作品返回一份创作记忆，记录用户明确给出的主体、风格、主标题、保留项与命中的文化条目。选中作品继续修改时，画室传入该版本的记忆，模型提出字段更新，后端合并后整理生图指令。新稿从空记忆开始，旧作品可从那一轮指令补录。记忆随本地画稿保存在浏览器中，生成失败时不会产出新版本。

使用 `LOCAL_API_MODE=1` 可通过本地账号体验，作品保存在浏览器的创作档案中。此模式仍调用火山方舟。使用 Supabase 的部署继续保存账号的云端生图记录。

在 `apps/api` 可运行两类评测脚本：

```bash
# 24 条固定评测集（覆盖工艺、古建园林、载体、模糊需求与多轮改图）
npm run eval:image-agent -- --dry-run
npm run eval:image-agent

# 对比单张参考图的文字规划与看图规划
npm run eval:image-edit -- "C:/path/yunjin-poster.png" "只把背景改成宣纸白" 1600x2560
```

对照原图检查背景是否改到位、标题是否逐字正确、主体和纹样是否保留。对照结果有随机性，判断稳定性时使用多张参考图和多轮生成。

## 部署

### Vercel

把 Vercel 项目的 Root Directory 设为 `apps/api`，加入 `.env.example` 中的环境变量后部署。`api/index.js` 和 `vercel.json` 已包含路由入口。

> Vercel Hobby 免费计划按当前官方条款仅限个人、非商业用途。商业产品应使用 Vercel Pro，或选择符合自身条款与限额的 Cloudflare Workers 部署。

如果前端与 API 是两个独立的 Vercel/Cloudflare 项目，在前端项目中设置 `VITE_API_BASE_URL=https://你的后端域名/api`；只有同域反向代理时才使用默认的 `/api`。

### Cloudflare Workers

安装 Wrangler（`npm i -D wrangler`），用 `wrangler secret put` 写入三个 Supabase 变量和可选的两个 Upstash 变量，然后运行 `npx wrangler deploy`。同一份 Hono 应用由 `src/worker.js` 导出。

Cloudflare Workers Free 不是“无限请求”，当前上限是每天 100,000 次请求，并有单次 CPU 时间等限制；超过限额时需等待重置或升级。

## 登录兼容方式

现有页面只要求用户名而不要求邮箱。API 会把用户名稳定映射为内部 Auth 邮箱，真实邮箱仍保存在 `profiles.email`，所以前端不用改登录表单。注册由服务端 Admin API 创建已确认用户。

## 已迁移接口

- `auth`：注册、登录、登出、资料、修改密码
- `auth/refresh`：刷新 Supabase 短期访问令牌（前端已自动调用）
- `POST /api/passport/sync` 登录后合并并返回当前用户的全部足迹。请求示例为 `{"marks":{"visit:suzhou":1797255000000}}`，传空对象 `{"marks":{}}` 可读取。每个城市访问、条目阅读、城市创作各保留最早的毫秒时间戳。账号从会话取得，客户端提供的可选 `username` 仅用于校验。足迹由客户端记录，仅用于个人进度。
- `cities` / `categories`
- `heritage` / `traditional-arts` / `celebrities` / `news`
- `works`：公开列表、我的作品、增删改、点赞
- `POST /api/works/upload`：登录后上传 5 MB 以内的 JPG/PNG/WebP 图片到私有 Storage；返回图片路径，创建作品时传 `imagePath`。`DELETE /api/works/upload?path=...` 可清理未关联作品的本人图片。
- `npm run cleanup-work-images` 预览正式 Storage 中超过 48 小时且未关联作品的图片，追加 `-- --delete` 执行清理。新作品需使用 24 小时内的上传图片，已关联的旧图仍能读取。
- `/api/admin/content/:type` 支持草稿、待审核、退回、发布和下架。审核状态为 `0` 草稿、`1` 已发布、`2` 已下架、`3` 待审核、`4` 退回。列表可用 `status` 参数筛选。两种模式均需由另一位审核人决定发布或退回。
- `/api/creators/:id` 返回公开资料和作品。登录用户可通过 `PUT` 或 `DELETE /api/creators/:id/follow` 关注或取消关注。
- `GET /api/ai/design/history` 返回当前账号的云端生图记录。`GET /api/ai/design/history/:id/image` 可为自己的历史图片刷新签名链接。生图依赖 `VOLCENGINE_API_KEY`。
- 非遗、传统艺术、名人、新闻和城市风物发布前必须填写 `sourceUrl`（HTTP/HTTPS）和 `licenseNote`；已发布内容不能清空这两项。
- `PUT /api/admin/news/:id`：兼容旧新闻编辑接口；仅 `profiles.role = 'admin'` 可编辑。管理员角色需在可信任的管理端分配。
- `GET /api/admin/metrics`：管理员查看各类内容当前数量、最近 7 天搜索有结果率、作品记录保存成功率，以及 AI 画室的创作次数、出图次数、Token 消耗与估算成本（单位参考价可通过 `AI_COST_PER_IMAGE_CNY`、`AI_COST_PER_1K_INPUT_TOKENS_CNY`、`AI_COST_PER_1K_OUTPUT_TOKENS_CNY` 覆盖）。搜索率按返回至少一条结果计算；作品保存率按图片验证通过后的数据库写入尝试计算。
- `GET /api/city-features/list`：已发布的城市景点、活动与美食资料；管理员通过 `cityFeatures` 内容类型维护。
- 登录用户通过 `POST /api/reports` 举报公开作品或评论。审核员和管理员从 `GET /api/admin/reports` 读取待处理项，使用 `GET /api/admin/reports/:id/target` 查看仍公开的原内容，通过 `POST /api/admin/reports/:id/review` 提交 `hide` 或 `dismiss`。正式环境调用 `review_content_report` 事务函数。
- 管理员通过 `GET /api/admin/users` 分页查看账号，可用 `username` 精确查找。使用 `PUT /api/admin/users/:id/role` 提交 `expectedRole` 与 `role`，仅接受 `user`、`editor`、`reviewer`。正式环境调用 `change_staff_role` 事务函数。角色冲突时刷新后重新核实。
- `GET /api/admin/operation-logs` 仅管理员可读。参见[统一后台验收](../../docs/technical/统一后台验收.md)。
- `comments` / `collections`
- `search`：全局搜索、热门关键词、个人历史

旧版 `/heritage/:id`、`/art/:id`、`/celebrity/:id`、`/news/:id` 路径也保留了兼容别名。

私密作品仅作者和管理员可通过详情读取；公开图库、搜索和收藏列表只返回公开作品。作品图片由 API 签发一小时有效的访问链接。新部署需要配置持久化 Redis 才能在多实例之间共享接口限流计数；未配置时限流只在单实例内生效。AI 生图另由数据库维护每日额度，默认每位用户每日 5 次，可通过 `AI_DAILY_LIMIT` 调整。新闻正文在写入和读取时都按允许标签清洗。

## 目标环境验收

1. 执行数据库迁移，配置服务端变量和管理员账号。首批内容由 `initial_culture_catalog` 迁移发布。在对应工作区运行 `npm run publish-gallery-exhibit` 可发布仓库的水乡主题插画。
2. 在测试环境运行 `npm run smoke:formal` 验证登录、图库、独立审核、账号恢复和云端记录。测试需要已发布的水乡展品，会创建和清理临时数据。
3. 将 `/api/health/ready` 纳入部署监控，配置数据库及 Storage 的定期备份，并定期验证恢复。备份策略和告警渠道依实际 Supabase 项目及托管平台配置。

## 正式图库定时清理

将 `cleanup-work-images` 部署为 Supabase Edge Function。网关由函数自行验证每次运行的一次性 ID。部署后在该项目 SQL Editor 中注册任务，将 URL 中的项目引用替换成目标项目。

```sql
select cron.schedule('cultural-work-image-cleanup', '0 19 * * *', $job$
  delete from public.work_image_cleanup_runs where expires_at <= now();
  with run as (insert into public.work_image_cleanup_runs default values returning id)
  select net.http_post(
    url := 'https://PROJECT_REF.supabase.co/functions/v1/cleanup-work-images',
    headers := jsonb_build_object('x-cleanup-run', run.id::text),
    timeout_milliseconds := 60000
  ) from run;
$job$);
```

以上时间为 UTC 19:00，对应北京时间次日 03:00。可查看 Supabase Cron 调用记录和 Edge Function 响应确认任务是否成功。

## 数据迁移说明

原库是 MySQL，Supabase 是 PostgreSQL，不能直接执行旧的 `init_v3_normalized.sql`。新 migration 已处理自增主键、布尔逻辑删除、JSONB、时区和计数器函数。已有业务数据需要从 MySQL 导出为 CSV，再按外键顺序导入 Supabase：`categories/cities -> content -> profiles -> works/comments/collections`。
