# 江苏文化传承与创新平台

一个围绕**江苏十三市地域文化、非物质文化遗产、传统艺术与文创共创**构建的前后端分离全栈平台。平台整合了 3D/地理交互文化图鉴、多维度文化档案检索、AI 文创视觉画室、创作者社区图库与审编分离的内容管理工作流。

当前主线架构为 **Vue 3 + Vite 前端** 与 **Node.js + Hono Serverless API**（支持本地持久化模式、Supabase 正式模式，以及 Vercel / Cloudflare Workers 部署）；原 Spring Boot + MySQL 后端保留在 `legacy/spring-backend` 中仅供对照和历史数据迁移参考。

---

## 核心功能

### 1. 沉浸式首页与江苏十三市文化图鉴
- **全屏章节与文化图鉴（`/`）**：融合首页视频轮播、水乡山水画卷展开过渡与江苏十三市交互式文化图鉴，覆盖南京、苏州、无锡、常州、镇江、扬州、泰州、南通、盐城、淮安、宿迁、徐州、连云港十三座城市的风物条目与高清视觉素材。
- **3D 水乡地标与水体渲染**：基于 Three.js 构建江苏水系、海面光照与代表性地标模型（如阅江楼、北寺塔等），并通过 Vite 自定义插件将大型水系几何数据按块拆分，兼顾细节与首屏加载性能。
- **图鉴直达与创作**：每市 8 个文化条目，共 104 条。支持分享城市或条目链接，并将具体条目带入画室。生产构建对水系坐标做无损差分编码。

### 2. 多维度文化数字档案库
- **专题浏览与检索**：支持非遗文化（`/feiyi`、`/intangible-heritage`）、文化档案总库（`/culture`）、传统艺术（`/traditional-arts`）、历史名人（`/celebrities`）的分类筛选、城市索引、关键词搜索、热门词统计与个人搜索历史。
- **博物馆与城市风物导览**：关联城市博物馆链接与已发布的城市景点、节庆活动及特色美食资料。

### 3. AI 文创视觉画室（`/design`）
- **双模式创作**：默认启用「生图助手」（基于 Vercel AI SDK + 火山方舟），由规划模型（`VOLCENGINE_AGENT_MODEL`）整理创作指令、选择构图尺寸，再调用出图模型（`VOLCENGINE_MODEL`）生成作品；也可关闭助手按原描述直接生图。
- **看图规划、自动降级与视觉自检**：传入参考图时，规划模型支持视觉读图，明确目标区域、改动内容与保留要素，指令指向模糊时先提出澄清问题并释放当日额度；看图规划超时或上游异常时自动依次降级为文字规划或直接生成（保留画幅、选区与画稿记忆）；出图后默认进行视觉自检并在不符时自动修正重绘一次；画室通过 NDJSON 流实时展示各阶段进度并支持停止等待。
- **交互式局部重绘画板**：支持在画板上框选区域，将坐标选区提交给支持交互式编辑的模型（`VOLCENGINE_EDIT_MODEL`，默认 Seedream 5.0 Pro）进行局部修改并保留画稿历史版本。
- **工艺视觉参考与可编辑创作记忆**：内置覆盖江苏十三市 21 项代表性非遗与传统工艺的视觉约束（支持关键词与图鉴来源自动匹配）；每次成功生成后维护结构化创作记忆（主体、风格、主标题原文、保留项），支持在画室中直接查看、修正与持久化到云端，续改画稿时自动继承。
- **额度与历史管理**：数据库级每日生图限额（默认每用户每日 5 次，可通过 `AI_DAILY_LIMIT` 调整），画室头部通过 `GET /api/ai/image/quota` 实时显示今日剩余次数；云端模式支持私有 Storage 签名读取与历史记录管理。

### 4. 创作者社区与公共图库
- **公共图库与作品管理（`/gallery`、`/works`）**：支持登录用户上传 5 MB 以内的 JPG/PNG/WebP 图片（服务端校验文件头魔数），发布公开或私密作品，并支持点赞、评论、收藏与举报治理。
- **创作者主页与关注（`/creators/:id`、`/profile`）**：展示创作者公开资料与作品集，支持关注/取消关注以及个人收藏、作品与账号资料管理。

### 5. 账号恢复与统一管理后台

登录后从个人中心的「账户设置 → 管理后台」进入 `/admin`。编辑维护内容，审核员处理发布和举报，管理员另可查看运营概览、调整角色和核对日志。参见[统一后台验收说明](docs/technical/统一后台验收.md)。
- **账号兼容与自助找回（`/login`、`/recover`、`/profile/recovery`）**：前端支持用户名直接登录，服务端自动映射至 Supabase Auth 内部邮箱；用户可验证当前密码生成一次性恢复码，忘记密码时自助重置。
- **审编分离与富文本编辑（`/admin/news`）**：支持 `user / editor / reviewer / admin` 角色权限与 `草稿(0) / 已发布(1) / 已下架(2) / 待审核(3) / 退回(4)` 状态流转，管理员不可审核自己编辑或提交的内容；使用 Tiptap 编辑新闻正文并在读写两端做 HTML 安全白名单清洗。

