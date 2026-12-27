# 后端 Hono API、双端同步与内容审编评审规范

> 适用范围：`apps/api/src/app.js`、`apps/api/src/local-app.js`、`apps/api/src/lib.js`、`apps/api/src/editorial.js`、`apps/api/src/passport.js`、`apps/api/api/**`、`apps/api/src/worker.js`
> 参考规约：[apps/api/AGENTS.md](../apps/api/AGENTS.md)、[docs/technical/统一后台验收.md](../docs/technical/%E7%BB%9F%E4%B8%80%E5%90%8E%E5%8F%B0%E9%AA%8C%E6%94%B6.md)

---

## 检查清单与判定标准

| 编号 | 级别 | 检查项 | 合格判定标准 |
| :---: | :---: | :--- | :--- |
| `BE-01` | P1 | 正式与本地双端行为一致 | 任何新路由、权限校验、字段变更或状态机逻辑已同时在 `app.js` 与 `local-app.js` 实现，且核心业务规则抽离为共享纯函数（`editorial.js`、`passport.js`、`lib.js` 等） |
| `BE-02` | P0 | Edge / Cloudflare Workers 运行时兼容 | `src/app.js` 及其全部传递依赖严禁导入 `node:fs`、`node:child_process`、`node:os` 等 Node 专属模块（本地 `local-app.js` 与 `scripts/` 除外），确保 `src/worker.js` 与 `api/index.js` 可无错部署 |
| `BE-03` | P0 | 身份认证、越权与最小字段暴露 | 所有写操作和私有数据接口在服务端强制 `requireUser()` / 归属校验；`/api/admin/*` 均设置 `Cache-Control: private, no-store`；创作者主页与后台用户列表绝不返回邮箱、手机、口令摘要或会话 token |
| `BE-04` | P0 | 审编分离与发布元数据校验 | 发布（`status=1`）和退回（`status=4`）强制经 `editorial.js` 的 `transition()`：验证角色为 `reviewer`/`admin`、禁止 `submitted_by` 与 `updated_by` 自审、五类文化内容发布前强制校验 HTTP/HTTPS `source_url` 与非空 `license_note` |
| `BE-05` | P0 | 富文本读写双向清洗与上传魔数校验 | 新闻等富文本在写入（`editorialBody()`）和公开读取时均经 `cleanContent()`（`sanitize-html` 白名单）净化；图片上传限制 ≤ 5 MB、用 `validImageSignature()` 校验真实字节头，对象路径经 `workImagePath()`/`ownedPath()` 防穿越 |
| `BE-06` | P1 | 输入解析与安全分页契约 | JSON 请求体统一经 `jsonObject(c)` + `zod` 校验（畸形 JSON、数组或错类型返回 400 而非 500）；分页统一经 `pageParams(c)` 防止 `Infinity`/小数/超大页码；响应统一使用 `ok()` / `fail()` 返回 `{ code, message, data, timestamp }` |
| `BE-07` | P1 | 上游与数据库错误脱敏（`SEC-02`） | Auth 与数据库唯一键/约束冲突已映射为明确业务状态码（如 400/409）和中文提示，**严禁**将 `duplicate key value violates unique constraint ...`、表名或索引名直接透传给客户端 |
| `BE-08` | P0 | 管理员提权边界 | 后台角色修改接口 `PUT /api/admin/users/:id/role` 仅接受 `user / editor / reviewer` 且校验 `expectedRole` 乐观锁；禁止通过 HTTP 授予或降级 `admin` 角色（仅可信脚本 `set-role.mjs` 可授 `admin`） |
| `BE-09` | P1 | 限流保护与批量签名性能（`PERF-01`） | 登录、恢复、生图、互动、搜索均接入 `rateLimit()`；多条作品/收藏/历史列表签发 Storage URL 必须走 `signStoragePaths()` 优先批量调用 `createSignedUrls()`，禁止循环 N+1 单独签名 |
| `BE-10` | P1 | 本地持久化原子写与关联清理（`DATA-01`） | `local-app.js` 落盘使用临时文件 + `renameSync` 原子替换；本地删除作品或评论时同步清除关联点赞、收藏与评论点赞，防止残留孤立关系 |

---

## 正反示例

### 示例 1：上游与数据库错误脱敏（`BE-07` / `SEC-02`）

```js
// ❌ 不合格：直接透传 Supabase Auth / PostgREST 原始错误，泄露约束名
if (error) throw new AppError(400, error.message)

// ✅ 合格：服务端仅记录脱敏错误码，向客户端返回固定业务文案
console.warn('Auth operation failed:', error?.code || error?.status || 'unknown')
if (error?.code === 'email_exists') return new AppError(409, '用户名已存在')
return new AppError(400, '注册失败，请检查账号信息后重试')
```

### 示例 2：批量签名 Storage 私有对象（`BE-09` / `PERF-01`）

```js
// ❌ 不合格：列表循环逐条请求 createSignedUrl，20 条作品触发 20 次跨服务调用
const urls = await Promise.all(works.map(w => storage.createSignedUrl(w.image_url, 3600)))

// ✅ 合格：复用 signStoragePaths() 批量签发，仅对失败项回退单项签发
const urls = await signStoragePaths(getAdmin(c).storage.from(workBucket), paths, 3600)
```