---

## 技术栈与架构

| 层级 | 技术选型 | 说明 |
| :--- | :--- | :--- |
| **前端框架** | Vue 3.5 + Vite 7 + Vue Router 4 | 路由懒加载、按需分包、自定义水系几何分片插件 |
| **UI 与富文本** | Element Plus + Tiptap 3 | 表单/交互组件与管理员新闻富文本编辑 |
| **可视化与 3D** | Three.js（`components/atlas/atlas-stage.js`、`ocean-controls.js` 局部桥接 React Three Fiber / Leva） | 首页与十三市沉浸式立体图鉴、海面后处理及地标水体渲染（不依赖外部地图密钥） |
| **后端运行时** | Node.js ≥22.12 + Hono 4 + Zod 4 | 统一 HTTP 层，同时适配 Node、Vercel、Cloudflare Workers |
| **数据与存储** | Supabase (PostgreSQL / Auth / Storage / Edge Functions) | 业务数据、身份认证、私有图片桶与定时孤立图片清理 |
| **缓存与限流** | Upstash Redis（可选，未配置时自动降级为内存限流） | 登录、恢复、生图、互动与搜索分层限流 |
| **AI 编排** | Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`) | 对接火山方舟文本/视觉规划模型与 Seedream 生图/局部编辑模型 |
| **质量保障** | `node --test` + Vitest (`@vue/test-utils`) + GitHub Actions CI + 四维安全扫描 | 后端自动化测试、前端工具/路由/组件/图鉴测试、生产构建与 SAST/SCA/密钥/提示词注入扫描 |

---

## 目录结构

```text
Cultural/
├── apps/
│   ├── web/                          # Vue 3 + Vite 前端应用
│   │   ├── public/                   # 静态资源（十三市图鉴 WebP、视频、字体）
│   │   ├── scripts/                  # 图库抓取与静态预览脚本
│   │   ├── src/
│   │   │   ├── components/           # 通用组件、3D 图鉴模块（components/atlas/）、编辑画板
│   │   │   ├── data/                 # 十三市图鉴内容、水系/地形数据与媒体映射表
│   │   │   ├── directives/           # 媒体加载保护指令（mediaGuard）
│   │   │   ├── router/               # 路由配置与登录守卫
│   │   │   ├── styles/               # 品牌样式与文化章节主题样式
│   │   │   ├── utils/                # API 请求封装（自动刷新 Token）、常量与工具
│   │   │   └── views/                # 各业务页面（首页、图鉴、画室、图库、个人中心、后台等）
│   │   └── vite.config.js            # Vite 构建配置与水系几何分片插件
│   └── api/                          # Node.js + Hono Serverless API
│       ├── api/                      # Vercel Serverless 入口
│       ├── scripts/                  # 角色管理、密码重置、本地管理员、图片清理、冒烟测试、改图评测
│       ├── src/
│       │   ├── app.js                # 正式环境 Hono 应用（Supabase）
│       │   ├── local-app.js          # 本地零依赖开发后端（持久化至 .local-data）
│       │   ├── editorial.js          # 七类内容审编分离校验与 HTML 白名单清洗
│       │   ├── passport.js           # 十三市 104 条文化护照键允许清单与校验
│       │   ├── image-generation.js   # AI 生图/看图规划/视觉自检/局部编辑编排
│       │   ├── image-agent-memory.js # 画稿多轮创作记忆结构与合并逻辑
│       │   ├── cultural-knowledge.js # 江苏十三市 21 项非遗与传统工艺视觉知识库
│       │   ├── lib.js                # 数据库/Redis/鉴权/限流/响应封装
│       │   └── worker.js             # Cloudflare Workers 入口
│       ├── supabase/
│       │   ├── migrations/           # PostgreSQL 表结构、存储桶、审核工作流、初始数据与清理权限迁移
│       │   └── functions/            # Supabase Edge Function（cleanup-work-images）
│       └── test/                     # Node 原生单元测试套件
├── docs/                             # 产品、规划、视觉规范、架构技术、安全扫描与演示文档
├── review/                           # 分模块可按需加载的代码评审规范与索引（review/README.md）
├── .codebuddy/                       # CodeBuddy 规则（rules/）、权限配置（settings.json）与自编技能（skills/）
├── legacy/
│   └── spring-backend/               # 原 Spring Boot 后端（不参与默认构建，仅作参考）
├── scripts/                          # 仓库级开发联调脚本与 Python 地理水系构建/回归脚本
├── .github/workflows/ci.yml          # GitHub Actions 持续集成配置
├── AGENTS.md                         # 仓库级 AI 代理工程规约（各主要子目录另附模块级 AGENTS.md）
├── LICENSE                           # MIT 开源协议及第三方字体/素材授权说明
└── package.json                      # 根目录统一脚本入口
```

---

## 快速开始

### 环境要求
- **Node.js 22.12.0 或更高版本**
- npm 10+

### 1. 安装依赖

```bash
npm run install:all
```

### 2. 本地零配置体验（推荐开发方式）

未配置 Supabase 凭据时，API 会自动以**本地持久化模式**启动，账号、会话、作品与图片保存在本地忽略目录 `apps/api/.local-data` 中：

```bash
# 同时启动 API（http://localhost:8787）与前端（http://localhost:3000）
npm run dev
```

- 首次体验可直接在前端 `/login` 页面注册普通账号。
- 如需本地管理员账号，可在 `apps/api` 目录执行 `npm run create-local-admin`（生成一次性初始密码，新建后重启本地 API 生效）。
- 即使已配置 Supabase 环境变量，也可通过 `LOCAL_API_MODE=1` 强制切换至本地后端。

### 3. 连接正式 Supabase 与 AI 生图服务

1. 在 Supabase SQL Editor 中按文件名顺序执行 `apps/api/supabase/migrations/` 下的全部 SQL 迁移脚本。
2. 复制环境变量模板并填写凭据：
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```
3. 启动项目：
   ```bash
   npm run dev
   ```
4. 检查服务健康状态：
   - 存活检查：`GET http://localhost:8787/api/health`
   - 数据库就绪检查：`GET http://localhost:8787/api/health/ready`

---

## 环境变量说明

### 后端环境变量（`apps/api/.env`，仅限服务端，切勿加 `VITE_` 前缀）

| 变量名 | 必填 | 默认值 / 说明 |
| :--- | :---: | :--- |
| `SUPABASE_URL` | 正式环境 | Supabase 项目 URL |
| `SUPABASE_PUBLISHABLE_KEY` | 正式环境 | Supabase 公共密钥（兼容 `SUPABASE_ANON_KEY`） |
| `SUPABASE_SECRET_KEY` | 正式环境 | Supabase 服务端密钥（兼容 `SUPABASE_SERVICE_ROLE_KEY`，严禁泄露到前端） |
| `VOLCENGINE_API_KEY` | AI 画室 | 火山方舟 API Key，启用 `/design` 生图与改图功能 |
| `VOLCENGINE_MODEL` | 否 | 默认 `doubao-seedream-4-5-251128`（常规生图模型） |
| `VOLCENGINE_EDIT_MODEL` | 否 | 默认 `doubao-seedream-5-0-pro-260628`（支持框选 bbox 的交互编辑模型） |
| `VOLCENGINE_AGENT_MODEL` | 否 | 默认 `doubao-seed-2-1-lite-260915`（生图助手规划模型） |
| `VOLCENGINE_AGENT_REFERENCE_INPUT` | 否 | 默认 `vision`（看图规划）；设为 `text` 可切换为纯文字规划 |
| `VOLCENGINE_AGENT_REVIEW` | 否 | 默认 `on`（出图后视觉自检，不符合时自动重绘一次）；设为 `off` 关闭，`REFERENCE_INPUT=text` 时自动关闭 |
| `AI_DAILY_LIMIT` | 否 | 默认 `5`（每位用户每日生图上限，范围 1–100） |
| `UPSTASH_REDIS_REST_URL` | 否 | Upstash Redis REST 地址（未配置时仍可运行，限流降级为单实例内存） |
| `UPSTASH_REDIS_REST_TOKEN` | 否 | Upstash Redis REST Token |
| `CORS_ORIGINS` | 否 | 默认 `http://localhost:3000`，多个源以逗号分隔 |
| `PORT` | 否 | 默认 `8787` |

### 前端环境变量（`apps/web/.env.*`）

| 变量名 | 必填 | 说明 |
| :--- | :---: | :--- |
| `VITE_API_BASE_URL` | 否 | 后端 API 根地址；开发环境默认 `http://localhost:8787/api`，生产默认 `/api` |

---

## 常用命令

### 根目录命令

```bash
npm run install:all   # 分别安装 apps/web 与 apps/api 依赖
npm run dev           # 同时启动本地 API（8787）与前端（3000）
npm run dev:web       # 仅启动前端开发服务
npm run dev:api       # 仅启动 API 开发服务
npm run build         # 执行前端生产构建 + 前端脚本语法检查 + API 语法检查
npm run build:web     # 仅构建前端产物（apps/web/dist）
npm run check:web     # 检查前端辅助脚本语法
npm run check:api     # 检查 API 源码与运维脚本语法
npm test              # 运行 API 和前端图鉴测试（node --test）
```

### 后端运维与评测命令（在 `apps/api` 目录执行）

```bash
npm run set-role -- <用户名> <editor|reviewer|admin|user>   # 为正式环境账号分配角色
npm run create-local-admin                                  # 创建本地模式管理员账号
npm run reset-local-password -- <用户名>                    # 重置本地模式账号密码
npm run reset-password -- <用户名>                          # 管理员辅助重置正式环境密码
npm run cleanup-local-images -- [--delete]                  # 预览或清理本地孤立图片
npm run cleanup-work-images -- [--delete]                   # 预览或清理正式 Storage 孤立图片
npm run publish-gallery-exhibit                             # 发布仓库内置水乡主题展品
npm run eval:image-edit -- "<图路径>" "<改图要求>" 1600x2560  # 对比文字规划与看图规划改图效果
npm run smoke:formal                                        # 对正式/预发环境执行端到端冒烟验证
```

---

## 部署指南

### 1. API 部署
- **江苏文化护照** 可从「走进江苏」或个人中心进入 `/passport`。打开城市展场即可集章，阅读两篇不同图鉴或完成一次关联创作即可深游。可下载城市纪念卡与十三城足迹长图。
- **迁移顺序**：已有环境先执行所有未应用的迁移，直至 [20261227000000_search_trgm_indexes.sql](apps/api/supabase/migrations/20261227000000_search_trgm_indexes.sql)（含管理后台事务函数、文化专题扩充与 `pg_trgm` 检索索引），再升级 API 和前端。角色调整、举报审核与对应日志依赖 `20261218000000_admin_actions.sql` 中的两个函数。详见[发布检查](docs/technical/首轮联调与发布检查.md)。
- **Vercel**：新建项目并将 Root Directory 设为 `apps/api`，配置上述环境变量后即可通过 `api/index.js` 与 `vercel.json` 自动部署。
- **Cloudflare Workers**：在 `apps/api` 中通过 `wrangler secret put` 写入 Supabase / Upstash / 方舟等密钥，执行 `npx wrangler deploy`（入口为 `src/worker.js`）。
- **孤立图片定时清理**：将 `apps/api/supabase/functions/cleanup-work-images` 部署为 Supabase Edge Function，并按 [`apps/api/README.md`](apps/api/README.md) 中的 `cron.schedule` 示例注册定时任务。

### 2. 前端部署
- 将前端项目 Root Directory 设为 `apps/web`，构建命令 `npm run build`，输出目录 `dist`。
- 若前后端独立域名部署，在前端环境变量中设置 `VITE_API_BASE_URL=https://你的后端域名/api`，并在后端 `CORS_ORIGINS` 中加入前端域名。

---

## 项目文档索引

| 文档 | 说明 |
| :--- | :--- |
| [`apps/api/README.md`](apps/api/README.md) | 后端架构、全部已迁移接口列表、AI 画室原理、数据迁移与定时清理配置 |
| [`apps/web/README.md`](apps/web/README.md) | 前端本地运行、环境变量与辅助脚本说明 |
| [`docs/README.md`](docs/README.md) | 完整文档目录导航 |
| [`docs/product/PRD.md`](docs/product/PRD.md) | 产品目标、用户场景与验收口径 |
| [`docs/planning/项目规划.md`](docs/planning/项目规划.md) | 阶段规划、交付条件与里程碑 |
| [`docs/design/江苏文创视觉规范.md`](docs/design/江苏文创视觉规范.md) | 全站视觉语言、组件规范与视觉验收标准 |
| [`docs/design/江苏文创全站视觉审查.md`](docs/design/江苏文创全站视觉审查.md) | 各路由视觉复核与优化记录 |
| [`docs/technical/系统架构与技术选型.md`](docs/technical/系统架构与技术选型.md) | 现行 Vue 3 + Hono + Supabase 系统架构图、多方案技术选型权衡与数据库演进说明 |
| [`docs/technical/复用模块接入.md`](docs/technical/复用模块接入.md) | 地图、作品上传与富文本编辑模块边界与核对项 |
| [`docs/security/安全扫描报告.md`](docs/security/安全扫描报告.md) | SAST、SCA、密钥扫描与提示词注入四维真实工具安全扫描与修复闭环报告 |
| [`AGENTS.md`](AGENTS.md) / [`review/README.md`](review/README.md) | 仓库与子模块 AI 代理工程规约及可按需加载代码评审规范 |

---

## 开源许可（License）

本项目源代码采用 [MIT License](LICENSE) 开源许可。`apps/web/public/fonts/` 中的中文字体子集遵循 SIL Open Font License 1.1（见对应 `*-OFL.txt` 文件）；文化图鉴与数字展馆引用的外部公开影像及地理数据保留原来源链接与授权说明，二次使用时请遵守各自原始许可条款。
